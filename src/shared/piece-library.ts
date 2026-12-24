/* RPGAtlas — src/shared/piece-library.ts
   The Studio's built-in shelf of 3D pieces: blocks, slopes, roofs, fences,
   lamps and whole buildings, made from the built-in tile art.

   Entries are plain MapPiece lists (positions relative to the set's corner), so
   placing "Small House" gives the author ordinary pieces to pull apart, not a
   sealed object. Tiles are named by key and looked up at call time: an entry
   whose tiles are missing is simply left out.
   Copyright (C) 2026 RPGAtlas contributors — GPL-3.0-or-later (see LICENSE). */

import type { MapPiece } from "./schema";

export type ShelfGroup = "blocks" | "slopes" | "roofs" | "fences" | "buildings" | "lights";
export const SHELF_GROUPS: { id: ShelfGroup; name: string }[] = [
  { id: "blocks", name: "Blocks" },
  { id: "slopes", name: "Slopes & Stairs" },
  { id: "roofs", name: "Roofs" },
  { id: "fences", name: "Fences & Pillars" },
  { id: "buildings", name: "Buildings" },
  { id: "lights", name: "Lamps" },
];

export interface ShelfItem { id: string; name: string; group: ShelfGroup; pieces: MapPiece[] }

type Draft = Partial<Omit<MapPiece, "top" | "front" | "side" | "paint">> & {
  kind: MapPiece["kind"]; top?: string; front?: string; side?: string; paint?: Record<string, string>;
};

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

  // ---- roofs ----
  for (const [key, name, gable] of [
    ["roof_red", "Red Roof", "wall_wood"], ["roof_blue", "Blue Roof", "wall_plaster"], ["roof_green", "Green Roof", "wall_plaster"],
    ["roof_slate", "Slate Roof", "wall_stone"], ["roof_wood", "Shingle Roof", "wall_log"], ["roof_thatch", "Thatched Roof", "wall_plaster"],
    ["roof_gold", "Golden Roof", "wall_marble"],
  ]) add(key, name, "roofs", { kind: "roof", top: key, side: gable, front: gable, w: 4, d: 3, h: 1.5, dir: 0 });

  // ---- fences & pillars ----
  add("fence", "Wooden Fence", "fences", { kind: "fence", front: "fence", dir: 0 });
  add("fence-white", "White Fence", "fences", { kind: "fence", front: "fence_white", dir: 0 });
  add("fence-iron", "Iron Fence", "fences", { kind: "fence", front: "fence_iron", dir: 0 });
  add("wall-low", "Garden Wall", "fences", { kind: "block", top: "wall_low", front: "wall_low", h: 0.5, walk: "block" });
  add("hedge", "Hedge", "fences", { kind: "fence", front: "hedge", dir: 0 });
  add("pillar-stone", "Stone Column", "fences", { kind: "column", top: "stonefloor", front: "wall_stone", h: 2 });
  add("pillar-marble", "Marble Column", "fences", { kind: "column", top: "marble", front: "wall_marble", h: 3 });
  add("post-wood", "Wooden Post", "fences", { kind: "column", top: "woodfloor", front: "wall_log", h: 1.5 });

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

  // ---- lamps ----
  const lamp = (color: string, radius: number) => ({ light: { color, radius }, glow: true });
  add("lamp-post", "Street Lamp", "lights", { kind: "prop", front: "lamp_post", h: 2, ...lamp("#ffd38a", 230) });
  add("campfire", "Campfire", "lights", { kind: "prop", front: "campfire", ...lamp("#ff9a4a", 240) });
  add("candles", "Candles", "lights", { kind: "prop", front: "candles", ...lamp("#ffc87a", 140) });
  add("crystal-glow", "Glowing Crystals", "lights", { kind: "prop", front: "crystals", ...lamp("#8fc4ff", 170) });
  add("light-warm", "Warm Light", "lights", { kind: "light", z: 1, h: 0.5, light: { color: "#ffcc88", radius: 200 } });
  add("light-cool", "Cool Light", "lights", { kind: "light", z: 1, h: 0.5, light: { color: "#8ab8ff", radius: 200 } });
  add("light-night", "Night Light", "lights", { kind: "light", z: 1, h: 0.5, when: "night", light: { color: "#ffd9a0", radius: 220 } });
  return out;
}

/** Trees and tall things stand two tiles high; everything else is one. */
const TALL = /tree|pine|palm|birch|willow|forest|bamboo|lamp_post|statue|pillar|fountain|well|tent|market_stall|clock|portal/;
const WIDE = /tree|pine|palm|birch|willow|forest|fountain|well|tent|market_stall/;

/** An upright picture made from any tile. */
export function propFromTile(id: number, key: string, name: string): MapPiece {
  const k = String(key || "").toLowerCase();
  const p: MapPiece = { id: 1, kind: "prop", name, x: 0, y: 0, z: 0, w: 1, d: 1, h: 1, front: id };
  if (TALL.test(k)) { p.h = 2; p.stretch = true; if (WIDE.test(k)) p.w = 2; }
  if (/\.pass/.test(k) || /mushroom|cobweb|flower(?!pot)/.test(k)) p.walk = "through";
  return p;
}
/** Tiles that make sense standing up: furniture, plants, things. */
export function standsUp(meta: { category?: string; terrain?: boolean; key?: string; external?: unknown } | null | undefined): boolean {
  if (!meta || meta.terrain) return false;
  if (meta.external) return true;
  if (/rug|trapdoor|hole|ladder|starfish/.test(meta.key || "")) return false;
  return meta.category === "nature" || meta.category === "object";
}
