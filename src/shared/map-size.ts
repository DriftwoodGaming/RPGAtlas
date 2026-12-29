/* RPGAtlas — src/shared/map-size.ts
   How big a fresh, empty map is. GPL-3.0-or-later (see LICENSE). */

const TILE = 48;

/** Width and height in tiles: enough to fill the game's screen, so a new map has
 *  no dark bars at its sides, and never smaller than 20 x 15. */
export function mapSizeFor(system: { screenWidth?: number; screenHeight?: number }): [number, number] {
  const tiles = (px: unknown, least: number) => Math.max(least, Math.ceil((Number(px) || 0) / TILE));
  return [tiles(system.screenWidth, 20), tiles(system.screenHeight, 15)];
}
