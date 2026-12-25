/* RPGAtlas — src/editor/map-editor/ground-picture.ts
   The painted map as the live 3D view needs it: one picture of everything under
   the characters (lower) and one of everything over them (upper).

   Drawing every tile of a 100x100 map takes far longer than a frame, so the two
   pictures are kept, together with a copy of the tiles they were drawn from.
   update() compares and redraws only what changed, plus the ring of neighbours
   around it: grounds blend, walls join up and terrain edges reshape to match
   what is beside them. The result is the same, pixel for pixel, as drawing the
   whole map again (tests-unit/ground-picture.test.ts, tests-e2e/stroke-release.spec.mjs).
   Copyright (C) 2026 RPGAtlas contributors — GPL-3.0-or-later (see LICENSE). */
/* eslint-disable @typescript-eslint/no-explicit-any */

import { drawLayerCell } from "../../shared/autotile-draw";
import {
  composeAdvBuffers, drawCellShadow, lowerEntries, recomposeLowerCell, recomposeUpperCell, upperEntries,
} from "../../shared/layer-composite";
import { CORE_ROLES, layerView } from "../../shared/layer-view";

export interface Cell { x: number; y: number }
/** The cells redrawn on each picture. */
export interface TileChanges { lower: Cell[]; upper: Cell[] }

const BG = "#101018";
const LOWER = 1, UPPER = 2;
/** One list of numbers the pictures are made from. */
interface Source { data: number[]; on: number; spreads: boolean }

/** Every tile list that shows, on either picture. The four role layers are
 *  always here, even hidden: the renderer reads water, stairs and overhead tiles
 *  from them. */
function sourcesOf(m: any): Source[] {
  const out: Source[] = CORE_ROLES.map((role) => (
    { data: m.layers[role] || [], on: role === "over" ? UPPER : LOWER, spreads: true }));
  if (m.layersAdv) {
    for (const e of layerView(m)) {
      if (e.data && e.visible) out.push({ data: e.data, on: e.slot === "above" ? UPPER : LOWER, spreads: true });
    }
  }
  out.push({ data: m.shadows || [], on: LOWER, spreads: false });
  return out;
}
/** Everything else the pictures depend on; a change here redraws all of it. */
function recipeOf(m: any, art: string): string {
  const stack = m.layersAdv
    ? layerView(m).map((e) => [e.id, e.role, e.slot, e.visible, e.opacity, e.blend, e.tint]) : 0;
  return JSON.stringify([m.width, m.height, art, stack]);
}

export function createGroundPicture(TILE: number, drawTile: any) {
  let recipe = "", drawn: number[][] = [], upperFrame = 0;

  const pic = {
    lower: null as HTMLCanvasElement | null,
    upper: null as HTMLCanvasElement | null,
    /** The animation frame moving terrain shows on the lower picture. */
    frame: 0,

    /** Make the pictures match the map. Returns the cells that were redrawn, or
     *  null when both pictures were replaced by new ones, drawn at `frame`.
     *  `art` names the state of the tile art: when it changes, all is redrawn. */
    update(m: any, frame: number, art: string): TileChanges | null {
      const now = recipeOf(m, art), sources = sourcesOf(m);
      const changes = pic.lower && now === recipe && !tinted(m) ? compare(m, sources) : null;
      if (changes) {
        pic.repaintLower(m, changes.lower);
        repaintUpper(m, changes.upper);
      } else drawAll(m, frame);
      recipe = now;
      drawn = sources.map((s) => s.data.slice());
      return changes;
    },

    /** Redraw these cells of the lower picture, at the frame it shows. */
    repaintLower(m: any, cells: Cell[]): void {
      if (!cells.length) return;
      const g = pic.lower!.getContext("2d"), entries = lowerEntries(m);
      for (const c of cells) {
        recomposeLowerCell(g, m, c.x, c.y, pic.frame, drawTile, TILE, BG, entries);
        drawCellShadow(g, m, c.x, c.y, TILE);
      }
    },
  };

  function repaintUpper(m: any, cells: Cell[]): void {
    if (!cells.length) return;
    const g = pic.upper!.getContext("2d"), entries = upperEntries(m);
    for (const c of cells) recomposeUpperCell(g, m, c.x, c.y, upperFrame, drawTile, TILE, entries);
  }

  // A tint is laid over a whole layer at once (drawEntryTiles), which does not
  // give the same picture as laying it over one cell at a time.
  const tinted = (m: any) => !!m.layersAdv && layerView(m).some((e) => e.visible && !!e.tint);

  /** The cells to redraw, or null when that is so many that starting over with
   *  the whole map is quicker. */
  function compare(m: any, sources: Source[]): TileChanges | null {
    const W = m.width, H = m.height, marks = new Uint8Array(W * H);
    if (sources.length !== drawn.length) return null;
    sources.forEach((s, k) => {
      const a = s.data, b = drawn[k];
      for (let i = 0; i < marks.length; i++) {
        if ((a[i] || 0) === (b[i] || 0)) continue;
        if (!s.spreads) { marks[i] |= s.on; continue; }
        const x = i % W, y = (i - x) / W;
        for (let ny = Math.max(0, y - 1); ny <= Math.min(H - 1, y + 1); ny++) {
          for (let nx = Math.max(0, x - 1); nx <= Math.min(W - 1, x + 1); nx++) marks[ny * W + nx] |= s.on;
        }
      }
    });
    const out: TileChanges = { lower: [], upper: [] };
    for (let i = 0; i < marks.length; i++) {
      if (!marks[i]) continue;
      const cell = { x: i % W, y: Math.floor(i / W) };
      if (marks[i] & LOWER) out.lower.push(cell);
      if (marks[i] & UPPER) out.upper.push(cell);
    }
    return out.lower.length + out.upper.length > marks.length / 4 ? null : out;
  }

  function drawAll(m: any, frame: number): void { // same composition as the engine's prerenderMap
    const lower = pic.lower = document.createElement("canvas");
    lower.width = m.width * TILE; lower.height = m.height * TILE;
    const upper = pic.upper = document.createElement("canvas");
    upper.width = lower.width; upper.height = lower.height;
    pic.frame = upperFrame = frame;
    const lg: any = lower.getContext("2d"), ug: any = upper.getContext("2d");
    lg.fillStyle = BG; lg.fillRect(0, 0, lower.width, lower.height);
    const cell = (g: any, arr: number[], x: number, y: number) =>
      drawLayerCell(g, arr, m.width, m.height, x, y, x * TILE, y * TILE, TILE, drawTile, frame);
    if (!m.layersAdv) {
      for (let y = 0; y < m.height; y++) {
        for (let x = 0; x < m.width; x++) {
          cell(lg, m.layers.ground, x, y);
          cell(lg, m.layers.decor, x, y);
          cell(lg, m.layers.decor2, x, y);
          cell(ug, m.layers.over, x, y);
        }
      }
    } else {
      composeAdvBuffers(lg, ug, m, drawTile, TILE, frame);
    }
    if (m.shadows) {
      for (let y = 0; y < m.height; y++) for (let x = 0; x < m.width; x++) drawCellShadow(lg, m, x, y, TILE);
    }
  }
  return pic;
}
