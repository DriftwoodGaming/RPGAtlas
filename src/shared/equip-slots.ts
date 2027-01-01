/* RPGAtlas — src/shared/equip-slots.ts
   Which equipment slots a hero has. They come from Database ▸ Types ▸
   Equipment Types: every type there is a slot, a type can be worn more than
   once (two rings), and it holds either weapons or armor.

   Where a hero's gear is kept: the first weapon slot is `weaponId`, a second
   weapon for two-weapon fighting is `weapon2Id`, the main armor slot (Body) is
   `armorId`, as games made before 2.11 have it, and every other slot has a
   line in `equips`, under a key such as "slot:2" or "slot:5:2".

   Pure data in, data out, for the game, the editor, the importer and online
   servers alike. GPL-3.0-or-later (see LICENSE). */

import { say } from "./words.js";

/* eslint-disable @typescript-eslint/no-explicit-any */

export type GearKind = "weapon" | "armor";

export interface SlotDef {
  /** Where the hero keeps it: "weaponId", "weapon2Id", "armorId" or "slot:…". */
  key: string;
  /** The equipment type it belongs to; 0 in a project without a type list. */
  typeId: number;
  kind: GearKind;
  label: string;
}

/** What an actor or a class cannot wear. Listing what is ruled out, instead of
 *  what is allowed, lets everyone use a type that is added later. */
export interface GearLimits { slots?: number[]; weaponTypes?: number[]; armorTypes?: number[] }

export const MAX_PER_TYPE = 4;
const BODY = 4;
const FIXED = ["weaponId", "weapon2Id", "armorId"];

export const kindOfType = (t: any): GearKind => (t.holds || (Number(t.id) === 1 ? "weapon" : "armor"));
export const countOfType = (t: any): number => Math.max(1, Math.min(MAX_PER_TYPE, Math.floor(Number(t.count)) || 1));

function equipTypes(proj: any): any[] {
  const list = proj && proj.system && proj.system.types && proj.system.types.equipTypes;
  return Array.isArray(list) ? list.filter((t: any) => t && Number(t.id) > 0) : [];
}
/** The type whose first slot is `weaponId` or `armorId`. */
function mainType(types: any[], kind: GearKind): any {
  const some = types.filter((t) => kindOfType(t) === kind);
  return (kind === "armor" && some.find((t) => Number(t.id) === BODY)) || some[0] || null;
}

/** Every slot the project has, in the order of the type list. `dual` adds the
 *  second weapon of two-weapon fighting. */
export function slotDefs(proj: any, dual = false): SlotDef[] {
  const types = equipTypes(proj);
  const mainOf = { weapon: mainType(types, "weapon"), armor: mainType(types, "armor") };
  const out: SlotDef[] = [];
  const second = (): void => { if (dual) out.push({ key: "weapon2Id", typeId: mainOf.weapon ? mainOf.weapon.id : 0, kind: "weapon", label: say("Second weapon") }); };
  // A list with no weapon (or no armor) type left still has the plain slot.
  if (!mainOf.weapon) { out.push({ key: "weaponId", typeId: 0, kind: "weapon", label: say("Weapon") }); second(); }
  for (const t of types) {
    const kind = kindOfType(t), main = mainOf[kind] === t, count = countOfType(t);
    for (let n = 1; n <= count; n++) {
      out.push({
        key: main && n === 1 ? (kind === "weapon" ? "weaponId" : "armorId") : "slot:" + t.id + (n > 1 ? ":" + n : ""),
        typeId: Number(t.id), kind, label: String(t.name || say("Slot {n}", { n: t.id })) + (count > 1 ? " " + n : ""),
      });
      if (main && n === 1 && kind === "weapon") second();
    }
  }
  if (!mainOf.armor) out.push({ key: "armorId", typeId: 0, kind: "armor", label: say("Armor") });
  return out;
}

/** The equipment type a piece is worn as. One whose type is gone, or holds the
 *  other kind, goes with the main slot. */
export function typeOfPiece(proj: any, kind: GearKind, piece: any): number {
  const types = equipTypes(proj);
  const own = types.find((t) => Number(t.id) === Number(piece && piece.etypeId));
  const type = own && kindOfType(own) === kind ? own : mainType(types, kind);
  return type ? Number(type.id) : 0;
}

// ---------------------------------------------------------------- a hero's gear

