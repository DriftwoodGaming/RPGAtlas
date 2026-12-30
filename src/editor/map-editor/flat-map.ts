/* RPGAtlas — src/editor/map-editor/flat-map.ts
   A map painted once, seen from straight above, for windows that only need a
   picture of it: the transfer picker and the battle screen effect preview.
   Copyright (C) 2026 RPGAtlas contributors — GPL-3.0-or-later (see LICENSE). */
/* eslint-disable @typescript-eslint/no-explicit-any */

import { Assets, TILE } from "../editor-state";
import { drawLayerCell } from "../../shared/autotile-draw";
import { hasBuild } from "../../shared/blocks";
import { drawPiecesFlat } from "../../shared/build-flat";
import { layerView } from "../../shared/layer-view";
import { shownPose } from "../../shared/event-page";

/** Paint `m` in map pixels (TILE to a tile), or only the tiles of `part`. */
export function paintFlatMap(g: CanvasRenderingContext2D, m: any, part = { x: 0, y: 0, w: m.width, h: m.height }): void {
  const x2 = Math.min(m.width, part.x + part.w), y2 = Math.min(m.height, part.y + part.h);
  g.imageSmoothingEnabled = false;
  g.fillStyle = "#15151d"; g.fillRect(part.x * TILE, part.y * TILE, part.w * TILE, part.h * TILE);
  for (const layer of layerView(m)) {
    const arr: any = layer.role ? m.layers[layer.role] : layer.data;
    if (!arr || !layer.visible) continue;
    g.globalAlpha = layer.opacity;
    for (let y = Math.max(0, part.y); y < y2; y++) for (let x = Math.max(0, part.x); x < x2; x++) drawLayerCell(g, arr, m.width, m.height, x, y, x * TILE, y * TILE, TILE, Assets.drawTile);
  }
  g.globalAlpha = 1;
  // Houses, trees and other 3D pieces, seen from straight above.
  if (hasBuild(m)) drawPiecesFlat(g, m.build.pieces, TILE, Assets.drawTile);
}
/** The character an event stands on the map as, if it has one. */
export function paintFlatEvent(g: CanvasRenderingContext2D, ev: any): void {
  const page = ev.pages && ev.pages[0], who = page && page.charset ? Assets.charsetIndex(page.charset) : -1;
  if (who >= 0) Assets.drawChar(g, who, page.dir || 0, shownPose(page, Assets.charsets[who]), ev.x * TILE, ev.y * TILE - 6);
}
