/* RPGAtlas — src/shared/piece-library.ts
   The Studio's built-in shelf of 3D pieces: blocks, slopes, roofs, fences,
   lamps, whole buildings and furnished scenes, made from the built-in tile art.

   Entries are plain MapPiece lists (positions relative to the set's corner), so
   placing "Small House" gives the author ordinary pieces to pull apart, not a
   sealed object. Tiles are named by key and looked up at call time: an entry
   whose tiles are missing is simply left out.
   Copyright (C) 2026 RPGAtlas contributors — GPL-3.0-or-later (see LICENSE). */

import type { MapPiece } from "./schema";

export type ShelfGroup = "blocks" | "slopes" | "roofs" | "fences" | "buildings" | "scenes" | "lights";
export const SHELF_GROUPS: { id: ShelfGroup; name: string }[] = [
  { id: "blocks", name: "Blocks" },
  { id: "slopes", name: "Slopes & Stairs" },
  { id: "roofs", name: "Roofs" },
  { id: "fences", name: "Fences & Pillars" },
  { id: "buildings", name: "Buildings" },
  { id: "scenes", name: "Scenes" },
  { id: "lights", name: "Lamps" },
];

export interface ShelfItem { id: string; name: string; group: ShelfGroup; pieces: MapPiece[] }

type Draft = Partial<Omit<MapPiece, "top" | "front" | "side" | "paint">> & {
  kind: MapPiece["kind"]; top?: string; front?: string; side?: string; paint?: Record<string, string>;
};

// ============================ words for the longer entries ============================
/** The four walls and floor of a building, with doors and windows laid on.
 *  `s`, `n`, `e` and `w` list pictures by "across,up" on that side. */
interface Walls {
  x?: number; y?: number; z?: number; w: number; d: number; h: number; wall: string; floor?: string;
  s?: Record<string, string>; n?: Record<string, string>; e?: Record<string, string>; w_?: Record<string, string>;
}
function walls(o: Walls): Draft {
  const paint: Record<string, string> = {};
  for (const [face, list] of [["s", o.s], ["n", o.n], ["e", o.e], ["w", o.w_]] as const) {
    for (const [at, key] of Object.entries(list || {})) paint[face + ":" + at] = key;
  }
  return { kind: "block", x: o.x || 0, y: o.y || 0, z: o.z || 0, w: o.w, d: o.d, h: o.h, top: o.floor || "woodfloor", front: o.wall, side: o.wall, paint };
}
type Rest = Partial<Draft>;
const roof = (top: string, gable: string, w: number, d: number, z: number, h: number, more?: Rest): Draft =>
  ({ kind: "roof", w, d, z, h, dir: 0, top, side: gable, front: gable, ...more });
const block = (top: string, front: string, x: number, y: number, w: number, d: number, h: number, more?: Rest): Draft =>
  ({ kind: "block", top, front, x, y, w, d, h, ...more });
const column = (top: string, front: string, x: number, y: number, h: number, more?: Rest): Draft =>
  ({ kind: "column", top, front, x, y, h, ...more });
const stairs = (top: string, front: string, x: number, y: number, w: number, d: number, h: number, more?: Rest): Draft =>
  ({ kind: "stairs", top, front, x, y, w, d, h, dir: 3, ...more });
/** A prop at a place; tall ones say how many tiles wide and high. */
const put = (front: string, x: number, y: number, w = 1, h = 1, more?: Rest): Draft =>
  ({ kind: "prop", front, x, y, w, h, ...(w > 1 || h > 1 ? { stretch: true } : {}), ...more });
/** Fence panels along the front, and along the west (1) or east (2) side. */
const south = (front: string, x: number, y: number, w: number, more?: Rest): Draft => ({ kind: "fence", front, x, y, w, dir: 0, ...more });
const sideways = (front: string, x: number, y: number, d: number, dir: 1 | 2, more?: Rest): Draft => ({ kind: "fence", front, x, y, d, dir, ...more });
/** A fence all the way round, with a gap in the front. */
const pen = (front: string, w: number, d: number, gap: number, more?: Rest): Draft[] => [
  { kind: "fence", front, w, dir: 3, ...more }, sideways(front, 0, 0, d, 1, more), sideways(front, w - 1, 0, d, 2, more),
  ...(gap > 0 ? [south(front, 0, d - 1, gap, more)] : []), ...(gap + 1 < w ? [south(front, gap + 1, d - 1, w - gap - 1, more)] : []),
];
/** A room seen from the front: a floor, a back wall and what hangs on it. */
const room = (floor: string, wall: string, w: number, d: number, hang: Record<string, string>): Draft[] => [
  walls({ w, d: 1, h: 2, wall, floor: wall, s: hang }), block(floor, wall, 0, 1, w, d, 0.5),
];
const LOW = { z: 0.5 };
const lamp = (color: string, radius: number) => ({ light: { color, radius }, glow: true });
const WARM = lamp("#ffc87a", 170), FIRE = lamp("#ff9a4a", 220);

/** Every built-in entry whose pictures exist. `tileOf` maps a tile key (with or
 *  without the built-in prefix and suffix) to its id, 0 when there is none. */
