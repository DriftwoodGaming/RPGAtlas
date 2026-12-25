/* RPGAtlas — src/shared/layer-composite.ts
   The one shared "composite a map's generalized layer stack into the two
   engine buffers" routine (Phase 8 Stage B).

   The engine (map-runtime.ts prerenderMap) and the live HD-2D viewport
   (ground-picture.ts drawAll) both fold a map into a lower buffer (drawn
   under characters) and an upper/overhead buffer. Classic maps run their
   verbatim four-array loops (byte-identical, golden-proof). When map.layersAdv
   is present those callers hand off to composeAdvBuffers here, which walks the
   flattened layer-view stack: "below"-slot entries composite into the lower
   buffer, "above"-slot into the upper, each honoring opacity (globalAlpha),
   blend (globalCompositeOperation) and tint. Baking blend into the 2D buffer
   means the HD-2D renderer, which consumes the buffers as textures, gets the
   same composite for free.
   Copyright (C) 2026 RPGAtlas contributors — GPL-3.0-or-later (see LICENSE). */
/* eslint-disable @typescript-eslint/no-explicit-any */

import { drawLayerCell } from "./autotile-draw";
import { layerView, entryArray, BLEND_COMPOSITE, type LayerViewEntry } from "./layer-view";

type DrawTile = (g: any, id: number, dx: number, dy: number) => void;

/** A block of map cells, inclusive on both ends. */
export interface CellRect { x1: number; y1: number; x2: number; y2: number }

/** Draw every cell of one layer array into `g` at TILE size (or, with
 *  `cells`, only that block of the map). When `tint` is a
 *  CSS color it is multiplied over the layer's own pixels (via an offscreen so
 *  the multiply is confined to painted cells, not the whole map rect). The
 *  caller sets globalAlpha / globalCompositeOperation for opacity and blend. */
export function drawEntryTiles(
  g: any, arr: number[], m: any, drawTile: DrawTile, TILE: number, tint?: string, frame = 0,
  cells?: CellRect,
): void {
  const x1 = cells ? Math.max(0, cells.x1) : 0, y1 = cells ? Math.max(0, cells.y1) : 0;
  const x2 = cells ? Math.min(m.width - 1, cells.x2) : m.width - 1;
  const y2 = cells ? Math.min(m.height - 1, cells.y2) : m.height - 1;
  if (x2 < x1 || y2 < y1) return;
  const paint = (dst: any, ox: number, oy: number) => {
    for (let y = y1; y <= y2; y++) {
      for (let x = x1; x <= x2; x++) {
        drawLayerCell(dst, arr, m.width, m.height, x, y, x * TILE - ox, y * TILE - oy, TILE, drawTile, frame);
      }
    }
  };
  if (!tint) { paint(g, 0, 0); return; }
  const left = x1 * TILE, top = y1 * TILE;
  const offscreen = () => {
    const c = document.createElement("canvas");
    c.width = (x2 - x1 + 1) * TILE;
    c.height = (y2 - y1 + 1) * TILE;
    return c;
  };
  const tiles = offscreen(), tinted = offscreen();
  paint(tiles.getContext("2d"), left, top);
  const tg = tinted.getContext("2d") as any;
  tg.imageSmoothingEnabled = false;
  tg.drawImage(tiles, 0, 0);
  tg.globalCompositeOperation = "multiply";
  tg.fillStyle = tint;
  tg.fillRect(0, 0, tinted.width, tinted.height);
  // Clip the tint back to the painted pixels. This has to be one single draw:
  // "destination-in" also wipes everything outside the picture being drawn, so
  // going tile by tile would leave nothing.
  tg.globalCompositeOperation = "destination-in";
  tg.drawImage(tiles, 0, 0);
  g.drawImage(tinted, left, top);
}

/** Lay one entry of the stack over an engine buffer, all of it or one block of
 *  cells, with its opacity, blend and tint. */
function layEntry(
  g: any, e: LayerViewEntry, arr: number[], m: any, drawTile: DrawTile, TILE: number, frame: number,
  cells?: CellRect,
): void {
  const smooth = g.imageSmoothingEnabled;
  g.globalAlpha = e.opacity;
  g.globalCompositeOperation = BLEND_COMPOSITE[e.blend];
  // The buffers are never scaled. Smoothing would only let the size of the tint
  // offscreen nudge the rounding, and one cell would not match the whole layer.
  if (e.tint) g.imageSmoothingEnabled = false;
  drawEntryTiles(g, arr, m, drawTile, TILE, e.tint, frame, cells);
  g.imageSmoothingEnabled = smooth;
  g.globalAlpha = 1;
  g.globalCompositeOperation = "source-over";
}

