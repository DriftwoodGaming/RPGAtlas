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

export interface TextEntry {
  id: string;
  /** "Line", "Choice", "Description"… */
  label: string;
  value: string;
  /** What it said when the list was made. */
  original: string;
  /** Whose name stands over it. */
  speaker: string;
  /** How deep inside choices and conditions it is said. */
  depth: number;
  /** A name or a choice: has no line breaks. */
  oneLine: boolean;
  /** Found in a script, and may be a name the code needs. */
  unsure: boolean;
  /** Every entry that says the same words in the same role, this one included. */
  same: TextEntry[];
  max?: number;
  set(value: string): void;
}
/** One event, item or quest and its texts. */
export interface TextBlock { title: string; place?: Place; entries: TextEntry[] }
export interface TextSection { id: string; group: string; title: string; blocks: TextBlock[] }

const arr = (v: any): any[] => (Array.isArray(v) ? v : []);
const has = (s: any): s is string => typeof s === "string" && /\S/.test(s);
const idOf = (e: any, i: number): string => String(e.id ?? "#" + i);

/** Lists of commands inside a command, besides the branches of a choice. */
const INNER = ["then", "else", "body", "onWin", "onEscape", "onLose"];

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
  const inside = (c: any): any[][] => [...arr(c.branches), ...INNER.map((k) => c[k])].map(arr);
  const pair = (made: any[], list: any[]): boolean => made.length === list.length && made.every((m, i) => {
    const c = list[i];
    if (!c || c.t !== m.t) return false;
    const group = groups.get(m.source) || [sources[m.source]];
    group.push(c);
    groups.set(m.source, group);
    const a = inside(m), b = inside(c);
    return a.length === b.length && a.every((l, n) => pair(l, b[n]));
  });
  const nodes = arr(pg.graph.nodes).map((n) => (n.cmd ? { ...n, cmd: mark(n.cmd) } : n));
  if (!pair(compileGraph({ ...pg.graph, nodes }).commands, arr(pg.commands))) return null;
  const copies = new Map<any, any[]>();
  for (const group of groups.values()) for (const c of group) copies.set(c, group);
  return copies;
}

/** `said` = a line with a name over it, in the same command. */
type Kind = { label: string; said?: boolean; speaker?: string; depth?: number; oneLine?: boolean; script?: boolean; max?: number };
interface Visitor {
  section(group: string, id: string, title: string): void;
  block(title: string, place?: Place): void;
  text(slot: Slot, kind: Kind): void;
}

