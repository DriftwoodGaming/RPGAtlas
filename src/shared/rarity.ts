/* RPGAtlas — src/shared/rarity.ts
   The color of an item's name by its rarity, in the game's menus and in the editor.
   A rarity (Database ▸ Types ▸ Item Rarities) can bring a color of its own.
   GPL-3.0-or-later (see LICENSE). */

/* eslint-disable @typescript-eslint/no-explicit-any */

import { RA } from "./deps.js";

/** For the first five of the list: Common looks like any other text. */
const USUAL = ["", "#8fe08a", "#7fbcff", "#d3a0ff", "#ffc35c"];

/** The color of one entry of the list of rarities, "" for none. */
export function rarityTint(proj: any, rarity: any): string {
  if (!rarity) return "";
  if (/^#[0-9a-f]{6}$/i.test(String(rarity.color || ""))) return rarity.color;
  return rarity.color === "" ? "" : USUAL[RA.typeList(proj, "itemRarities").indexOf(rarity)] || "";
}
/** The color of an item, weapon or armor. */
export const rarityColor = (proj: any, entry: any): string =>
  entry && entry.rarityId ? rarityTint(proj, RA.typeList(proj, "itemRarities").find((r: any) => r.id === entry.rarityId)) : "";
