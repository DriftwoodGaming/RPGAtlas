/* RPGAtlas — src/shared/custom-values.ts
   Custom Values: numbers, texts and yes/no answers an author adds to the Database
   ("Holy Power" on every weapon). They are named once, in Database ▸ Custom Values,
   and are then ordinary fields; nothing has to be spelled anywhere. A value does
   nothing by itself: event conditions, formulas, variables and plugins read it.

   An entry keeps its answers under the value's number, `custom: {"3": 12}`, so a
   value can be renamed at any time. Pure data. GPL-3.0-or-later (see LICENSE). */

/* eslint-disable @typescript-eslint/no-explicit-any */

export type ValueType = "number" | "text" | "yesno";
export interface CustomValue {
  id: number;
  name: string;
  type: ValueType;
  /** The Database lists that have it. */
  on: string[];
  /** A note for whoever fills it in, shown beside the field. */
  note?: string;
}
export type CustomAnswers = Record<string, number | string | boolean>;
export const VALUE_LISTS = [
  { v: "actors", l: "Actors" }, { v: "classes", l: "Classes" }, { v: "skills", l: "Skills" },
  { v: "items", l: "Items" }, { v: "weapons", l: "Weapons" }, { v: "armors", l: "Armors" },
  { v: "enemies", l: "Enemies" }, { v: "states", l: "States" },
];

export const customValues = (proj: any): CustomValue[] =>
  (Array.isArray(proj && proj.customValues) ? proj.customValues : []).filter((v: any) => v && v.id);
export const valuesOn = (proj: any, list: string): CustomValue[] => customValues(proj).filter((v) => (v.on || []).includes(list));

/** Find one by its number or its name (plugins use names). */
export function findValue(proj: any, which: any): CustomValue | null {
  const all = customValues(proj), name = String(which).trim().toLowerCase();
  return all.find((v) => v.id === Number(which)) || all.find((v) => String(v.name).trim().toLowerCase() === name) || null;
}
/** What one entry says: 0, "" or false when it was never filled in. */
export function valueOf(entry: any, v: CustomValue): number | string | boolean {
  const raw = entry && entry.custom ? entry.custom[v.id] : undefined;
  if (v.type === "text") return raw == null ? "" : String(raw);
  return v.type === "yesno" ? raw === true : Number(raw) || 0;
}
/** Several entries together, as for a hero and all they wear: numbers are added up,
 *  one yes is a yes, and the first text that is filled in counts. */
export function valueOfAll(entries: any[], v: CustomValue): number | string | boolean {
  const all = entries.map((e) => valueOf(e, v));
  if (v.type === "number") return (all as number[]).reduce((s, n) => s + n, 0);
  return v.type === "yesno" ? all.includes(true) : all.find((t) => t !== "") || "";
}
/** For formulas, which only know numbers. */
export const asNumber = (x: unknown): number => (x === true ? 1 : Number(x) || 0);