export function gearId(a: any, key: string): number {
  return Number(FIXED.includes(key) ? a[key] : a.equips && a.equips[key]) || 0;
}
export function setGear(a: any, key: string, id: number): void {
  if (FIXED.includes(key)) { a[key] = id; return; }
  if (id) (a.equips = a.equips || {})[key] = id;
  else if (a.equips) delete a.equips[key];
}
/** The hero with other gear on, leaving the real one as it is. */
export function withGear(a: any, change: Record<string, number | undefined>): any {
  const next = { ...a, equips: { ...(a.equips || {}) } };
  for (const [key, id] of Object.entries(change)) if (id != null) setGear(next, key, id);
  return next;
}

const listOf = (proj: any, kind: GearKind): any[] => (kind === "weapon" ? proj.weapons : proj.armors) || [];
export function pieceById(proj: any, kind: GearKind, id: any): any {
  return listOf(proj, kind).find((e: any) => e && e.id === Number(id)) || null;
}

const blocks = (limits: GearLimits | undefined, list: keyof GearLimits, id: any): boolean =>
  !!limits && Array.isArray(limits[list]) && limits[list]!.includes(Number(id));
/** Does the actor or the class rule out this slot type? */
export function slotBlocked(limits: (GearLimits | undefined)[], typeId: number): boolean {
  return limits.some((l) => blocks(l, "slots", typeId));
}
/** Do the limits allow this piece? Permissions in traits come on top. */
export function pieceAllowed(proj: any, limits: (GearLimits | undefined)[], kind: GearKind, piece: any): boolean {
  if (slotBlocked(limits, typeOfPiece(proj, kind, piece))) return false;
  return !limits.some((l) => (kind === "weapon" ? blocks(l, "weaponTypes", piece.wtypeId) : blocks(l, "armorTypes", piece.atypeId)));
}

export interface LoosePiece { kind: GearKind; id: number }
/** Puts every piece in a slot it belongs in, and answers with those that fit
 *  nowhere, taken off. Older games could only keep a shield in the one armor
 *  slot; this moves it to the shield slot. */
export function tidyGear(proj: any, a: any, slots: SlotDef[], allowed: (kind: GearKind, piece: any) => boolean): LoosePiece[] {
  const kindOf = (key: string): GearKind => {
    if (key === "armorId") return "armor";
    if (key === "weaponId" || key === "weapon2Id") return "weapon";
    const t = equipTypes(proj).find((x) => Number(x.id) === Number(key.split(":")[1]));
    return t ? kindOfType(t) : "armor";
  };
  const loose: LoosePiece[] = [];
  for (const key of [...FIXED, ...Object.keys(a.equips || {})]) {
    const id = gearId(a, key);
    if (!id) continue;
    const kind = kindOf(key), piece = pieceById(proj, kind, id), slot = slots.find((s) => s.key === key);
    if (piece && allowed(kind, piece) && slot && slot.typeId === typeOfPiece(proj, kind, piece)) continue;
    setGear(a, key, 0);
    if (piece) loose.push({ kind, id });
  }
  return loose.filter(({ kind, id }) => {
    const piece = pieceById(proj, kind, id);
    const free = allowed(kind, piece) && slots.find((s) => s.kind === kind && !gearId(a, s.key) && s.key !== "weapon2Id" && s.typeId === typeOfPiece(proj, kind, piece));
    if (free) setGear(a, free.key, id);
    return !free;
  });
}

/** Change Equipment: `where` is "weapon", "armor" or an equipment type's id. A
 *  piece always goes to a slot of its own type. Item 0 empties the slot, and
 *  for "armor" every armor slot. */
export function forceGear(proj: any, a: any, where: "weapon" | "armor" | number, itemId: number): void {
  const slots = slotDefs(proj, !!a.weapon2Id);
  const type = typeof where === "number" ? slots.find((s) => s.typeId === where) : null;
  const kind: GearKind = type ? type.kind : where === "armor" ? "armor" : "weapon";
  if (!itemId) {
    for (const s of slots) if (type ? s.typeId === where : kind === "armor" ? s.kind === "armor" : s.key === "weaponId") setGear(a, s.key, 0);
    return;
  }
  const own = slots.filter((s) => s.kind === kind && s.key !== "weapon2Id" && s.typeId === typeOfPiece(proj, kind, pieceById(proj, kind, itemId)));
  const slot = own.find((s) => !gearId(a, s.key)) || own[0];
  setGear(a, slot ? slot.key : kind === "armor" ? "armorId" : "weaponId", itemId);
}

/** The ids of every weapon, or every armor piece, a hero has on. */
export function wornIds(proj: any, a: any, kind: GearKind): number[] {
  return slotDefs(proj, true).filter((s) => s.kind === kind).map((s) => gearId(a, s.key)).filter(Boolean);
}
