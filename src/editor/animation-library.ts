/* RPGAtlas — src/editor/animation-library.ts
   The built-in animations (RA.stockAnimations in js/data.js) and this project.
   A new project starts with all of them. An older one is given the ones it is
   missing, once, the first time it is opened: `meta.animLibrary` remembers how many
   it has been offered, so one that is deleted afterwards stays deleted.
   Copyright (C) 2026 RPGAtlas contributors — GPL-3.0-or-later (see LICENSE). */
/* eslint-disable @typescript-eslint/no-explicit-any */

import { EFFECT_GROUPS } from "../shared/battle-effects";

/** Headings in the order lists show them: the built-in ones, then the author's own,
 *  then the animations without one. */
export const NO_GROUP = "Your own";
export const groupOf = (anim: any): string => (anim && String(anim.group || "").trim()) || NO_GROUP;
export function groupOrder(groups: string[]): string[] {
  const place = (g: string) => { const i = EFFECT_GROUPS.indexOf(g); return g === NO_GROUP ? -2 : i < 0 ? -1 : i; };
  return [...new Set(groups)].sort((a, b) => place(a) - place(b) || a.localeCompare(b));
}

const copy = (anim: any, id: number): any => ({ ...JSON.parse(JSON.stringify(anim)), id });

/** Put a copy of a built-in animation into the project. Returns its id there. */
export function addBuiltIn(project: any, anim: any): number {
  const list = (project.animations = project.animations || []), id = list.reduce((m: number, a: any) => Math.max(m, Number(a.id) || 0), 0) + 1;
  list.push(copy(anim, id));
  return id;
}
/** The built-in animations this project has none of, going by their names. */
export function missingBuiltIns(project: any, stock: any[]): any[] {
  const names = new Set((project.animations || []).map((a: any) => a.name));
  return stock.filter((a) => !names.has(a.name));
}
/** Give an older project the animations made since it last looked. Nothing already in
 *  it changes, except that untouched built-in ones get their heading. Returns how
 *  many were added. */
export function offerNewBuiltIns(project: any, stock: any[]): number {
  const meta = (project.meta = project.meta || {}), known = Number(meta.animLibrary) || 0;
  if (known >= stock.length) return 0;
  for (const a of project.animations || []) {
    const own = a && !a.group && stock.find((s) => s.name === a.name);
    if (own && JSON.stringify(own.items) === JSON.stringify(a.items)) a.group = own.group;
  }
  const fresh = missingBuiltIns(project, stock.slice(known));
  for (const a of fresh) addBuiltIn(project, a);
  meta.animLibrary = stock.length;
  return fresh.length;
}
