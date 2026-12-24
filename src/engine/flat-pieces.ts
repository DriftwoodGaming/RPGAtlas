/* RPGAtlas — src/engine/flat-pieces.ts
   A map's 3D pieces as two flat pictures, for whenever the game draws in plain
   2D (no 3D graphics on this device, or the 3D picture was lost) and for the
   minimap: one under the characters, one over them. Made once per map, by night
   and by day, and only for maps that have pieces.
   Copyright (C) 2026 RPGAtlas contributors — GPL-3.0-or-later (see LICENSE). */
/* eslint-disable @typescript-eslint/no-explicit-any */

import { Assets } from "../shared/deps.js";
import { buildGridOf, hasBuild, isNightHour, isSolidKind, pieceBox, pieceShownAt } from "../shared/blocks.js";
import { drawPieceFlat, flatOrder } from "../shared/build-flat.js";
import type { MapPiece } from "../shared/schema.js";

export interface FlatPieces { lower: HTMLCanvasElement; upper: HTMLCanvasElement }
let made: { build: unknown; night: boolean; art: FlatPieces } | null = null;

export function flatPieces(map: any, hour: number): FlatPieces | null {
  if (!hasBuild(map) || !map.build.pieces.length) return null;
  const night = isNightHour(hour);
  if (made && made.build === map.build && made.night === night) return made.art;
  const TILE = Assets.TILE;
  const canvas = () => {
    const c = document.createElement("canvas");
    c.width = map.width * TILE;
    c.height = map.height * TILE;
    return c;
  };
  const art = { lower: canvas(), upper: canvas() };
  const lg = art.lower.getContext("2d"), ug = art.upper.getContext("2d");
  const grid = buildGridOf(map)!;
  // Walked under (a bridge, a balcony): nothing beneath it was covered.
  const overhead = (p: MapPiece) => {
    if (!isSolidKind(p.kind)) return false;
    const b = pieceBox(p);
    const mid = Math.floor(b.y + b.d / 2) * map.width + Math.floor(b.x + b.w / 2);
    return b.z >= 1 && !grid.cover[mid];
  };
  for (const p of flatOrder(map.build.pieces)) {
    if (!pieceShownAt(p, hour)) continue;
    if (overhead(p)) { drawPieceFlat(ug, p, TILE, Assets.drawTile); continue; }
    const b = pieceBox(p);
    if (p.kind !== "prop" || b.h <= 1) { drawPieceFlat(lg, p, TILE, Assets.drawTile); continue; }
    // Tall things: the foot behind the hero, the rest in front.
    for (const [g, y0, y1] of [[lg, b.y * TILE, map.height * TILE], [ug, 0, b.y * TILE]] as const) {
      if (!g || y1 <= y0) continue;
      g.save();
      g.beginPath();
      g.rect(0, y0, map.width * TILE, y1 - y0);
      g.clip();
      drawPieceFlat(g, p, TILE, Assets.drawTile);
      g.restore();
    }
  }
  made = { build: map.build, night, art };
  return art;
}
/** Forget the pictures (the map's pieces changed while playing). */
export function dropFlatPieces(): void { made = null; }