/** Shows a visitor each string a player can read, and each script. */
function walk(p: any, v: Visitor): void {
  const put = (at: any, key: string | number, path: string, label: string, more: Partial<Kind> = {}, copies?: any[]) => {
    if (at && typeof at[key] === "string") v.text({ at, key, path: path + "/" + key, copies }, { label: t(label), ...more });
  };
  const list = (at: any, path: string, label: string, more: Partial<Kind> = {}) =>
    arr(at).forEach((_x, i) => put(at, i, path, label, more));

  const commands = (all: any, path: string, depth: number, twins?: Map<any, any[]> | null): void => arr(all).forEach((c, i) => {
    if (!c) return;
    const copies = twins ? twins.get(c) : undefined;
    if (copies && copies[1] !== c) return; // shown where it is said first
    const here = path + "/" + i, inside = { depth, oneLine: true };
    switch (c.t) {
      case "text": put(c, "text", here, "Line", { depth, said: true, speaker: String(c.name || "") }, copies); break;
      case "scrollText": put(c, "text", here, "Scrolling text", { depth }, copies); break;
      case "changeName": put(c, "name", here, "New name", inside, copies); break;
      case "changeNickname": put(c, "nickname", here, "New nickname", inside, copies); break;
      case "changeProfile": put(c, "profile", here, "New profile", { depth }, copies); break;
      case "script": case "mzScript": put(c, "code", here, "Script", { depth, script: true }, copies); break;
    }
    const branches = arr(c.branches), options = c.t === "choices" ? arr(c.options) : [];
    for (let n = 0; n < Math.max(branches.length, options.length); n++) {
      if (n < options.length) put(options, n, here + "/options", "Choice", inside, copies && copies.map((x) => x.options));
      commands(branches[n], here + "/branches/" + n, depth + 1, twins);
    }
    for (const k of INNER) commands(c[k], here + "/" + k, depth + 1, twins);
  });

  // ---- the story ----
  arr(p.maps).forEach((m, mi) => {
    v.section(t("Story"), "map" + m.id, m.name || t("Map {id}", { id: m.id }));
    arr(m.events).forEach((ev, ei) => {
      const pages = arr(ev.pages);
      pages.forEach((pg, pi) => {
        const path = "maps/" + idOf(m, mi) + "/events/" + idOf(ev, ei) + "/pages/" + pi;
        v.block((ev.name || t("Event {id}", { id: ev.id })) + (pages.length > 1 ? " " + t("(page {n})", { n: pi + 1 }) : ""),
          { label: m.name + " → " + ev.name, mapId: m.id, eventId: ev.id });
        const twins = pg.graph ? graphCopies(pg) : undefined;
        // A graph with a mistake in it makes no list: show what its nodes say.
        if (twins === null) commands(arr(pg.graph.nodes).map((n) => n.cmd), path + "/graph", 0);
        else commands(pg.commands, path + "/commands", 0, twins);
        const fight = (pg.combat || {}).own || {};
        arr(fight.phases).forEach((ph, i) => put(ph, "say", path + "/combat/" + i, "Said in battle"));
      });
    });
  });
  arr(p.dialogues).forEach((d, di) => {
    const path = "dialogues/" + idOf(d, di), name = (id: any) => String((arr(d.speakers).find((s) => s.id === id) || {}).name || "");
    v.section(t("Story"), "dialogue" + d.id, t("Dialogue: {name}", { name: d.name }));
    for (const n of arr(d.nodes)) {
      const at = path + "/nodes/" + n.id;
      v.block(t("Step {n}", { n: n.id }), { label: d.name, dialogueId: d.id, nodeId: n.id });
      put(n, "text", at, "Line", { speaker: name(n.speakerId) });
      arr(n.options).forEach((o, i) => put(o, "text", at + "/options/" + i, "Choice", { oneLine: true }));
      if (n.kind === "hub") put(n, "exitText", at, "Choice", { oneLine: true });
      commands(n.commands, at + "/commands", 0);
    }
    v.block(t("Topics"), { label: d.name, dialogueId: d.id });
    arr(d.topics).forEach((tp, i) => put(tp, "text", path + "/topics/" + idOf(tp, i), "Topic", { oneLine: true }));
  });
  const db = (group: string, key: string, title: string, tab: string, each: (e: any, path: string) => void) => {
    v.section(group, key, t(title));
    arr(p[key]).forEach((e, i) => {
      if (!e) return;
      v.block(e.name || "#" + e.id, { label: tab + ": " + e.name, tab, entryId: e.id });
      const at = key + "/" + idOf(e, i);
      each(e, at);
      for (const c of customValues(p))
        if (c.type === "text" && e.custom && typeof e.custom[c.id] === "string")
          v.text({ at: e.custom, key: String(c.id), path: at + "/custom/" + c.id }, { label: c.name });
    });
  };
  db(t("Story"), "commonEvents", "Common Events", "Common Events", (e, at) => commands(e.commands, at + "/commands", 0));
  db(t("Story"), "troops", "Said in battles", "Troops", (e, at) =>
    arr(e.pages).forEach((pg, i) => commands(pg.commands, at + "/pages/" + i, 0)));
  db(t("Story"), "quests", "Quests", "Quests", (e, at) => {
    put(e, "name", at, "Name", { oneLine: true });
    put(e, "shortDesc", at, "Short description", { oneLine: true });
    put(e, "desc", at, "Description");
    arr(e.objectives).forEach((o, i) => put(o, "label", at + "/objectives/" + i, "Goal", { oneLine: true }));
    put(e, "failText", at, "When it fails");
  });
  arr(p.plugins).forEach((pl, i) => {
    if (!pl || !pl.on || pl.builtin) return;
    v.section(t("Story"), "plugin" + pl.id, t("Plugin: {name}", { name: pl.name }));
    v.block(t("Words in this plugin"));
    put(pl, "code", "plugins/" + idOf(pl, i), "Text", { script: true });
  });

  // ---- the game itself ----
  const sys = p.system || {}, group = t("Names and descriptions");
  v.section(group, "game", t("Title and labels"));
  v.block(t("The game"), { label: "System", tab: "System" });
  put(sys, "title", "system", "Game title", { oneLine: true });
  put(sys, "currency", "system", "Money", { oneLine: true });
  v.block(t("On the screen"));
  arr((sys.hudDesign || {}).widgets).forEach((w, i) => {
    const at = "system/hud/" + idOf(w, i);
    put(w, "label", at, "Label", { oneLine: true });
    if (w.type === "text") put(w, "text", at, "Text", { oneLine: true });
    arr(w.menuItems).forEach((it, n) => put(it, "label", at + "/menu/" + n, "Button", { oneLine: true }));
  });
  v.block(t("Preset phrases"), { label: "Multiplayer", tab: "Multiplayer" });
  list((sys.multiplayer || {}).presets, "multiplayer/presets", "Text", { oneLine: true, max: 60 });
  const types = (key: string, title: string) => {
    v.block(t(title), { label: "Types", tab: "Types" });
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
    v.block(t("Map {id}", { id: m.id }), { label: m.name, mapId: m.id });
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
  v.block("", { label: "Prefixes & Suffixes", tab: "Prefixes & Suffixes" });
  arr((p.gearParts || {}).list).forEach((e, i) => put(e, "name", "gearParts/" + idOf(e, i), "Name", { oneLine: true }));
}

/** Everything there is to read, without empty boxes, blocks or sections. */
export function collectText(p: any): TextSection[] {
  const sections: TextSection[] = [], names = new Map<string, Slot[]>(), twins = new Map<string, TextEntry[]>();
  let block: TextBlock = { title: "", entries: [] };

  const add = (into: TextBlock, e: Omit<TextEntry, "original" | "same" | "set">, write: (value: string) => void): void => {
    const key = [e.label, e.speaker, e.value].join("\u0000"), same = twins.get(key) || [];
    twins.set(key, same);
    const made: TextEntry = { ...e, original: e.value, same, set(value) { made.value = value; write(value); } };
    same.push(made);
    into.entries.push(made);
  };
  const named = (slot: Slot) => {
    const name = slot.at[slot.key];
    if (has(name)) names.set(name, [...(names.get(name) || []), slot]);
  };

  walk(p, {
    section(group, id, title) { sections.push({ id, group, title, blocks: [] }); },
    block(title, place) { block = { title, place, entries: [] }; sections[sections.length - 1].blocks.push(block); },
    text(slot, kind) {
      const { at, key, path, copies } = slot;
      const base = { label: kind.label, speaker: kind.speaker || "", depth: kind.depth || 0, oneLine: !!kind.oneLine, unsure: false, max: kind.max };
      if (kind.said) named({ at, key: "name", path, copies });
      if (!has(at[key])) return;
      if (!kind.script) { add(block, { ...base, id: path, value: at[key] }, (value) => write(slot, value)); return; }
      const doc = new ScriptDoc(at[key]);
      // With how many there are: "the third" is another text once one is emptied.
      doc.texts.forEach((t, i) => add(block, { ...base, id: path + "#" + i + "/" + doc.texts.length, value: t.value, unsure: t.unsure },
        (value) => { t.value = value; write(slot, doc.code()); }));
    },
  });
  arr(p.dialogues).forEach((d, i) => arr(d.speakers).forEach((s, n) => named({ at: s, key: "name", path: "dialogues/" + idOf(d, i) + "/speakers/" + idOf(s, n) })));

  const people: TextBlock = { title: t("Changing a name here changes it over every line that person says"), entries: [] };
  for (const [name, slots] of names)
    add(people, { id: "speaker/" + name, label: t("Name"), speaker: "", depth: 0, oneLine: true, unsure: false, value: name },
      (value) => { for (const s of slots) write(s, value); });
  sections.push({ id: "people", group: t("Names and descriptions"), title: t("People who talk"), blocks: [people] });

  for (const s of sections) s.blocks = s.blocks.filter((b) => b.entries.length);
  const order = [t("Story"), t("Names and descriptions")];
  const first = (s: TextSection) => (s.id === "people" ? 0 : 1);
  return sections.filter((s) => s.blocks.length)
    .sort((a, b) => order.indexOf(a.group) - order.indexOf(b.group) || first(a) - first(b));
}

/** The same strings as one flat object that reads from and writes to the project:
 *  a small thing for undo to remember, instead of every map. */
export function textStrings(p: any): Record<string, string> {
  const view: Record<string, string> = {};
  const show = (slot: Slot) => Object.defineProperty(view, slot.path, {
    enumerable: true, configurable: true, get: () => slot.at[slot.key], set: (value) => write(slot, value),
  });
  walk(p, {
    section() { /* only the strings matter */ }, block() { /* only the strings matter */ },
    text(slot, kind) {
      show(slot);
      if (kind.said && typeof slot.at.name === "string") show({ ...slot, key: "name", path: slot.path + "/speaker" });
    },
  });
  arr(p.dialogues).forEach((d, i) => arr(d.speakers).forEach((s, n) => {
    if (typeof s.name === "string") show({ at: s, key: "name", path: "dialogues/" + idOf(d, i) + "/speakers/" + idOf(s, n) + "/name" });
  }));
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
