/* RPGAtlas — src/editor/state-library.ts
   The built-in states (RA.defaultStates in js/data.js) and this project. A new
   project starts with all of them. An older one is given the ones it is missing,
   once, the first time it is opened: `meta.stateLibrary` remembers how many it has
   been offered, so one that is deleted afterwards stays deleted.

   States name each other by id (Chilled turns into Frozen), and ids differ from game
   to game, so a copy has its references looked up again by name.
   Copyright (C) 2026 RPGAtlas contributors — GPL-3.0-or-later (see LICENSE). */
/* eslint-disable @typescript-eslint/no-explicit-any */

import { RA } from "../shared/deps.js";
import { STATE_GROUPS } from "../shared/state-rules";

/** Headings in the order lists show them: the author's own first. */
export const NO_STATE_GROUP = "Your own";
export const stateGroupOf = (d: any): string => (d && String(d.group || "").trim()) || NO_STATE_GROUP;
export function stateGroupOrder(groups: string[]): string[] {
  const place = (g: string) => { const i = STATE_GROUPS.indexOf(g); return g === NO_STATE_GROUP ? -2 : i < 0 ? -1 : i; };
  return [...new Set(groups)].sort((a, b) => place(a) - place(b) || a.localeCompare(b));
}

/** The built-in states a state can't do without: what it turns into, and what its
 *  attacks cause. */
function needs(d: any): number[] {
  const given = (d.traits || []).filter((t: any) => t.type === "state" && String(t.key).startsWith("attack:")).map((t: any) => Number(String(t.key).slice(7)));
  return (d.becomes ? [Number(d.becomes)] : []).concat(given);
}

/** Copy `wanted` built-in states into the project, together with those they need and
 *  it does not have. Returns the id each of `wanted` got. */
export function addBuiltInStates(project: any, wanted: any[], stock: any[]): number[] {
  const list: any[] = (project.states = project.states || []);
  const byId = new Map<number, any>(stock.map((s) => [s.id, s]));
  const has = (s: any) => list.some((x) => x.name === s.name);
  const all = wanted.slice();
  for (const s of all) // grows while it runs, so what a needed one needs comes too
    for (const id of needs(s)) { const n = byId.get(id); if (n && !all.includes(n) && !has(n)) all.push(n); }

  let next = list.reduce((m, s) => Math.max(m, Number(s.id) || 0), 0);
  const fresh = all.map((s) => ({ ...JSON.parse(JSON.stringify(s)), id: ++next }));
  const idHere = (id: any): number => {
    const s = byId.get(Number(id));
    if (!s) return 0;
    const made = all.indexOf(s);
    if (made >= 0) return fresh[made].id;
    const own = list.find((x) => x.name === s.name);
    return own ? own.id : 0;
  };
  const elements = new Set(RA.typeList(project, "elements").map((e: any) => e.key)), skills = new Set(RA.typeList(project, "skillTypes").map((t: any) => t.key));
  for (const d of fresh) {
    if (d.becomes && !(d.becomes = idHere(d.becomes))) delete d.becomes;
    if (d.replaces && !(d.replaces = d.replaces.map(idHere).filter(Boolean)).length) delete d.replaces;
    // Elements and skill types are the project's own lists too.
    if (d.element && !elements.has(d.element)) delete d.element;
    if (d.endedBy && !(d.endedBy = d.endedBy.filter((k: string) => elements.has(k))).length) delete d.endedBy;
    if (d.traits) d.traits = d.traits.flatMap((t: any) => {
      const [, head, key] = /^(?:(\w+):)?(.*)$/.exec(String(t.key))!;
      if (t.type === "element") return elements.has(key) ? [t] : [];
      if (t.type === "skill" && /^(sealType|addType)$/.test(head || "")) return skills.has(key) ? [t] : [];
      if (t.type !== "state") return [t];
      const id = idHere(key);
      return id ? [{ ...t, key: (head ? head + ":" : "") + id }] : [];
    });
  }
  list.push(...fresh);
  return wanted.map((_s, i) => fresh[i].id);
}
/** The built-in states this project has none of, going by their names. */
export function missingStates(project: any, stock: any[]): any[] {
  const names = new Set((project.states || []).map((s: any) => s.name));
  return stock.filter((s) => !names.has(s.name));
}
/** Give an older project the states made since it last looked. The states it has keep
 *  doing exactly what they did; they only get their heading. Returns how many came. */
export function offerNewStates(project: any, stock: any[]): number {
  const meta = (project.meta = project.meta || {}), known = Number(meta.stateLibrary) || 0;
  if (known >= stock.length) return 0;
  for (const d of project.states || []) {
    const own = d && !d.group && stock.find((s) => s.name === d.name);
    if (own && (own.restrict || "none") === (d.restrict || "none") && Math.sign(own.hpTurn || 0) === Math.sign(d.hpTurn || 0)) d.group = own.group;
  }
  const fresh = missingStates(project, stock.slice(known));
  addBuiltInStates(project, fresh, stock);
  meta.stateLibrary = stock.length;
  return fresh.length;
}
