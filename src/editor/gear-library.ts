/* RPGAtlas — src/editor/gear-library.ts
   The ready-made weapons and armor (RA.WEAPON_ROWS and RA.ARMOR_ROWS in js/data.js)
   and this project. A new project starts with all of them. An older one takes the
   pieces its author picks; a copy brings the skills it unleashes, its states and its
   weapon type, found again by name, because ids differ from game to game.
   Copyright (C) 2026 RPGAtlas contributors — GPL-3.0-or-later (see LICENSE). */
/* eslint-disable @typescript-eslint/no-explicit-any */

import { RA } from "../shared/deps.js";
import type { GearKind, GearLimits } from "../shared/equip-slots";
import { traitWords } from "../shared/trait-words";
import { pieceUnleashes } from "../shared/unleash";
import { porter } from "./monster-library";

export const gearList = (proj: any, kind: GearKind): any[] => (kind === "weapon" ? proj.weapons : proj.armors) || [];
const nameOf = (proj: any, list: string, id: any): string => (RA.byId(RA.typeList(proj, list), Number(id)) || {}).name || "";

/** The heading a piece stands under: "Sword", or for armor its slot, "Head". */
export const gearHeading = (proj: any, kind: GearKind, piece: any): string =>
  (kind === "weapon" ? nameOf(proj, "weaponTypes", piece.wtypeId) : nameOf(proj, "equipTypes", piece.etypeId || 4)) || "Other";
/** Headings in the order of the Types tab. */
export function sortGearHeadings(proj: any, kind: GearKind, names: string[]): string[] {
  const order = RA.typeList(proj, kind === "weapon" ? "weaponTypes" : "equipTypes").map((t: any) => t.name);
  const at = (n: string) => (order.includes(n) ? order.indexOf(n) : order.length);
  return [...new Set(names)].sort((a, b) => at(a) - at(b));
}
const STATS: [string, string][] = [["mhp", "Max HP"], ["mmp", "Max MP"], ["atk", "Attack"], ["def", "Defense"], ["mat", "Magic"], ["mdf", "Magic Def"], ["agi", "Agility"], ["luk", "Luck"]];
export const gearStats = (piece: any): string =>
  STATS.filter(([k]) => Number(piece.params && piece.params[k])).map(([k, name]) => name + " " + (piece.params[k] > 0 ? "+" : "−") + Math.abs(piece.params[k])).join(", ");
/** What a piece does, a line each: its stats first. */
export function gearFacts(proj: any, kind: GearKind, piece: any): string[] {
  const type = kind === "armor" ? nameOf(proj, "armorTypes", piece.atypeId) : "", rarity = nameOf(proj, "itemRarities", piece.rarityId);
  return [gearStats(piece) || "No stats of its own", [rarity, type].filter(Boolean).join(" · "), ...pieceUnleashes(proj, kind, piece),
    ...(piece.traits || []).map((t: any) => traitWords(proj, t))].filter(Boolean);
}

export function missingGear(project: any, stock: any, kind: GearKind): any[] {
  const names = new Set(gearList(project, kind).map((x) => x.name));
  return gearList(stock, kind).filter((x) => !names.has(x.name));
}
/** Copy ready-made pieces into the project. Returns the ids they have there; one the
 *  project already has (by its name) stays as it is. */
export function addBuiltInGear(project: any, kind: GearKind, wanted: any[], stock: any): number[] {
  const bring = porter(project, stock);
  return wanted.map((x) => bring.gear(kind, x.id));
}
/** What a ready-made class cannot use, in the numbers of this project. */
export function stockLimits(project: any, stock: any, theirs: any): GearLimits {
  const out: GearLimits = {}, no = theirs.cannotWear || {};
  for (const [key, list] of [["weaponTypes", "weaponTypes"], ["armorTypes", "armorTypes"], ["slots", "equipTypes"]] as const) {
    const names = (no[key] || []).map((id: any) => nameOf(stock, list, id));
    const ids = RA.typeList(project, list).filter((t: any) => names.includes(t.name)).map((t: any) => t.id);
    if (ids.length) out[key] = ids;
  }
  return out;
}
