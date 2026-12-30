/* RPGAtlas — src/engine/state/made-gear.ts
   Pieces with a prefix or a suffix, while the game runs. Each one gets a number of
   its own, far above those of the Database, and an entry beside the plain piece in
   the running copy of the project. So the bag, the Equip menu, battles and plugins
   treat it like any other weapon. The save keeps only what it is made of.
   The rules are in shared/gear-parts.ts. GPL-3.0-or-later (see LICENSE). */

/* eslint-disable @typescript-eslint/no-explicit-any */

import { RA } from "../../shared/deps.js";
import { gearId, slotDefs } from "../../shared/equip-slots.js";
import {
  buildPiece, partRules, rollParts, type PartChoice, type PartKind, type RolledPart,
} from "../../shared/gear-parts.js";
import { clamp, rndf } from "../util.js";
import { defaultWorld } from "./default-world.js";
import { ctx } from "./engine-context.js";

const G: any = defaultWorld.g;
/** The Database never gets near this number. */
export const FIRST_MADE = 1000000;
const LISTS: Record<PartKind, string> = { item: "items", weapon: "weapons", armor: "armors" };

interface Made { k: PartKind; b: number; p: RolledPart[] }
const madeList = (): Record<string, Made> => (G.made && G.made.list) || {};
export const madeOf = (id: any): Made | null => madeList()[id] || null;
/** The Database number behind a piece; any other number is its own. */
export const baseIdOf = (id: any): number => (madeOf(id) || { b: Number(id) || 0 }).b;

function addEntry(id: number, m: Made): any {
  const rules = partRules(ctx.proj) || (ctx.proj.gearParts ? { ...ctx.proj.gearParts, on: true } : null);
  const list: any[] = ctx.proj[LISTS[m.k]] || [];
  const at = list.findIndex((e) => e && e.id === m.b);
  const piece = rules && at >= 0 ? buildPiece(ctx.proj, rules, m.k, list[at], m.p, id) || { ...list[at], id, baseId: m.b } : null;
  if (!piece) return null;
  let to = at + 1; // right behind the plain one, so lists keep them together
  while (to < list.length && list[to].baseId === m.b) to++;
  list.splice(to, 0, piece);
  return piece;
}
function dropEntries(gone: (id: number) => boolean): void {
  for (const key of Object.values(LISTS)) {
    const list: any[] = ctx.proj[key];
    if (Array.isArray(list)) for (let i = list.length - 1; i >= 0; i--) if (list[i] && list[i].baseId && gone(list[i].id)) list.splice(i, 1);
  }
}
/** A new game (no argument) or a loaded one: bring back exactly its pieces. */
export function restoreMade(saved?: any): void {
  dropEntries(() => true);
  G.made = saved && saved.list ? saved : null;
  for (const [id, m] of Object.entries(madeList())) addEntry(Number(id), m);
}
/** Forget the pieces nobody has any more. */
export function forgetUnused(): void {
  if (!G.made) return;
  const used = new Set<number>();
  for (const bag of Object.values(G.inv || {}) as any[]) for (const id of Object.keys(bag)) used.add(Number(id));
  for (const a of G.party || []) for (const s of slotDefs(ctx.proj, true)) used.add(gearId(a, s.key));
  for (const s of Object.values(G.shopStock || {}) as any[]) for (const g of s.goods || []) used.add(g.id);
  for (const id of Object.keys(G.made.list)) if (!used.has(Number(id))) delete G.made.list[id];
  dropEntries((id) => !G.made.list[id]);
}

/** The number for a piece with these parts. Two that are the same share it, and so
 *  they stack. No parts = the plain piece. */
export function makePiece(kind: PartKind, baseId: number, parts: RolledPart[]): number {
  if (!parts.length) return baseId;
  const same = JSON.stringify(parts);
  for (const [id, m] of Object.entries(madeList())) if (m.k === kind && m.b === baseId && JSON.stringify(m.p) === same) return Number(id);
  if (!G.made) G.made = { next: FIRST_MADE, list: {} };
  const id = G.made.next++;
  G.made.list[id] = { k: kind, b: baseId, p: parts };
  if (addEntry(id, G.made.list[id])) return id;
  delete G.made.list[id];
  return baseId;
}
export const partyLevel = (): number => Math.max(1, ...(G.party || []).map((a: any) => Number(a.level) || 1));
const entryOf = (kind: PartKind, id: any): any => RA.byId(ctx.proj[LISTS[kind]] || [], Number(id));
/** Roll one piece: the number of a special one, or the plain one again. */
export function rollPiece(kind: PartKind, id: number, choice?: PartChoice): number {
  const base = entryOf(kind, id);
  return base && !base.baseId ? makePiece(kind, id, rollParts(partRules(ctx.proj), kind, base, choice, partyLevel(), rndf)) : id;
}

// ------------------------------------------------------------------- the bag

export function putInBag(kind: PartKind, id: any, n: number): void {
  const bag = G.inv[kind];
  bag[id] = clamp((bag[id] || 0) + n, 0, 99);
  if (!bag[id]) delete bag[id];
}
/** Something is found, won or given. Answers with the pieces it turned out to be. */
export function giveInv(kind: PartKind, id: number, n: number, choice?: PartChoice): number[] {
  if (!partRules(ctx.proj) || !(n > 0)) { putInBag(kind, id, n); return [id]; }
  const got: number[] = [];
  for (let i = 0; i < Math.min(99, n); i++) {
    const piece = rollPiece(kind, id, choice);
    putInBag(kind, piece, 1);
    got.push(piece);
  }
  return got;
}
/** The special pieces in the bag that are made from this one, cheapest first. */
const kin = (kind: PartKind, id: number): number[] =>
  Object.keys(G.inv[kind] || {}).map(Number).filter((x) => x !== id && madeOf(x) && baseIdOf(x) === id)
    .sort((x, y) => ((entryOf(kind, x) || {}).price || 0) - ((entryOf(kind, y) || {}).price || 0));
/** How many the party has, special ones included: a Jagged Iron Sword is an Iron Sword. */
export const ownedCount = (kind: PartKind, id: number): number =>
  kin(kind, Number(id)).reduce((s, x) => s + G.inv[kind][x], (G.inv[kind] || {})[id] || 0);
/** Take some away, plain ones first. */
export function takeInv(kind: PartKind, id: number, n: number): void {
  for (const x of [id, ...kin(kind, Number(id))]) {
    const some = Math.min(n, G.inv[kind][x] || 0);
    if (some > 0) { putInBag(kind, x, -some); n -= some; }
  }
}
