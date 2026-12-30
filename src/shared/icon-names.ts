/* RPGAtlas — src/shared/icon-names.ts
   What the built-in icons are called and which heading they stand under, so the icon
   picker can be searched ("ice", "sword", "potion"). The names of the first 128 are
   here; the states' are the names of the states; the rest are RA.MORE_ICONS in
   js/data.js, written by scripts/build-icon-set.mjs. Pure, for the unit tests.
   GPL-3.0-or-later (see LICENSE). */
/* eslint-disable @typescript-eslint/no-explicit-any */

/** Icons 0 to 127, one line for each row of 8 on the sheet. */
const CLASSIC = [
  "Knight Helm|Wizard Hat|Sun Sigil|Green Hood|Dagger|Bow|Battle Axe|Spiked Mace",
  "Fire|Ice|Lightning|Sparkles|Dark Flame|Water Drop|Rocks|Whirlwind",
  "Starburst|Rune Shield|Heart|Sword Slash|Aura|Power Up|Skull|Golden Shield",
  "Red Flask|Blue Flask|Green Flask|Golden Flask|Purple Flask|White Flask|Teal Flask|Fine Elixir",
  "Ham|Bread|Cheese|Apple|Grapes|Healing Herb|Bomb|Sack",
  "Gold Key|Iron Key|Copper Key|Treasure Chest|Sealed Letter|Blue Book|Pot of Gold|Diamond",
  "Sword|Fine Sword|Spear|Sapphire Rod|Ruby Rod|Hunting Bow|Wooden Shield|Lion Shield",
  "Leather Armor|Chain Armor|White Robe|Iron Helm|Blue Ring|Blue Cape|Leather Boots|Sapphire Amulet",
  "Paladin Helm|Ranger Hood|Dark Knight Helm|Sage Hat|Moon Sigil|Nature Sigil|Frost Sigil|Shadow Sigil",
  "Flame Sword|Frost Sword|Storm Spear|Venom Dagger|Holy Mace|Ember Staff|Tide Rod|Gale Bow",
  "Golden Sword|Obsidian Sword|Mythril Sword|Crimson Axe|Silver Spear|Runic Staff|Golden Bow|Steel Mace",
  "Golden Mail|Mythril Mail|Shadow Cloak|Forest Garb|Golden Helm|Silver Ring|Ruby Amulet|Swift Boots",
  "Fire Scroll|Ice Scroll|Storm Scroll|Holy Scroll|Crimson Tome|Emerald Tome|Violet Tome|Golden Tome",
  "Golden Apple|Frost Berries|Nightshade|Frost Bomb|Mega Potion|Mega Ether|Herbal Tonic|Life Elixir",
  "Weaken|Fire Ward|Nature Ward|Holy Ward|Mana Heart|Verdant Heart|Bone Skull|Meteor",
  "Ruby Gem|Emerald Gem|Amethyst Gem|Topaz Gem|Silver Chest|Shadow Chest|Silver Coins|Crystal Key",
].flatMap((row) => row.split("|"));

export interface IconGroup { label: string; icons: { id: number; name: string }[] }

/** Every icon in `ids` (Assets.iconIds()) under its heading, in the order the picker
 *  shows them; places on the sheet that hold no icon are left out. */
export function iconGroups(RA: any, ids: number[], base = 128): IconGroup[] {
  const stateBase = RA.STATE_ICON_BASE, moreBase = RA.MORE_ICON_BASE;
  const groups: IconGroup[] = [];
  const add = (label: string, id: number, name: string) => {
    let g = groups.find((x) => x.label === label);
    if (!g) groups.push(g = { label, icons: [] });
    g.icons.push({ id, name });
  };
  const more: [string, string][] = RA.MORE_ICONS.flatMap(([label, names]: [string, string]) => names.split("|").map((n) => [label, n]));
  const stateNames = new Map<number, string>(RA.defaultStates().map((s: any) => [s.icon, s.name]));
  const own = ids.filter((id) => id >= base && id < stateBase);
  for (const id of own) add("Your icons", id, "Icon " + id);
  for (const id of ids) if (id < base) add("Classics", id, CLASSIC[id] || "Icon " + id);
  for (const id of ids) if (id >= moreBase && more[id - moreBase]) add(more[id - moreBase][0], id, more[id - moreBase][1]);
  for (const id of ids) if (stateNames.has(id)) add("States", id, stateNames.get(id)!);
  return groups;
}

/** The icon's name, or "Icon 130" for one of the project's own. */
export function iconName(RA: any, id: number): string {
  for (const g of iconGroups(RA, [id])) for (const i of g.icons) return i.name;
  return "Icon " + id;
}