export function shelfItems(tileOf: (key: string) => number): ShelfItem[] {
  const out: ShelfItem[] = [];
  const add = (id: string, name: string, group: ShelfGroup, ...drafts: Draft[]) => {
    let missing = false;
    const T = (k?: string) => {
      if (!k) return undefined;
      const t = tileOf(k);
      if (!t) missing = true;
      return t;
    };
    const pieces = drafts.map((d, i) => {
      const p: Record<string, unknown> = { x: 0, y: 0, z: 0, w: 1, d: 1, h: 1, ...d, id: i + 1, name };
      for (const k of ["top", "front", "side"]) { if (d[k as "top"]) p[k] = T(d[k as "top"]); else delete p[k]; }
      if (d.paint) p.paint = Object.fromEntries(Object.entries(d.paint).map(([k, v]) => [k, T(v)]));
      return p as unknown as MapPiece;
    });
    if (!missing) out.push({ id, name, group, pieces });
  };

  // ---- blocks ----
  add("grass", "Grass Cliff", "blocks", { kind: "block", top: "grass", front: "cliff" });
  add("dirt", "Dirt Mound", "blocks", { kind: "block", top: "dirt", front: "cliff", h: 0.5 });
  add("stone", "Stone Block", "blocks", { kind: "block", top: "stonefloor", front: "wall_stone" });
  add("brick", "Brick Block", "blocks", { kind: "block", top: "brickfloor", front: "wall_brick" });
  add("wood", "Wooden Block", "blocks", { kind: "block", top: "woodfloor", front: "wall_wood" });
  add("castle", "Castle Block", "blocks", { kind: "block", top: "flagstone", front: "wall_castle", h: 2 });
  add("plaster", "House Walls", "blocks", { kind: "block", top: "woodfloor", front: "wall_plaster", w: 3, d: 2, h: 2 });
  add("sand", "Sandstone Block", "blocks", { kind: "block", top: "sand", front: "wall_sandstone" });
  add("snow", "Snowy Cliff", "blocks", { kind: "block", top: "snow", front: "cavewall_ice" });
  add("cave", "Cave Rock", "blocks", { kind: "block", top: "cavefloor", front: "cavewall", h: 2 });
  add("dungeon", "Dungeon Wall", "blocks", { kind: "block", top: "dungeonfloor", front: "wall_dungeon", h: 2 });
  add("marble", "Marble Block", "blocks", { kind: "block", top: "marble", front: "wall_marble" });
  add("lava", "Scorched Rock", "blocks", { kind: "block", top: "ash", front: "wall_hell" });
  add("deck", "Wooden Deck", "blocks", { kind: "block", top: "woodfloor", front: "wall_log", h: 0.5, w: 2, d: 2 });
  add("cloudblock", "Cloud", "blocks", { kind: "block", top: "cloud", front: "cloud", h: 0.5, w: 2, d: 2 });
  add("cratebox", "Big Crate", "blocks", { kind: "block", top: "crate", front: "crate" });
  add("hedgeblock", "Hedge Block", "blocks", { kind: "block", top: "hedge", front: "hedge", walk: "block" });
  for (const [id, name, top, front, h] of [
    ["cliff-savanna", "Savanna Cliff", "grass_savanna", "cliff_sand"], ["cliff-autumn", "Autumn Cliff", "grass_autumn", "cliff_autumn"],
    ["cliff-gray", "Grey Cliff", "grass", "cliff_gray"], ["cliff-frost", "Frosty Cliff", "grass_frost", "cliff_snow"],
    ["cliff-snow", "Deep Snow Cliff", "snow_deep", "cliff_snow"], ["cliff-sand", "Beach Cliff", "beach", "cliff_sand"],
    ["cliff-mesa", "Red Desert Cliff", "sand_red", "cliff_mesa"], ["cliff-dark", "Blighted Cliff", "grass_blight", "cliff_dark"],
    ["cliff-jungle", "Jungle Rock", "jungle_floor", "cavewall_moss"], ["cliff-meadow", "Flower Hill", "meadow", "cliff"],
    ["cliff-magic", "Enchanted Hill", "magic_grass", "cliff_dark"], ["cliff-moss", "Mossy Hill", "moss_ground", "cavewall_moss"],
    ["cave-sand", "Desert Cave Rock", "sand", "cavewall_sand", 2], ["cave-red", "Red Cave Rock", "cavefloor", "cavewall_red", 2],
    ["cave-crystal", "Crystal Cave Rock", "crystal_sand", "cavewall_crystal", 2], ["cave-lava", "Lava Cave Rock", "lava_crust", "cavewall_lava", 2],
    ["cobble", "Cobblestone Block", "cobblestone", "wall_cobble"], ["stone-mossy", "Mossy Stone Block", "cobble_moss", "wall_stone_mossy"],
    ["stone-ruined", "Crumbling Block", "stone_overgrown", "wall_ruined"], ["brick-white", "White Brick Block", "white_bricks", "wall_brick_white"],
    ["brick-dark", "Dark Brick Block", "slate_floor", "wall_brick_dark"], ["brick-yellow", "Yellow Brick Block", "sandstonefloor", "wall_brick_yellow"],
    ["brick-mossy", "Mossy Brick Block", "stone_overgrown", "wall_brick_mossy"], ["temple", "Temple Block", "temple_floor", "wall_temple"],
    ["gold", "Golden Block", "gold_floor", "wall_gold"], ["obsidian", "Obsidian Block", "obsidian_floor", "wall_obsidian"],
    ["ice", "Ice Block", "ice_bricks", "wall_ice"], ["crystal", "Crystal Block", "crystalfloor", "wall_crystal"],
    ["metal", "Metal Block", "metalfloor", "wall_metal"], ["machine", "Machine Block", "machine_floor", "wall_machine", 2],
    ["bone", "Bone Block", "bone_floor", "wall_bone"], ["adobe", "Clay Block", "clay", "wall_adobe"],
    ["bamboo", "Bamboo Block", "tatami", "wall_bamboo"], ["snowy", "Snowy Wall Block", "snow", "wall_snowy"],
    ["log", "Log Block", "woodfloor", "wall_log"], ["bookblock", "Book Wall", "darkwood", "bookwall", 2],
    ["hay", "Hay Block", "straw", "straw"], ["hedge-autumn", "Autumn Hedge Block", "hedge_autumn", "hedge_autumn"],
    ["hedge-flower", "Flowering Hedge Block", "hedge_flower", "hedge_flower"],
  ] as [string, string, string, string, number?][]) add(id, name, "blocks", block(top, front, 0, 0, 1, 1, h || 1));
  for (const [id, name, floor, wall] of [
    ["walls-white", "White House Walls", "woodfloor", "wall_plaster_white"], ["walls-blue", "Blue House Walls", "woodfloor", "wall_plaster_blue"],
    ["walls-green", "Green House Walls", "woodfloor", "wall_plaster_green"], ["walls-rose", "Rose House Walls", "woodfloor", "wall_plaster_rose"],
    ["walls-boards", "White Board Walls", "wood_pale", "wall_boards_white"], ["walls-boards-blue", "Blue Board Walls", "wood_pale", "wall_boards_blue"],
    ["walls-barn", "Barn Walls", "wood_grey", "wall_barn"], ["walls-paper", "Paper Screen Walls", "tatami", "wall_paper"],
    ["walls-castle", "Castle Walls", "castle_floor", "wall_castle"], ["walls-palisade", "Log Fort Walls", "woodfloor", "wall_palisade"],
  ]) add(id, name, "blocks", block(floor, wall, 0, 0, 3, 2, 2));
  for (const [id, name, top, front, w, d] of [
    ["step-stone", "Stone Platform", "flagstone", "wall_stone", 3, 3], ["step-temple", "Temple Platform", "temple_floor", "wall_temple", 3, 3],
    ["step-carpet", "Carpeted Platform", "carpet", "wall_marble", 3, 2], ["step-stage", "Wooden Stage", "parquet", "wall_wood", 4, 2],
    ["step-plaza", "Town Square", "plaza", "wall_brick", 4, 4], ["step-sun", "Sun Mosaic Floor", "sun_mosaic", "wall_sandstone", 3, 3],
    ["bed-tilled", "Raised Garden Bed", "tilled", "wall_log", 3, 1], ["bed-flowers", "Raised Flower Bed", "tulip_field", "wall_brick", 3, 1],
    ["bed-crops", "Raised Carrot Bed", "carrots", "wall_log", 3, 1], ["floe", "Ice Floe", "ice", "wall_ice", 2, 2],
  ] as [string, string, string, string, number, number][]) add(id, name, "blocks", block(top, front, 0, 0, w, d, 0.5));
  for (const [id, name, top, front] of [
    ["pool-stone", "Stone Pool", "water", "wall_stone"], ["pool-marble", "Marble Pool", "water_tropic", "wall_marble"], ["pool-lava", "Lava Pool", "lava", "wall_hell"],
    ["pool-magic", "Magic Pool", "water_magic", "wall_obsidian"], ["pool-spring", "Hot Spring Pool", "hot_spring", "wall_cobble"], ["pool-acid", "Acid Tank", "acid", "wall_metal"],
  ]) add(id, name, "blocks", block(top, front, 0, 0, 3, 2, 0.5, { walk: "block" }));

  // ---- slopes & stairs ----
  add("slope-grass", "Grass Slope", "slopes", { kind: "slope", top: "grass", front: "cliff", dir: 3 });
  add("slope-dirt", "Dirt Slope", "slopes", { kind: "slope", top: "dirt", front: "cliff", dir: 3 });
  add("slope-stone", "Stone Ramp", "slopes", { kind: "slope", top: "stonefloor", front: "wall_stone", dir: 3 });
  add("slope-snow", "Snow Slope", "slopes", { kind: "slope", top: "snow", front: "cavewall_ice", dir: 3 });
  add("slope-sand", "Sand Slope", "slopes", { kind: "slope", top: "sand", front: "wall_sandstone", dir: 3 });
  add("stairs-stone", "Stone Stairs", "slopes", { kind: "stairs", top: "stonefloor", front: "wall_stone", dir: 3 });
  add("stairs-wood", "Wooden Stairs", "slopes", { kind: "stairs", top: "woodfloor", front: "wall_wood", dir: 3 });
  add("stairs-marble", "Marble Stairs", "slopes", { kind: "stairs", top: "marble", front: "wall_marble", dir: 3 });
  add("ladder", "Ladder", "slopes", { kind: "ladder", front: "ladder", dir: 3, h: 2 });
  add("vines", "Climbing Vines", "slopes", { kind: "ladder", front: "vines", dir: 3, h: 2 });
  for (const [id, name, top, front] of [
    ["slope-savanna", "Savanna Slope", "grass_savanna", "cliff_sand"], ["slope-autumn", "Autumn Slope", "grass_autumn", "cliff_autumn"],
    ["slope-gray", "Grey Cliff Slope", "grass", "cliff_gray"], ["slope-frost", "Frosty Slope", "grass_frost", "cliff_snow"],
    ["slope-beach", "Beach Slope", "beach", "cliff_sand"], ["slope-mesa", "Red Desert Slope", "sand_red", "cliff_mesa"],
    ["slope-dark", "Blighted Slope", "grass_blight", "cliff_dark"], ["slope-jungle", "Jungle Slope", "jungle_floor", "cavewall_moss"],
    ["slope-gravel", "Gravel Slope", "gravel", "cliff"], ["slope-cave", "Cave Slope", "cavefloor", "cavewall"], ["slope-lava", "Lava Rock Slope", "lava_crust", "cavewall_lava"],
    ["slope-cobble", "Cobblestone Ramp", "cobblestone", "wall_cobble"], ["slope-wood", "Wooden Ramp", "woodfloor", "wall_wood"],
    ["slope-metal", "Metal Ramp", "metalfloor", "wall_metal"], ["slope-road", "Road Ramp", "road", "wall_cobble"], ["slope-ice", "Ice Ramp", "ice", "wall_ice"],
  ]) add(id, name, "slopes", { kind: "slope", top, front, dir: 3 });
  for (const [id, name, top, front] of [
    ["stairs-brick", "Brick Stairs", "brickfloor", "wall_brick"], ["stairs-cobble", "Cobblestone Stairs", "cobblestone", "wall_cobble"],
    ["stairs-mossy", "Mossy Stairs", "cobble_moss", "wall_stone_mossy"], ["stairs-sand", "Sandstone Stairs", "sandstonefloor", "wall_sandstone"],
    ["stairs-castle", "Castle Stairs", "castle_floor", "wall_castle"], ["stairs-dungeon", "Dungeon Stairs", "dungeonfloor", "wall_dungeon"],
    ["stairs-temple", "Temple Stairs", "temple_floor", "wall_temple"], ["stairs-gold", "Golden Stairs", "gold_floor", "wall_gold"],
    ["stairs-obsidian", "Obsidian Stairs", "obsidian_floor", "wall_obsidian"], ["stairs-ice", "Ice Stairs", "ice_bricks", "wall_ice"],
    ["stairs-crystal", "Crystal Stairs", "crystalfloor", "wall_crystal"], ["stairs-metal", "Metal Stairs", "metalfloor", "wall_metal"],
    ["stairs-log", "Log Stairs", "woodfloor", "wall_log"], ["stairs-snow", "Snowy Stairs", "snow", "wall_snowy"],
  ]) add(id, name, "slopes", { kind: "stairs", top, front, dir: 3 });
  add("grand-marble", "Grand Marble Stairs", "slopes", stairs("marble", "wall_marble", 0, 0, 4, 2, 2));
  add("grand-stone", "Grand Stone Stairs", "slopes", stairs("stonefloor", "wall_stone", 0, 0, 4, 2, 2));
  add("grand-temple", "Grand Temple Stairs", "slopes", stairs("temple_floor", "wall_temple", 0, 0, 5, 3, 3));
  add("grand-carpet", "Red Carpet Stairs", "slopes", stairs("marble", "wall_marble", 0, 0, 1, 2, 2), stairs("carpet", "wall_marble", 1, 0, 2, 2, 2), stairs("marble", "wall_marble", 3, 0, 1, 2, 2));
  add("steps-both", "Steps Up and Over", "slopes", stairs("woodfloor", "wall_wood", 0, 0, 1, 1, 1, { dir: 2 }), block("woodfloor", "wall_wood", 1, 0, 1, 1, 1), stairs("woodfloor", "wall_wood", 2, 0, 1, 1, 1, { dir: 1 }));
  add("ladder-tall", "Tall Ladder", "slopes", { kind: "ladder", front: "ladder", dir: 3, h: 4 });

  // ---- roofs ----
  for (const [key, name, gable] of [
    ["roof_red", "Red Roof", "wall_wood"], ["roof_blue", "Blue Roof", "wall_plaster"], ["roof_green", "Green Roof", "wall_plaster"],
    ["roof_slate", "Slate Roof", "wall_stone"], ["roof_wood", "Shingle Roof", "wall_log"], ["roof_thatch", "Thatched Roof", "wall_plaster"],
    ["roof_gold", "Golden Roof", "wall_marble"], ["roof_orange", "Orange Roof", "wall_plaster_white"], ["roof_purple", "Purple Roof", "wall_plaster_white"],
    ["roof_teal", "Teal Roof", "wall_plaster_white"], ["roof_black", "Black Roof", "wall_brick_dark"], ["roof_pink", "Pink Roof", "wall_plaster_rose"],
    ["roof_white", "White Roof", "wall_boards_white"], ["roof_copper", "Copper Roof", "wall_brick_yellow"], ["roof_shingle_red", "Red Shingle Roof", "wall_boards_white"],
    ["roof_shingle_green", "Green Shingle Roof", "wall_log"], ["roof_palm", "Palm Leaf Roof", "wall_bamboo"], ["roof_tin", "Tin Roof", "wall_barn"],
    ["roof_snow", "Snowy Roof", "wall_log"], ["roof_moss", "Mossy Roof", "wall_cobble"], ["roof_glass", "Glass Roof", "roof_glass"],
  ]) add(key, name, "roofs", { kind: "roof", top: key, side: gable, front: gable, w: 4, d: 3, h: 1.5, dir: 0 });
  add("roof-steeple", "Pointed Tower Roof", "roofs", roof("roof_slate", "wall_stone", 2, 2, 0, 3));
  add("roof-steeple-red", "Red Tower Roof", "roofs", roof("roof_red", "wall_castle", 3, 3, 0, 3));
  add("roof-barn", "Big Barn Roof", "roofs", roof("roof_tin", "wall_barn", 5, 6, 0, 2.5, { dir: 1 }));
  add("roof-porch", "Porch Roof", "roofs", roof("roof_wood", "wall_wood", 3, 2, 1.5, 0.5), column("woodfloor", "wall_log", 0, 1, 1.5), column("woodfloor", "wall_log", 2, 1, 1.5));
  add("roof-crossed", "Crossed Roof", "roofs", roof("roof_blue", "wall_plaster", 6, 4, 0, 2), roof("roof_blue", "wall_plaster", 2, 3, 0, 1.5, { x: 2, y: 2, dir: 1 }));

  // ---- fences & pillars ----
  add("fence", "Wooden Fence", "fences", { kind: "fence", front: "fence", dir: 0 });
  add("fence-white", "White Fence", "fences", { kind: "fence", front: "fence_white", dir: 0 });
  add("fence-iron", "Iron Fence", "fences", { kind: "fence", front: "fence_iron", dir: 0 });
  add("wall-low", "Garden Wall", "fences", { kind: "block", top: "wall_low", front: "wall_low", h: 0.5, walk: "block" });
  add("hedge", "Hedge", "fences", { kind: "fence", front: "hedge", dir: 0 });
  add("pillar-stone", "Stone Column", "fences", { kind: "column", top: "stonefloor", front: "wall_stone", h: 2 });
  add("pillar-marble", "Marble Column", "fences", { kind: "column", top: "marble", front: "wall_marble", h: 3 });
  add("post-wood", "Wooden Post", "fences", { kind: "column", top: "woodfloor", front: "wall_log", h: 1.5 });
  for (const [key, name] of [
    ["fence_dark", "Dark Fence"], ["fence_bamboo", "Bamboo Fence"], ["fence_gold", "Golden Railing"], ["fence_stone", "Stone Railing"], ["fence_rope", "Rope Fence"],
    ["fence_bone", "Bone Fence"], ["fence_log", "Log Fence"], ["hedge_flower", "Flowering Hedge"], ["hedge_autumn", "Autumn Hedge"], ["hedge_snow", "Snowy Hedge"], ["hedge_thorn", "Thorn Hedge"],
  ]) add(key, name, "fences", { kind: "fence", front: key, dir: 0 });
  add("fence-tall", "Tall Iron Bars", "fences", { kind: "fence", front: "fence_iron", dir: 0, h: 2, stretch: true });
  add("gate-garden", "Garden Gate", "fences", { kind: "fence", front: "gate_garden", dir: 0, walk: "through" });
  for (const [key, name] of [["wall_low_brick", "Low Brick Wall"], ["wall_low_sand", "Low Sandstone Wall"], ["wall_low_snow", "Snowy Garden Wall"]]) {
    add(key, name, "fences", { kind: "block", top: key, front: key, h: 0.5, walk: "block" });
  }
  add("pen-wood", "Animal Pen", "fences", ...pen("fence", 5, 4, 2));
  add("pen-white", "White Garden Fence", "fences", ...pen("fence_white", 5, 4, 2));
  add("pen-iron", "Iron Fence Yard", "fences", ...pen("fence_iron", 6, 5, 2));
  for (const [id, name, top, front, h] of [
    ["column-sand", "Sandstone Column", "sandstonefloor", "wall_sandstone", 3], ["column-castle", "Castle Column", "castle_floor", "wall_castle", 3],
    ["column-temple", "Temple Column", "temple_floor", "wall_temple", 3], ["column-gold", "Golden Column", "gold_floor", "wall_gold", 3],
    ["column-obsidian", "Obsidian Column", "obsidian_floor", "wall_obsidian", 3], ["column-ice", "Ice Column", "ice_bricks", "wall_ice", 3],
    ["column-crystal", "Crystal Column", "crystalfloor", "wall_crystal", 2], ["column-dungeon", "Dungeon Column", "dungeonfloor", "wall_dungeon", 2],
    ["column-moss", "Mossy Column", "cobble_moss", "wall_stone_mossy", 2], ["column-broken", "Broken Column", "stone_overgrown", "wall_ruined", 1],
    ["column-brick", "Brick Column", "brickfloor", "wall_brick", 2], ["column-metal", "Metal Column", "metalfloor", "wall_metal", 3],
  ] as [string, string, string, string, number][]) add(id, name, "fences", column(top, front, 0, 0, h));
  add("column-wide", "Giant Stone Column", "fences", column("flagstone", "wall_castle", 0, 0, 4, { w: 2, d: 2 }));

  // ---- buildings ----
  add("house-small", "Small House", "buildings",
    { kind: "block", w: 4, d: 3, h: 2, top: "woodfloor", front: "wall_plaster", side: "wall_plaster",
      paint: { "s:1,0": "door", "s:0,1": "window_plaster", "s:3,1": "window_plaster", "w:1,1": "window_plaster", "e:1,1": "window_plaster" } },
    { kind: "roof", z: 2, w: 4, d: 3, h: 1.5, dir: 0, top: "roof_red", side: "wall_plaster", front: "wall_plaster" });
  add("house-log", "Log Cabin", "buildings",
    { kind: "block", w: 5, d: 3, h: 2, top: "woodfloor", front: "wall_log", side: "wall_log",
      paint: { "s:2,0": "door", "s:0,1": "window", "s:4,1": "window", "e:1,1": "window", "w:1,1": "window" } },
    { kind: "roof", z: 2, w: 5, d: 3, h: 1.5, dir: 0, top: "roof_wood", side: "wall_log", front: "wall_log" },
    { kind: "column", x: 4, y: 0, z: 2, h: 2.5, top: "stonefloor", front: "wall_stone" });
  add("house-town", "Town House", "buildings",
    { kind: "block", w: 4, d: 4, h: 2, top: "woodfloor", front: "wall_stone", side: "wall_stone",
      paint: { "s:1,0": "door", "s:3,0": "window_stone", "e:1,1": "window_stone", "w:1,1": "window_stone" } },
    { kind: "block", z: 2, w: 4, d: 4, h: 2, top: "woodfloor", front: "wall_plaster", side: "wall_plaster",
      paint: { "s:0,1": "window_plaster", "s:1,1": "window_plaster", "s:3,1": "window_plaster", "e:2,1": "window_plaster", "w:2,1": "window_plaster" } },
    { kind: "roof", z: 4, w: 4, d: 4, h: 2, dir: 0, top: "roof_slate", side: "wall_plaster", front: "wall_plaster" });
  add("shop", "Village Shop", "buildings",
    { kind: "block", w: 5, d: 3, h: 2, top: "woodfloor", front: "wall_brick", side: "wall_brick",
      paint: { "s:2,0": "door", "s:0,0": "window", "s:1,0": "window", "s:4,0": "window", "e:1,1": "window", "w:1,1": "window" } },
    { kind: "roof", z: 2, w: 5, d: 3, h: 1.5, dir: 0, top: "roof_blue", side: "wall_brick", front: "wall_brick" });
  add("tower", "Castle Tower", "buildings",
    { kind: "block", w: 3, d: 3, h: 5, top: "flagstone", front: "wall_castle", side: "wall_castle",
      paint: { "s:1,0": "door_arch", "s:1,3": "window_stone", "e:1,3": "window_stone", "w:1,3": "window_stone" } },
    { kind: "fence", z: 5, w: 3, dir: 0, front: "wall_low" },
    { kind: "fence", z: 5, w: 3, dir: 3, front: "wall_low" },
    { kind: "fence", z: 5, d: 3, dir: 1, front: "wall_low" },
    { kind: "fence", x: 2, z: 5, d: 3, dir: 2, front: "wall_low" });
  add("castle-wall", "Castle Gate", "buildings",
    { kind: "block", w: 2, h: 3, top: "flagstone", front: "wall_castle", paint: { "s:0,1": "banner_wall" } },
    { kind: "block", x: 4, w: 2, h: 3, top: "flagstone", front: "wall_castle", paint: { "s:1,1": "banner_wall" } },
    { kind: "block", x: 2, z: 2, w: 2, h: 1, top: "flagstone", front: "wall_castle" });
  add("bridge", "Stone Bridge", "buildings",
    { kind: "stairs", w: 1, d: 2, h: 1, dir: 2, top: "stonefloor", front: "wall_stone" },
    { kind: "block", x: 1, w: 4, d: 2, h: 1, top: "stonefloor", front: "wall_stone" },
    { kind: "stairs", x: 5, w: 1, d: 2, h: 1, dir: 1, top: "stonefloor", front: "wall_stone" });
  add("pier", "Wooden Pier", "buildings",
    { kind: "block", w: 2, d: 5, h: 0.5, top: "woodfloor", front: "wall_log" },
    { kind: "column", x: 0, y: 4, h: 1, z: 0, top: "woodfloor", front: "wall_log" });
  add("terrace", "Hill with Stairs", "buildings",
    { kind: "block", w: 6, d: 4, h: 2, top: "grass", front: "cliff" },
    { kind: "stairs", x: 2, y: 4, w: 2, d: 2, h: 2, dir: 3, top: "stonefloor", front: "wall_stone" });
  add("ruin", "Old Ruin", "buildings",
    { kind: "block", w: 5, d: 4, h: 0.5, top: "flagstone", front: "wall_stone" },
    { kind: "column", z: 0.5, h: 2.5, top: "stonefloor", front: "wall_stone" },
    { kind: "column", x: 4, z: 0.5, h: 2.5, top: "stonefloor", front: "wall_stone" },
    { kind: "column", y: 3, z: 0.5, h: 1, top: "stonefloor", front: "wall_stone" },
    { kind: "column", x: 4, y: 3, z: 0.5, h: 2, top: "stonefloor", front: "wall_stone" },
    { kind: "block", z: 3, w: 5, h: 0.5, top: "stonefloor", front: "wall_stone" });
  // Homes
  const cottage = (id: string, name: string, wall: string, top: string, door: string, window: string, floor = "woodfloor") => add(id, name, "buildings",
    walls({ w: 4, d: 3, h: 2, wall, floor, s: { "1,0": door, "0,1": window, "3,1": window }, e: { "1,1": window }, w_: { "1,1": window } }),
    roof(top, wall, 4, 3, 2, 1.5));
  cottage("cottage-thatch", "Thatched Cottage", "wall_plaster_white", "roof_thatch", "door_green", "window_flowers");
  cottage("cottage-blue", "Blue Cottage", "wall_plaster_blue", "roof_white", "door_white", "window_shutters");
  cottage("cottage-rose", "Rose Cottage", "wall_plaster_rose", "roof_pink", "door_red", "window_flowers");
  cottage("cottage-green", "Green Cottage", "wall_plaster_green", "roof_orange", "door_blue", "window_shutters");
  cottage("cottage-stone", "Stone Cottage", "wall_cobble", "roof_moss", "door_round", "window_round");
  cottage("cottage-snow", "Winter Cabin", "wall_log", "roof_snow", "door", "window_log_lit");
  cottage("cottage-beach", "Beach Hut", "wall_boards_blue", "roof_palm", "door_white", "window_round", "wood_pale");
  cottage("cottage-dark", "Haunted House", "wall_brick_dark", "roof_black", "door_dark", "window_brick_lit");
  add("house-family", "Family House", "buildings",
    walls({ w: 6, d: 4, h: 2, wall: "wall_brick_white", s: { "2,0": "door_red", "0,0": "window_flowers", "4,0": "window_flowers", "5,0": "window_flowers" }, e: { "1,1": "window_white", "2,1": "window_white" }, w_: { "1,1": "window_white", "2,1": "window_white" } }),
    walls({ z: 2, w: 6, d: 4, h: 1, wall: "wall_plaster_white", s: { "0,0": "window_shutters", "2,0": "window_shutters", "3,0": "window_shutters", "5,0": "window_shutters" } }),
    roof("roof_shingle_red", "wall_plaster_white", 6, 4, 3, 2), column("brickfloor", "wall_brick", 5, 1, 3, { z: 3 }));
  add("house-manor", "Manor House", "buildings",
    walls({ w: 9, d: 4, h: 3, wall: "wall_brick", s: { "4,0": "door_double", "1,0": "window_brick", "2,0": "window_brick", "6,0": "window_brick", "7,0": "window_brick", "1,2": "window_brick", "2,2": "window_brick", "4,2": "window_round", "6,2": "window_brick", "7,2": "window_brick" }, e: { "1,1": "window_brick", "2,1": "window_brick" }, w_: { "1,1": "window_brick", "2,1": "window_brick" } }),
    roof("roof_slate", "wall_brick", 9, 4, 3, 2), column("marble", "wall_marble", 3, 4, 2), column("marble", "wall_marble", 5, 4, 2), block("marble", "wall_marble", 3, 4, 3, 1, 0.5, { z: 2 }));
  add("house-desert", "Desert House", "buildings",
    walls({ w: 4, d: 3, h: 2, wall: "wall_adobe", floor: "clay", s: { "1,0": "door_curtain", "3,1": "window_arrow", "0,1": "window_arrow" }, e: { "1,1": "window_arrow" }, w_: { "1,1": "window_arrow" } }),
    walls({ x: 0, y: 0, z: 2, w: 2, d: 2, h: 1.5, wall: "wall_adobe", floor: "clay", s: { "0,0": "window_arrow" } }));
  add("house-paper", "Paper Screen House", "buildings",
    block("wood_cherry", "wall_log", 0, 0, 6, 5, 0.5),
    walls({ x: 0, y: 0, z: 0.5, w: 6, d: 4, h: 2, wall: "wall_paper", floor: "tatami", s: { "2,0": "door_shoji", "3,0": "door_shoji", "0,1": "window_shoji", "5,1": "window_shoji" }, e: { "1,1": "window_shoji" }, w_: { "1,1": "window_shoji" } }),
    roof("roof_black", "wall_paper", 6, 4, 2.5, 1.5));
  add("house-bamboo", "Jungle Stilt House", "buildings",
    column("woodfloor", "wall_log", 0, 0, 1.5), column("woodfloor", "wall_log", 3, 0, 1.5), column("woodfloor", "wall_log", 0, 2, 1.5), column("woodfloor", "wall_log", 3, 2, 1.5),
    walls({ z: 1.5, w: 4, d: 3, h: 2, wall: "wall_bamboo", s: { "1,0": "door_curtain", "3,1": "window_round" }, e: { "1,1": "window_round" } }),
    roof("roof_palm", "wall_bamboo", 4, 3, 3.5, 1.5), stairs("woodfloor", "wall_log", 1, 3, 1, 2, 1.5));
  add("house-ice", "Ice Palace", "buildings",
    walls({ w: 5, d: 4, h: 3, wall: "wall_ice", floor: "ice_bricks", s: { "2,0": "door_glass", "0,1": "window_round", "4,1": "window_round" }, e: { "1,1": "window_round" }, w_: { "1,1": "window_round" } }),
    roof("roof_glass", "wall_ice", 5, 4, 3, 2), column("ice_bricks", "wall_ice", 0, 4, 4), column("ice_bricks", "wall_ice", 4, 4, 4));
  // Shops and town
  const store = (id: string, name: string, wall: string, top: string, sign: string, door: string, window: string) => add(id, name, "buildings",
    walls({ w: 5, d: 3, h: 2, wall, s: { "2,0": door, "0,0": window, "4,0": window, "1,1": sign, "3,1": "wall_lantern" }, e: { "1,1": window }, w_: { "1,1": window } }),
    roof(top, wall, 5, 3, 2, 1.5));
  store("shop-weapons", "Weapon Shop", "wall_stone", "roof_slate", "shop_weapons", "door", "window_stone");
  store("shop-armor", "Armor Shop", "wall_brick_dark", "roof_copper", "shop_armor", "door_dark", "window_brick");
  store("shop-potions", "Potion Shop", "wall_plaster_green", "roof_purple", "shop_potions", "door_green", "window_round");
  store("shop-magic", "Magic Shop", "wall_plaster_blue", "roof_teal", "shop_magic", "door_round", "window_stained");
  store("shop-food", "Bakery", "wall_plaster_white", "roof_orange", "shop_food", "door_red", "window_flowers");
  add("inn", "Village Inn", "buildings",
    walls({ w: 7, d: 4, h: 2, wall: "wall_stone", s: { "3,0": "door_double", "0,0": "window_stone_lit", "1,0": "window_stone_lit", "5,0": "window_stone_lit", "6,0": "window_stone_lit", "4,1": "shop_inn", "2,1": "wall_lantern" }, e: { "1,0": "window_stone", "2,0": "window_stone" }, w_: { "1,0": "window_stone", "2,0": "window_stone" } }),
    walls({ z: 2, w: 7, d: 4, h: 2, wall: "wall_plaster", s: { "0,0": "window_plaster", "2,0": "window_plaster", "4,0": "window_plaster", "6,0": "window_plaster" }, e: { "1,0": "window_plaster" }, w_: { "1,0": "window_plaster" } }),
    roof("roof_red", "wall_plaster", 7, 4, 4, 2), column("stonefloor", "wall_stone", 6, 1, 3, { z: 4 }));
  add("smithy", "Blacksmith", "buildings",
    walls({ w: 3, d: 3, h: 2, wall: "wall_cobble", floor: "cobblestone", s: { "1,0": "door_dark", "2,1": "shop_weapons" }, w_: { "1,1": "window_stone" } }),
    column("woodfloor", "wall_log", 5, 2, 2), block("cobblestone", "wall_cobble", 3, 0, 3, 1, 2), roof("roof_slate", "wall_cobble", 6, 3, 2, 1.5),
    put("forge", 3, 1, 1, 1, FIRE), put("anvil", 4, 2));
  add("barn", "Red Barn", "buildings",
    walls({ w: 5, d: 5, h: 3, wall: "wall_barn", floor: "straw", s: { "2,0": "door_barn", "2,2": "window_barn" }, e: { "1,1": "window_barn", "3,1": "window_barn" }, w_: { "1,1": "window_barn", "3,1": "window_barn" } }),
    roof("roof_tin", "wall_barn", 5, 5, 3, 2.5, { dir: 1 }));
  add("greenhouse", "Greenhouse", "buildings",
    walls({ w: 4, d: 4, h: 1.5, wall: "roof_glass", floor: "tilled", s: { "1,0": "door_glass" } }), roof("roof_glass", "roof_glass", 4, 4, 1.5, 1.5, { dir: 1 }));
  add("church", "Chapel", "buildings",
    walls({ w: 4, d: 6, h: 3, wall: "wall_stone", floor: "marble", s: { "0,1": "window_stained", "3,1": "window_stained" }, e: { "1,1": "window_stained", "3,1": "window_stained" }, w_: { "1,1": "window_stained", "3,1": "window_stained" } }),
    roof("roof_slate", "wall_stone", 4, 6, 3, 2.5, { dir: 1 }),
    walls({ x: 1, y: 6, w: 2, d: 2, h: 5, wall: "wall_stone", floor: "marble", s: { "0,0": "door_double", "0,3": "window_arrow", "1,3": "window_arrow" }, e: { "0,3": "window_arrow" }, w_: { "0,3": "window_arrow" } }),
    roof("roof_slate", "wall_stone", 2, 2, 5, 3, { x: 1, y: 6, dir: 1 }));
  add("gazebo", "Garden Gazebo", "buildings",
    block("wood_pale", "wall_boards_white", 0, 0, 4, 4, 0.5), ...[[0, 0], [3, 0], [0, 3], [3, 3]].map(([x, y]) => column("marble", "wall_marble", x, y, 2, LOW)), roof("roof_teal", "wall_boards_white", 4, 4, 2.5, 1.5));
  add("well-house", "Covered Well", "buildings",
    block("water", "wall_cobble", 0, 1, 2, 1, 0.5, { walk: "block" }), column("woodfloor", "wall_log", 0, 0, 2), column("woodfloor", "wall_log", 1, 0, 2), roof("roof_wood", "wall_wood", 2, 2, 2, 1));
  add("windmill-house", "Windmill", "buildings",
    walls({ w: 3, d: 3, h: 4, wall: "wall_plaster_white", s: { "1,0": "door", "0,2": "window_round" }, e: { "1,2": "window_round" }, w_: { "1,2": "window_round" } }),
    roof("roof_red", "wall_plaster_white", 3, 3, 4, 2, { dir: 1 }), put("windmill", 0, 3, 3, 3, { z: 2.5, walk: "through" }));
  add("lighthouse-tower", "Lighthouse", "buildings",
    column("stonefloor", "wall_boards_white", 0, 0, 2, { w: 3, d: 3 }), column("stonefloor", "wall_brick", 0, 0, 2, { w: 3, d: 3, z: 2 }), column("stonefloor", "wall_boards_white", 0, 0, 2, { w: 3, d: 3, z: 4 }),
    column("metalfloor", "window_lit", 0, 0, 1, { w: 3, d: 3, z: 6, ...lamp("#fff0a0", 420) }), roof("roof_red", "roof_red", 3, 3, 7, 1), block("stonefloor", "wall_boards_white", 1, 3, 1, 1, 1, { paint: { "s:0,0": "door_red" } }));
  // Castles, temples and adventures
  add("watchtower", "Wooden Watchtower", "buildings",
    ...[[0, 0], [2, 0], [0, 2], [2, 2]].map(([x, y]) => column("woodfloor", "wall_log", x, y, 3)), block("woodfloor", "wall_log", 0, 0, 3, 3, 0.5, { z: 3 }),
    ...pen("fence_log", 3, 3, 1, { z: 3.5 }), roof("roof_thatch", "wall_log", 3, 3, 5, 1.5), { kind: "ladder", front: "ladder", x: 1, y: 3, h: 3.5, dir: 3 });
  add("tower-round", "Round Stone Tower", "buildings",
    column("flagstone", "wall_cobble", 0, 0, 5, { w: 3, d: 3 }), roof("roof_blue", "roof_blue", 3, 3, 5, 3), block("cobblestone", "wall_cobble", 1, 3, 1, 1, 1, { paint: { "s:0,0": "door_round" } }));
  add("tower-wizard", "Wizard's Tower", "buildings",
    walls({ w: 3, d: 3, h: 3, wall: "wall_stone_mossy", s: { "1,0": "door_round", "0,2": "window_round" }, e: { "1,1": "window_round" }, w_: { "1,1": "window_round" } }),
    walls({ z: 3, w: 3, d: 3, h: 2, wall: "wall_plaster_blue", s: { "1,0": "window_stained" }, e: { "1,0": "window_stained" }, w_: { "1,0": "window_stained" } }),
    roof("roof_purple", "wall_plaster_blue", 3, 3, 5, 3.5));
  add("castle-keep", "Castle Keep", "buildings",
    walls({ x: 1, w: 6, d: 4, h: 4, wall: "wall_castle", floor: "castle_floor", s: { "2,0": "door_portcullis", "3,0": "door_portcullis", "1,2": "window_arrow", "4,2": "window_arrow", "2,2": "banner_wall", "3,2": "banner_blue" } }),
    ...[0, 6].flatMap((x) => [walls({ x, y: 3, w: 2, d: 2, h: 5, wall: "wall_castle", floor: "castle_floor", s: { "0,3": "window_arrow", "1,3": "window_arrow" } }), roof("roof_blue", "wall_castle", 2, 2, 5, 2.5, { x, y: 3 })]));
  add("fort", "Log Fort Gate", "buildings",
    walls({ w: 3, d: 1, h: 2, wall: "wall_palisade", s: { "0,1": "banner_wall" } }), walls({ x: 5, w: 3, d: 1, h: 2, wall: "wall_palisade", s: { "2,1": "banner_wall" } }), block("woodfloor", "wall_log", 3, 0, 2, 1, 0.5, { z: 2.5 }),
    column("woodfloor", "wall_log", 2, 1, 3), column("woodfloor", "wall_log", 5, 1, 3));
  add("temple-greek", "Marble Temple", "buildings",
    block("marble", "wall_marble", 0, 0, 7, 6, 0.5), stairs("marble", "wall_marble", 2, 6, 3, 1, 0.5),
    walls({ x: 1, y: 0, z: 0.5, w: 5, d: 4, h: 3, wall: "wall_marble", floor: "marble", s: { "2,0": "door_gold" } }),
    ...[0, 2, 4, 6].map((x) => column("marble", "wall_marble", x, 5, 3, LOW)), roof("roof_gold", "wall_marble", 7, 6, 3.5, 2, { dir: 1 }));
  add("temple-jungle", "Jungle Pyramid", "buildings",
    block("cobble_moss", "wall_stone_mossy", 0, 0, 9, 8, 1.5), block("cobble_moss", "wall_stone_mossy", 1, 1, 7, 5, 1.5, { z: 1.5 }), block("temple_floor", "wall_temple", 3, 1, 3, 2, 2, { z: 3, paint: { "s:1,0": "door_stone" } }),
    stairs("temple_floor", "wall_temple", 4, 5, 1, 3, 3), block("temple_floor", "wall_temple", 3, 1, 3, 2, 0.5, { z: 5 }));
  add("pyramid", "Desert Pyramid", "buildings",
    ...[0, 1, 2, 3].map((i) => block("sandstonefloor", "wall_sandstone", i, i, 9 - i * 2, 9 - i * 2, 1, { z: i, ...(i ? {} : { paint: { "s:4,0": "door_stone" } }) })), block("gold_floor", "wall_gold", 4, 4, 1, 1, 1, { z: 4 }));
  add("shrine", "Hillside Shrine", "buildings",
    block("cobble_moss", "wall_cobble", 0, 0, 5, 4, 1), stairs("cobblestone", "wall_cobble", 2, 4, 1, 1, 1),
    walls({ x: 1, z: 1, w: 3, d: 2, h: 2, wall: "wall_paper", floor: "tatami", s: { "1,0": "door_shoji" } }), roof("roof_teal", "wall_paper", 5, 3, 3, 1.5),
    put("lantern_stone", 0, 3, 1, 1, { z: 1, ...WARM }), put("lantern_stone", 4, 3, 1, 1, { z: 1, ...WARM }));
  add("crypt", "Crypt", "buildings",
    walls({ w: 3, d: 3, h: 2, wall: "wall_dungeon", floor: "dungeonfloor", s: { "1,0": "door_stone" } }), roof("roof_black", "wall_dungeon", 3, 3, 2, 1, { dir: 1 }),
    column("dungeonfloor", "wall_dungeon", 0, 3, 2), column("dungeonfloor", "wall_dungeon", 2, 3, 2));
  add("cave-entrance", "Cave Entrance", "buildings",
    block("grass", "cavewall", 0, 0, 5, 3, 2.5, { paint: { "s:2,0": "cave_mouth" } }), block("grass", "cavewall", 1, 0, 3, 2, 1, { z: 2.5 }));
  add("mine-entrance", "Mine Entrance", "buildings",
    block("rocky", "cliff_gray", 0, 0, 5, 3, 3, { paint: { "s:2,0": "cave_mouth" } }), put("mine_frame", 1, 3, 3, 2, { walk: "through" }), put("minecart_gold", 4, 4));
  // Bridges and outdoors
  add("bridge-wood", "Wooden Bridge", "buildings",
    stairs("woodfloor", "wall_log", 0, 0, 1, 2, 1, { dir: 2 }), block("woodfloor", "wall_log", 1, 0, 4, 2, 0.5, { z: 0.5 }), stairs("woodfloor", "wall_log", 5, 0, 1, 2, 1, { dir: 1 }),
    { kind: "fence", front: "fence", x: 1, w: 4, z: 1, dir: 3 }, { kind: "fence", front: "fence", x: 1, y: 1, w: 4, z: 1, dir: 0 });
  add("bridge-rope", "Rope Bridge", "buildings",
    stairs("woodfloor", "wall_log", 0, 0, 1, 1, 1, { dir: 2 }), block("bridge_rope", "wall_log", 1, 0, 6, 1, 0.5, { z: 0.5 }), stairs("woodfloor", "wall_log", 7, 0, 1, 1, 1, { dir: 1 }),
    { kind: "fence", front: "fence_rope", x: 1, w: 6, z: 1, dir: 3 }, { kind: "fence", front: "fence_rope", x: 1, w: 6, z: 1, dir: 0 });
  add("terraces", "Rice Terraces", "buildings",
    block("rice_paddy", "cliff", 0, 4, 7, 2, 0.5), block("rice_paddy", "cliff", 0, 2, 7, 2, 1), block("rice_paddy", "cliff", 0, 0, 7, 2, 1.5));
  add("waterfall", "Waterfall Cliff", "buildings",
    block("grass", "cliff_gray", 0, 0, 2, 3, 3), block("grass", "cliff_gray", 4, 0, 2, 3, 3), block("water", "water", 2, 0, 2, 3, 2.5, { walk: "block" }), block("water", "wall_cobble", 1, 3, 4, 2, 0.5, { walk: "block" }));
  add("island", "Floating Island", "buildings",
    block("grass", "cliff", 0, 0, 5, 4, 1, { z: 3 }), block("cavefloor", "cavewall", 1, 1, 3, 2, 1, { z: 2 }), column("cavefloor", "cavewall", 2, 1, 1, { z: 1 }), put("tree", 3, 1, 2, 2, { z: 4 }), put("floating_crystal", 1, 2, 1, 1.5, { z: 4, ...lamp("#8fe4ff", 170) }));
  // Modern
  add("house-modern", "Modern House", "buildings",
    walls({ w: 6, d: 4, h: 2, wall: "wall_brick_white", floor: "wood_pale", s: { "1,0": "door_glass", "3,0": "window_white", "4,0": "window_white" }, e: { "1,0": "window_white" }, w_: { "1,0": "window_white" } }),
    walls({ x: 2, z: 2, w: 4, d: 3, h: 1.5, wall: "wall_panel", floor: "sidewalk", s: { "1,0": "window_white", "2,0": "window_white" } }));
  add("store-modern", "Corner Store", "buildings",
    walls({ w: 6, d: 4, h: 2.5, wall: "wall_brick_yellow", floor: "sidewalk", s: { "2,0": "door_glass", "0,0": "window_brick_lit", "1,0": "window_brick_lit", "4,0": "window_brick_lit", "5,0": "window_brick_lit", "3,1": "shop_food" } }),
    { kind: "roof", x: 0, y: 4, z: 1.5, w: 6, d: 1, h: 0.5, dir: 0, top: "roof_red", side: "roof_red", front: "roof_red" }, put("vending_machine", 5, 4, 1, 1.5, { glow: true }));
  add("lab", "Science Lab", "buildings",
    walls({ w: 6, d: 4, h: 2.5, wall: "wall_metal", floor: "metalfloor", s: { "2,0": "door_iron", "4,1": "window_bars", "5,1": "window_bars", "0,1": "wall_pipes" }, e: { "1,1": "wall_pipes" } }),
    put("satellite_dish", 1, 1, 2, 2, { z: 2.5 }), column("metalfloor", "wall_machine", 4, 1, 1.5, { z: 2.5 }));

  // ---- scenes: a room or a corner of the world, furnished ----
  add("scene-bedroom", "Bedroom", "scenes", ...room("wood_pale", "wallpaper_flower", 5, 3, { "2,1": "window_white", "4,1": "painting" }),
    put("bed_blue", 0, 1, 1, 1, LOW), put("nightstand", 1, 1, 1, 1, { ...LOW, ...WARM }), put("wardrobe", 3, 1, 1, 2, LOW), put("dresser", 4, 1, 1, 1, LOW), put("teddy", 0, 3, 1, 1, LOW));
  add("scene-kitchen", "Kitchen", "scenes", ...room("tiles_kitchen", "wall_bath", 6, 3, { "2,1": "window_white", "4,1": "wall_shelf" }),
    put("cupboard", 0, 1, 1, 1.5, LOW), put("kitchen_sink", 1, 1, 1, 1, LOW), put("counter", 2, 1, 1, 1, LOW), put("stove", 3, 1, 1, 1, LOW), put("fridge", 5, 1, 1, 1.5, LOW), put("table_round", 2, 3, 1, 1, LOW), put("stool", 3, 3, 1, 1, { ...LOW, walk: "through" }));
  add("scene-living", "Living Room", "scenes", ...room("parquet", "wallpaper_green", 6, 3, { "1,1": "painting", "4,1": "window_white" }),
    put("bookcase_tall", 0, 1, 1, 1.5, LOW), put("fireplace", 2, 1, 1, 1, { ...LOW, ...FIRE }), put("clock", 4, 1, 1, 1.5, LOW), put("sofa_red", 2, 3, 1, 1, LOW), put("armchair", 4, 3, 1, 1, LOW), put("potted_palm", 5, 1, 1, 1.5, LOW));
  add("scene-tavern", "Tavern", "scenes", ...room("wood_grey", "wall_wood", 7, 4, { "1,1": "trophy", "3,1": "wall_shield", "5,1": "window" }),
    put("keg_tap", 0, 1, 1, 1, LOW), put("wine_rack", 1, 1, 1, 1, LOW), put("counter", 0, 2, 1, 1, LOW), put("counter", 1, 2, 1, 1, LOW), put("fireplace", 5, 1, 1, 1, { ...LOW, ...FIRE }), put("table_round", 3, 3, 1, 1, LOW), put("stool", 4, 3, 1, 1, LOW), put("table_feast", 5, 4, 1, 1, LOW), put("barrel", 6, 1, 1, 1, LOW));
  add("scene-library", "Library", "scenes", ...room("carpet_green", "wall_panel", 6, 3, { "2,1": "wall_map", "3,1": "portrait" }),
    ...[0, 1, 4, 5].map((x) => put("bookcase_tall", x, 1, 1, 2, LOW)), put("globe", 2, 1, 1, 1, LOW), put("scroll_shelf", 3, 1, 1, 1, LOW), put("desk", 2, 3, 1, 1, LOW), put("candles", 3, 3, 1, 1, { ...LOW, ...WARM }), put("book_stack", 5, 3, 1, 1, LOW));
  add("scene-bathroom", "Bathroom", "scenes", ...room("tiles_bath", "wall_bath", 4, 2, { "0,1": "wall_mirror", "2,1": "window_round" }),
    put("wash_basin", 0, 1, 1, 1, LOW), put("bathtub", 2, 2, 1, 1, LOW), put("toilet", 3, 1, 1, 1, LOW));
  add("scene-nursery", "Playroom", "scenes", ...room("carpet_blue", "wallpaper_flower", 4, 3, { "1,1": "window_round", "3,1": "painting" }),
    put("crib", 0, 1, 1, 1, LOW), put("toy_horse", 1, 3, 1, 1, LOW), put("teddy", 3, 1, 1, 1, LOW), put("drum", 3, 3, 1, 1, LOW));
  add("scene-throne", "Throne Room", "scenes", ...room("castle_floor", "wall_castle", 7, 5, { "1,1": "banner_wall", "3,1": "window_stained", "5,1": "banner_wall" }),
    block("carpet", "wall_marble", 2, 1, 3, 2, 0.5, LOW), put("throne", 3, 1, 1, 1.5, { z: 1 }), put("pillar_marble", 1, 3, 1, 2, LOW), put("pillar_marble", 5, 3, 1, 2, LOW), put("armor_stand", 0, 1, 1, 1.5, LOW), put("armor_stand", 6, 1, 1, 1.5, LOW), put("brazier", 1, 5, 1, 1, { ...LOW, ...FIRE }), put("brazier", 5, 5, 1, 1, { ...LOW, ...FIRE }));
  add("scene-smithy", "Forge Room", "scenes", ...room("cobblestone", "wall_cobble", 5, 3, { "1,1": "wall_shield", "3,1": "window_stone" }),
    put("forge", 0, 1, 1, 1, { ...LOW, ...FIRE }), put("anvil", 1, 2, 1, 1, LOW), put("weapon_rack", 2, 1, 1, 1, LOW), put("grindstone", 3, 2, 1, 1, LOW), put("barrel_open", 4, 1, 1, 1, LOW));
  add("scene-alchemy", "Alchemist's Lab", "scenes", ...room("slate_floor", "wall_stone_mossy", 5, 3, { "2,1": "window_round" }),
    put("potion_shelf", 0, 1, 1, 1, LOW), put("alchemy_table", 1, 1, 1, 1, LOW), put("cauldron", 3, 2, 1, 1, { ...LOW, ...lamp("#8cff9a", 150) }), put("scroll_shelf", 4, 1, 1, 1, LOW), put("lectern", 1, 3, 1, 1, LOW));
  add("scene-treasure", "Treasure Room", "scenes", ...room("dungeonfloor", "wall_dungeon", 5, 3, { "0,1": "torch_dungeon", "4,1": "torch_dungeon", "2,1": "banner_wall" }),
    put("treasure", 1, 1, 2, 2, LOW), put("chest_gold", 0, 2, 1, 1, LOW), put("chest_red", 3, 1, 1, 1, LOW), put("gold_pile", 4, 2, 1, 1, LOW), put("vase", 4, 1, 1, 1, LOW));
  add("scene-prison", "Prison Cells", "scenes", ...room("dungeonfloor", "wall_dungeon", 6, 3, { "1,1": "window_bars", "4,1": "window_bars", "2,1": "wall_chains" }),
    ...[0, 3].map((x) => put("bed_straw", x, 1, 1, 1, LOW)), put("chain_ball", 1, 2, 1, 1, LOW), put("skeleton", 4, 1, 1, 1, LOW), sideways("fence_iron", 2, 1, 2, 2, { ...LOW, h: 1.5 }), south("fence_iron", 0, 2, 2, { ...LOW, h: 1.5 }), south("fence_iron", 3, 2, 2, { ...LOW, h: 1.5 }));
  add("scene-tomb", "Tomb", "scenes", ...room("sandstonefloor", "wall_sandstone", 5, 3, { "0,1": "torch", "4,1": "torch" }),
    put("sarcophagus", 2, 1, 1, 1.5, LOW), put("vase", 1, 1, 1, 1, LOW), put("vase_broken", 3, 2, 1, 1, LOW), put("obelisk", 0, 2, 1, 2, LOW), put("obelisk", 4, 2, 1, 2, LOW));
  add("scene-ritual", "Ritual Chamber", "scenes", ...room("runefloor", "wall_obsidian", 5, 4, { "1,1": "torch_blue", "3,1": "torch_blue" }),
    put("altar_dark", 2, 1, 1, 1, { ...LOW, ...lamp("#ff6a7a", 170) }), put("brazier_blue", 0, 3, 1, 1, { ...LOW, ...lamp("#7ab8ff", 180) }), put("brazier_blue", 4, 3, 1, 1, { ...LOW, ...lamp("#7ab8ff", 180) }), put("candelabra", 0, 1, 1, 1, { ...LOW, ...WARM }), put("skull_candle", 4, 1, 1, 1, { ...LOW, ...WARM }));
  add("scene-office", "Office", "scenes", ...room("carpet_teal", "wall_panel", 5, 3, { "1,1": "window_white", "3,1": "wall_clock" }),
    put("computer_desk", 0, 1, 1, 1, LOW), put("computer_desk", 2, 1, 1, 1, LOW), put("scroll_shelf", 4, 1, 1, 1, LOW), put("potted_palm", 4, 3, 1, 1.5, LOW), put("trash_can", 1, 1, 1, 1, LOW));
  add("scene-store", "Shop Inside", "scenes", ...room("checkered", "wall_brick_white", 6, 3, { "1,1": "window_white", "4,1": "shop_food" }),
    put("shopping_shelf", 0, 1, 1, 1, LOW), put("shopping_shelf", 1, 1, 1, 1, LOW), put("shopping_shelf", 2, 1, 1, 1, LOW), put("fridge", 3, 1, 1, 1.5, LOW), put("cash_register", 4, 2, 1, 1, LOW), put("crate_apples", 0, 3, 1, 1, LOW), put("crate_oranges", 1, 3, 1, 1, LOW));
  add("scene-camp", "Campsite", "scenes", put("tent", 0, 0, 2, 2), put("tent", 4, 0, 2, 2), put("campfire", 2, 2, 1, 1, FIRE), put("log", 1, 2), put("log", 4, 2), put("firewood", 3, 0), put("barrel", 0, 3));
  add("scene-market", "Market Square", "scenes", block("plaza", "wall_brick", 0, 0, 8, 5, 0.5),
    put("market_stall", 0, 1, 2, 2, LOW), put("stall_bread", 3, 1, 2, 2, LOW), put("stall_fish", 6, 1, 2, 2, LOW), put("crate_apples", 2, 2, 1, 1, LOW), put("barrel", 5, 1, 1, 1, LOW), put("cart_flower", 1, 4, 1, 1, LOW), put("lamp_post", 4, 4, 1, 2, { ...LOW, ...lamp("#ffd38a", 230) }), put("crate_cabbage", 6, 4, 1, 1, LOW));
  add("scene-graveyard", "Graveyard", "scenes", ...pen("fence_iron", 7, 5, 3), put("gravestone", 1, 1), put("gravestone", 3, 1), put("gravestone", 5, 1), put("gravestone", 1, 3), put("statue_angel", 4, 2, 2, 2), put("deadtree", 0, 2, 2, 2), put("skull_candle", 5, 3, 1, 1, WARM));
  add("scene-garden", "Flower Garden", "scenes", ...pen("fence_white", 6, 5, 2), put("bird_bath", 2, 2), put("bush_rose", 0, 1), put("tulips", 1, 1, 1, 1, { walk: "through" }), put("bush_hydrangea", 4, 1), put("sunflowers", 5, 1), put("daisies", 4, 3, 1, 1, { walk: "through" }), put("poppies", 0, 3, 1, 1, { walk: "through" }), put("topiary_ball", 5, 3));
  add("scene-farm", "Farmyard", "scenes", block("tilled", "cliff", 0, 2, 4, 3, 0.5), ...[0, 1, 2, 3].flatMap((x) => [put("corn", x, 2, 1, 1.5, LOW), put("cabbage", x, 4, 1, 1, LOW)]), put("scarecrow", 4, 3), put("cart_hay", 5, 1, 2, 2), put("hay_roll", 5, 3, 2, 2), put("chicken_coop", 0, 0, 2, 2), put("feed_trough", 3, 0));
  add("scene-pumpkins", "Pumpkin Patch", "scenes", ...pen("fence_dark", 5, 4, 2), put("pumpkin", 0, 1), put("pumpkin", 2, 1), put("pumpkin_lantern", 1, 2, 1, 1, WARM), put("scarecrow", 3, 1), put("pumpkin", 4, 2), put("wheat_sheaf", 4, 0));
  add("scene-beach", "Beach Day", "scenes", put("beach_umbrella", 0, 0, 2, 2, { walk: "through" }), put("surfboard", 3, 0, 1, 1.5), put("sandcastle", 2, 2), put("life_ring", 4, 1), put("coconut_palm", 4, 1, 2, 2), put("giant_shell", 0, 3));
  add("scene-harbor", "Harbor Dock", "scenes", block("woodfloor", "wall_log", 0, 0, 6, 3, 0.5), put("dock_post", 0, 2, 1, 1, LOW), put("dock_post", 5, 2, 1, 1, LOW), put("crate_fish", 1, 0, 1, 1, LOW), put("barrel_fish", 2, 0, 1, 1, LOW), put("fish_rack", 4, 0, 1, 1, LOW), put("anchor", 3, 1, 1, 1, LOW), put("sailboat", 2, 4, 2, 2));
  add("scene-grove", "Little Forest", "scenes", put("oak", 0, 0, 2, 2), put("birch", 3, 0, 2, 2), put("pine", 5, 1, 2, 2), put("tree", 1, 2, 2, 2), put("oak", 4, 3, 2, 2), put("bush", 3, 2), put("mushrooms_red", 0, 3), put("fern", 6, 3, 1, 1, { walk: "through" }));
  add("scene-fairy", "Fairy Glade", "scenes", put("giant_mushroom_blue", 0, 0, 2, 2, lamp("#7ad0ff", 180)), put("tree_lantern", 4, 0, 2, 2, WARM), put("mushroom_house", 2, 1, 2, 2), put("mushrooms_glow", 0, 3, 1, 1, lamp("#7af0ff", 140)), put("moonflowers", 4, 3, 1, 1, { walk: "through", glow: true }), put("wisp", 3, 3, 1, 1, { walk: "through", ...lamp("#8ac8ff", 150) }));
  add("scene-ruins", "Mossy Ruins", "scenes", block("stone_overgrown", "wall_stone_mossy", 0, 0, 7, 5, 0.5), column("cobble_moss", "wall_stone_mossy", 0, 0, 3, LOW), column("cobble_moss", "wall_ruined", 3, 0, 1.5, LOW), column("cobble_moss", "wall_stone_mossy", 6, 0, 2.5, LOW), column("cobble_moss", "wall_ruined", 0, 4, 1, LOW), put("statue_broken", 3, 2, 1, 1, LOW), put("rubble", 5, 3, 1, 1, LOW), put("fern", 1, 3, 1, 1, { ...LOW, walk: "through" }), put("vines", 6, 1, 1, 1, { ...LOW, walk: "through" }));
  add("scene-stones", "Standing Stones", "scenes", ...[[0, 1], [2, 0], [4, 0], [6, 1]].map(([x, y]) => put("standing_stone", x, y, 1, 1.5)), put("rune_stone", 3, 2, 1, 1.5, lamp("#7ff0ff", 180)), put("standing_stone", 1, 3, 1, 1.5), put("standing_stone", 5, 3, 1, 1.5));
  add("scene-winter", "Snowy Holiday", "scenes", put("tree_festive", 2, 0, 2, 2, WARM), put("snowman", 0, 1), put("gifts", 3, 2), put("sled", 5, 2), put("gifts", 1, 2), put("spruce_blue", 5, 0, 2, 2), put("snow_pile", 0, 3));
  add("scene-training", "Training Yard", "scenes", ...pen("fence_log", 6, 4, 2), put("target_dummy", 0, 1), put("target_dummy", 2, 1), put("archery_target", 4, 0), put("weapon_rack", 5, 0), put("barrel", 5, 2));
  add("scene-park", "Town Park", "scenes", put("fountain", 2, 0, 2, 2), put("park_bench", 0, 2, 1, 1, { walk: "through" }), put("park_bench", 5, 2, 1, 1, { walk: "through" }), put("planter", 0, 0), put("planter", 5, 0), put("lamp_post", 1, 3, 1, 2, lamp("#ffd38a", 230)), put("tree_blossom", 6, 1, 2, 2));
  add("scene-street", "City Street Corner", "scenes", block("road", "wall_cobble", 0, 2, 7, 2, 0.5), block("sidewalk", "wall_cobble", 0, 0, 7, 2, 0.5), put("street_light", 0, 1, 1, 2, { ...LOW, ...lamp("#fff0b0", 240) }), put("bus_stop", 2, 1, 1, 1.5, LOW), put("postbox", 4, 1, 1, 1, LOW), put("fire_hydrant", 6, 1, 1, 1, LOW), put("car_red", 3, 3, 2, 2, LOW), put("traffic_light", 5, 1, 1, 2, { ...LOW, glow: true }));

  // ---- lamps ----
  add("lamp-post", "Street Lamp", "lights", { kind: "prop", front: "lamp_post", h: 2, stretch: true, ...lamp("#ffd38a", 230) });
  add("campfire", "Campfire", "lights", { kind: "prop", front: "campfire", ...lamp("#ff9a4a", 240) });
  add("candles", "Candles", "lights", { kind: "prop", front: "candles", ...lamp("#ffc87a", 140) });
  add("crystal-glow", "Glowing Crystals", "lights", { kind: "prop", front: "crystals", ...lamp("#8fc4ff", 170) });
  for (const [id, name, front, color, radius, w, h] of [
    ["lantern-post", "Lantern on a Post", "lantern_post", "#ffd070", 200, 1, 1.5], ["lantern-stone", "Stone Lantern", "lantern_stone", "#ffd070", 170],
    ["street-light", "City Street Light", "street_light", "#fff0b0", 260, 1, 2], ["lantern-string", "String of Lanterns", "lantern_string", "#ffb060", 190],
    ["floor-lamp", "Floor Lamp", "floor_lamp", "#ffd980", 200, 1, 1.5], ["nightstand", "Nightstand Lamp", "nightstand", "#ffd980", 160],
    ["candelabra", "Candelabra", "candelabra", "#ffc87a", 180], ["skull-candle", "Skull Candle", "skull_candle", "#ffb04a", 130],
    ["brazier", "Brazier", "brazier", "#ff9a4a", 240], ["brazier-blue", "Blue Brazier", "brazier_blue", "#6ab0ff", 240], ["fireplace", "Fireplace", "fireplace", "#ff9a4a", 220],
    ["crystals-red", "Red Crystals", "crystals_red", "#ff8a70", 170], ["crystals-green", "Green Crystals", "crystals_green", "#90ffb8", 170],
    ["crystals-yellow", "Yellow Crystals", "crystals_yellow", "#ffe88a", 170], ["crystals-ice", "Ice Crystals", "crystals_ice", "#c8f0ff", 170], ["crystals-pink", "Pink Crystals", "crystals_pink", "#ffb0e0", 170],
    ["mushrooms-glow", "Glowing Mushrooms", "mushrooms_glow", "#7af0ff", 150], ["giant-mushroom-glow", "Giant Glowing Mushroom", "giant_mushroom_blue", "#7ad0ff", 220, 2, 2],
    ["pumpkin-lantern", "Pumpkin Lantern", "pumpkin_lantern", "#ffb040", 160], ["tree-lantern", "Lantern Tree", "tree_lantern", "#ffc868", 240, 2, 2],
    ["crystal-floating", "Floating Crystal", "floating_crystal", "#a0ecff", 190, 1, 1.5], ["rune-stone", "Rune Stone", "rune_stone", "#5fe0f0", 170, 1, 1.5],
    ["wisp", "Will-o'-the-Wisp", "wisp", "#8ac8ff", 160], ["fallen-star", "Fallen Star", "star_lamp", "#fff0a0", 200],
  ] as [string, string, string, string, number, number?, number?][]) add(id, name, "lights", put(front, 0, 0, w, h, { ...lamp(color, radius), ...(front === "wisp" || front === "lantern_string" ? { walk: "through" as const } : {}) }));
  add("lantern-pair", "Pair of Lantern Posts", "lights", put("lantern_post", 0, 0, 1, 1.5, lamp("#ffd070", 190)), put("lantern_post", 3, 0, 1, 1.5, lamp("#ffd070", 190)));
  add("light-warm", "Warm Light", "lights", { kind: "light", z: 1, h: 0.5, light: { color: "#ffcc88", radius: 200 } });
  add("light-cool", "Cool Light", "lights", { kind: "light", z: 1, h: 0.5, light: { color: "#8ab8ff", radius: 200 } });
  add("light-red", "Red Light", "lights", { kind: "light", z: 1, h: 0.5, light: { color: "#ff7a6a", radius: 200 } });
  add("light-green", "Green Light", "lights", { kind: "light", z: 1, h: 0.5, light: { color: "#86ff9a", radius: 200 } });
  add("light-purple", "Purple Light", "lights", { kind: "light", z: 1, h: 0.5, light: { color: "#c08aff", radius: 200 } });
  add("light-night", "Night Light", "lights", { kind: "light", z: 1, h: 0.5, when: "night", light: { color: "#ffd9a0", radius: 220 } });
  return out;
}

