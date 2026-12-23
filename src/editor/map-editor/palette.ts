/* RPGAtlas — src/editor/map-editor/palette.ts
   The Standard editor's tile palette: which tiles are listed (all, one kind, or
   what the search finds), how many fit across, and which one is under the mouse.
   Copyright (C) 2026 RPGAtlas contributors — GPL-3.0-or-later (see LICENSE). */
/* eslint-disable @typescript-eslint/no-explicit-any */

import { Assets, TILE, editorState as S, t } from "../editor-state";
import { h } from "../dom";
import { isAutotileId } from "../../shared/autotile-registry";
import { CATEGORY_LABEL_KEY, CATEGORY_ORDER, filterTileIds, type TileCategory } from "../../shared/tile-categories";

const MAX_ROWS = 600; // browsers stop drawing canvases taller than about 32,000 pixels
let kind: TileCategory | "all" | "mine" = "all";
let query = "";
let ids: number[] = [];
let cols = 1;

function listTiles(): number[] {
  const all: number[] = [];
  for (let id = 0; id < Assets.tiles.length; id++) if (Assets.tiles[id]) all.push(id);
  if (kind === "all" && !query.trim()) return all;
  const found = filterTileIds(all.slice(1), (id) => Assets.tiles[id], kind === "mine" ? "all" : kind, query);
  return kind === "mine" ? found.filter((id) => Assets.tiles[id].external) : found;
}

export function renderPalette(): void {
  if (!S.palCanvas) return;
  ids = listTiles();
  const room = S.palCanvas.parentElement ? Math.floor(S.palCanvas.parentElement.clientWidth / TILE) : 0;
  cols = Math.max(room || Assets.PALETTE_COLS, Math.ceil(ids.length / MAX_ROWS), 1);
  S.palCanvas.width = cols * TILE;
  S.palCanvas.height = Math.max(1, Math.ceil(ids.length / cols)) * TILE;
  const g = S.palCanvas.getContext("2d");
  g.fillStyle = "#222";
  g.fillRect(0, 0, S.palCanvas.width, S.palCanvas.height);
  ids.forEach((id, i) => Assets.drawTile(g, id, (i % cols) * TILE, Math.floor(i / cols) * TILE));
  if (!ids.length) {
    g.fillStyle = "#8a8da4";
    g.font = "13px 'Segoe UI', sans-serif";
    g.textBaseline = "middle";
    g.fillText(t("No tiles match your search."), 8, TILE / 2);
  }
  // An autotile is chosen in the strip below, not in this grid.
  const at = isAutotileId(S.selectedTile) ? -1 : ids.indexOf(S.selectedTile);
  if (at < 0) return;
  g.strokeStyle = "#ffd86a";
  g.lineWidth = 3;
  g.strokeRect((at % cols) * TILE + 2, Math.floor(at / cols) * TILE + 2, TILE - 4, TILE - 4);
}

/** The tile under the mouse, or -1. */
export function paletteTileAt(e: MouseEvent): number {
  const r = S.palCanvas.getBoundingClientRect();
  const x = Math.floor((e.clientX - r.left) / TILE), y = Math.floor((e.clientY - r.top) / TILE);
  const id = x >= 0 && x < cols ? ids[y * cols + x] : undefined;
  return id === undefined ? -1 : id;
}

/** Put the search box and the kind list above the palette. */
export function initPaletteFilter(): void {
  const wrap = S.palCanvas.parentElement as HTMLElement;
  const kinds = h("select", { id: "palette-kind", "aria-label": t("Kind"), onchange(e: any) { kind = e.target.value; again(); } });
  const label = (value: string, key: string) => kinds.appendChild(h("option", { value }, t(key)));
  label("all", CATEGORY_LABEL_KEY.all);
  label("mine", "My Tiles");
  for (const c of CATEGORY_ORDER) label(c, CATEGORY_LABEL_KEY[c]);
  const search = h("input", { id: "palette-search", type: "search", placeholder: t("Search tiles…"), spellcheck: "false",
    oninput(e: any) { query = e.target.value; again(); } });
  wrap.before(h("div", { id: "palette-filter" }, search, kinds));
  function again() { wrap.scrollTop = 0; renderPalette(); }
  if (typeof ResizeObserver === "undefined") return;
  let across = 0;
  new ResizeObserver(() => {
    const now = Math.floor(wrap.clientWidth / TILE);
    if (now && now !== across) { across = now; renderPalette(); }
  }).observe(wrap);
}