/** The stack entries that fold into the LOWER buffer, bottom → top: visible and
 *  below the characters, with groups already flattened. For a classic map these
 *  are ground, decor and decor2. */
export function lowerEntries(m: any): LayerViewEntry[] {
  return layerView(m).filter((e) => e.visible && e.slot !== "above" && !!entryArray(m, e));
}

/** The same for the UPPER (overhead) buffer: just "over" on a classic map. */
export function upperEntries(m: any): LayerViewEntry[] {
  return layerView(m).filter((e) => e.visible && e.slot === "above" && !!entryArray(m, e));
}

/** Composite a layersAdv map into the engine's two buffers. `lg`/`ug` are the
 *  lower and upper (overhead) buffer contexts, already background-filled by the
 *  caller. Shadows stay the caller's job (drawn into `lg` after this, matching
 *  the classic "shadows under the overhead layer" position). */
export function composeAdvBuffers(
  lg: any, ug: any, m: any, drawTile: DrawTile, TILE: number, frame = 0,
): void {
  for (const e of layerView(m)) {
    if (!e.visible) continue;
    const arr = entryArray(m, e);
    if (!arr) continue;
    layEntry(e.slot === "above" ? ug : lg, e, arr, m, drawTile, TILE, frame);
  }
}

/**
 * Re-composite a SINGLE map cell's lower-buffer column at animation frame `frame`
 * — the animated-terrain redraw seam (Phase 8 Stage C). Clears the cell rect on
 * the lower buffer, then redraws every below-slot layer that occupies that cell,
 * bottom → top, at `frame` — so an animated water tile refreshes without erasing
 * a bridge/decor tile drawn over it. `bg` is the map background fill (matches the
 * caller's initial buffer clear); null leaves empty pixels see-through, for maps
 * with a parallax picture behind them. `entries` is lowerEntries(m), passed in so
 * a caller repainting many cells flattens the stack once. Only the lower buffer animates (terrains are
 * ground-family); the overhead buffer is never touched.
 */
export function recomposeLowerCell(
  lg: any, m: any, x: number, y: number, frame: number,
  drawTile: DrawTile, TILE: number, bg: string | null,
  entries?: LayerViewEntry[],
): void {
  recomposeCell(lg, m, x, y, frame, drawTile, TILE, bg, entries || lowerEntries(m));
}

/** Re-composite one map cell of the upper (overhead) buffer: what
 *  recomposeLowerCell does, for the layers drawn over the characters. */
export function recomposeUpperCell(
  ug: any, m: any, x: number, y: number, frame: number,
  drawTile: DrawTile, TILE: number, entries?: LayerViewEntry[],
): void {
  recomposeCell(ug, m, x, y, frame, drawTile, TILE, null, entries || upperEntries(m));
}

function recomposeCell(
  g: any, m: any, x: number, y: number, frame: number,
  drawTile: DrawTile, TILE: number, bg: string | null, entries: LayerViewEntry[],
): void {
  g.save();
  // Clip to the one cell so a tint offscreen / blend stays confined and the
  // clear + redraw cannot spill into neighbours.
  g.beginPath();
  g.rect(x * TILE, y * TILE, TILE, TILE);
  g.clip();
  g.globalCompositeOperation = "source-over";
  g.globalAlpha = 1;
  if (bg == null) g.clearRect(x * TILE, y * TILE, TILE, TILE);
  else {
    g.fillStyle = bg;
    g.fillRect(x * TILE, y * TILE, TILE, TILE);
  }
  const cell = { x1: x, y1: y, x2: x, y2: y };
  for (const e of entries) {
    const arr = entryArray(m, e)!;
    if (arr[y * m.width + x]) layEntry(g, e, arr, m, drawTile, TILE, frame, cell);
  }
  g.restore();
}

/** Redraw one cell's quadrant shadows after recomposeLowerCell cleared it (the
 *  same fill the full prerender uses). No-op when the cell has none. */
export function drawCellShadow(lg: any, m: any, x: number, y: number, TILE: number): void {
  const mask = m.shadows ? m.shadows[y * m.width + x] : 0;
  if (!mask) return;
  const H = TILE / 2;
  lg.save();
  lg.globalCompositeOperation = "source-over";
  lg.globalAlpha = 1;
  lg.fillStyle = "rgba(10,10,26,0.35)";
  if (mask & 1) lg.fillRect(x * TILE, y * TILE, H, H);
  if (mask & 2) lg.fillRect(x * TILE + H, y * TILE, H, H);
  if (mask & 4) lg.fillRect(x * TILE, y * TILE + H, H, H);
  if (mask & 8) lg.fillRect(x * TILE + H, y * TILE + H, H, H);
  lg.restore();
}