/** How a built-in picture stands up, as its painter said (js/art-tiles*.js). */
export interface PropLook { theme?: string; size?: number[] | null; flat?: boolean; glow?: boolean }
export type PropTheme = "trees" | "plants" | "rocks" | "home" | "town" | "farm" | "dungeon" | "magic" | "sea" | "modern";
export const PROP_THEMES: { id: PropTheme; name: string }[] = [
  { id: "trees", name: "Trees" },
  { id: "plants", name: "Plants" },
  { id: "rocks", name: "Rocks" },
  { id: "home", name: "Home" },
  { id: "town", name: "Town" },
  { id: "farm", name: "Farm" },
  { id: "dungeon", name: "Dungeon" },
  { id: "magic", name: "Magic" },
  { id: "sea", name: "Seaside" },
  { id: "modern", name: "Modern" },
];

/** Imported pictures go by their file name: trees and tall things stand two
 *  tiles high, everything else is one. */
const TALL = /tree|pine|palm|birch|willow|forest|bamboo|lamp_post|statue|pillar|fountain|well|tent|market_stall|clock|portal/;
const WIDE = /tree|pine|palm|birch|willow|forest|fountain|well|tent|market_stall/;

/** An upright picture made from any tile. */
export function propFromTile(id: number, key: string, name: string, look?: PropLook | null): MapPiece {
  const k = String(key || "").toLowerCase();
  const p: MapPiece = { id: 1, kind: "prop", name, x: 0, y: 0, z: 0, w: 1, d: 1, h: 1, front: id };
  const [w, h] = look && look.theme ? look.size || [1, 1] : TALL.test(k) ? [WIDE.test(k) ? 2 : 1, 2] : [1, 1];
  if (w > 1 || h > 1) { p.w = w; p.h = h; p.stretch = true; }
  if (/\.pass/.test(k) || (look && look.theme ? /^(mushroom|cobweb)$/.test(k) : /mushroom|cobweb|flower(?!pot)/.test(k))) p.walk = "through";
  if (look && look.glow) p.glow = true;
  return p;
}
/** Tiles that make sense standing up: furniture, plants, things. */
export function standsUp(meta: { category?: string; terrain?: boolean; key?: string; external?: unknown; prop?: PropLook } | null | undefined): boolean {
  if (!meta || meta.terrain) return false;
  if (meta.external) return true;
  if (meta.prop && meta.prop.flat) return false;
  if (/rug|trapdoor|hole|ladder|starfish/.test(meta.key || "")) return false;
  return meta.category === "nature" || meta.category === "object";
}
