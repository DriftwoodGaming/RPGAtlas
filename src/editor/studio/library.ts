/* RPGAtlas — src/editor/studio/library.ts
   The Library along the bottom of Atlas Studio: everything you can put on a map,
   as pictures. Tiles to paint with, Blocks and buildings, Props (any tile
   standing up), and Mine (your saved pieces and tile stamps).

   Tiles and Props can run to thousands of imported pictures, so those two tabs
   draw only the rows in view on one canvas. Blocks are buttons whose pictures
   are drawn when they scroll into view.
   Copyright (C) 2026 RPGAtlas contributors — GPL-3.0-or-later (see LICENSE). */
/* eslint-disable @typescript-eslint/no-explicit-any */

import { Assets, TILE, editorState as S, t } from "../editor-state";
import { h } from "../dom";
import { confirmBox, showPopupMenu } from "../modals";
import { touch } from "../persistence";
import { setMode, setTool } from "../workspace";
import { pushUndo } from "../map-editor/history";
import { setStatus } from "../map-editor/status";
import { importAutotile } from "../map-editor/autotile-ui";
import { autotileSwatch, deleteAutotile, ensureAutotiles } from "../autotile-store";
import { stamps, deleteStamp } from "../advanced/adv-stamps";
import { advState } from "../advanced/adv-state";
import { importFolderAvailable, revealImportAssets } from "../tools/import-folder";
import { CATEGORY_LABEL_KEY, CATEGORY_ORDER, filterTileIds, type TileCategory } from "../../shared/tile-categories";
import { PROP_THEMES, SHELF_GROUPS, propFromTile, shelfItems, standsUp, type PropTheme, type ShelfGroup, type ShelfItem } from "../../shared/piece-library";
import { groupIdOf, isAutotileId, tileIdOf } from "../../shared/autotile-registry";
import type { MapPiece, PiecePreset, Stamp } from "../../shared/schema";
import { arm, deleteMine, disarm } from "./pieces";
import { dropPictures, pieceThumb } from "./thumb";
import { pictureGrid, type GridCell } from "./picture-grid";
import { onStudio, ST, studioChanged, studioOn, type LibraryTab } from "./studio-state";

let root: HTMLElement, tabsEl: HTMLElement, chipsEl: HTMLElement, body: HTMLElement, search: HTMLInputElement;
let query = "";
let kind: TileCategory | "all" | "mine" | "auto" = "all";
let group: ShelfGroup | "all" = "all";
let theme: PropTheme | "all" | "mine" = "all";
let shownFor = "";

/** Tile ids by plain key: "atlas:door_arch.pass" answers to "door_arch". */
let keyMap: Map<string, number> | null = null, keyCount = 0;
function tileOf(key: string): number {
  if (!keyMap || keyCount !== Assets.tiles.length) {
    keyMap = new Map();
    keyCount = Assets.tiles.length;
    Assets.tiles.forEach((d: any, id: number) => {
      if (!d || !d.key || d.external) return;
      const plain = String(d.key).replace(/^atlas:/, "").replace(/\.(terrain|pass)$/, "");
      if (!keyMap!.has(plain)) keyMap!.set(plain, id);
    });
  }
  return keyMap.get(key) || 0;
}
export function shelf(): ShelfItem[] { return shelfItems(tileOf); }
const matches = (name: string) => {
  const q = query.trim().toLowerCase();
  return !q || q.split(/\s+/).every((w) => name.toLowerCase().includes(w) || t(name).toLowerCase().includes(w));
};

// ============================ choosing something ============================
function pickTile(id: number) {
  S.selectedTile = id;
  advState.placingStamp = null;
  if (S.mode === "build") { disarm(); ST.tool = "paint"; }
  else if (S.mode !== "map") setMode("map");
  if (S.mode === "map" && (S.tool === "erase" || S.tool === "shadow")) setTool("pen");
  setStatus(); studioChanged();
}
export function pickPieces(key: string, name: string, pieces: MapPiece[]) {
  if (S.mode !== "build" && !(S.mode === "light" && pieces.every((p) => p.kind === "light"))) setMode("build");
  // setMode's listeners put tools away; arm after they have run.
  queueMicrotask(() => arm(name, pieces, key));
}

// ============================ the picture grid ============================
let redraw: (() => void) | null = null; // the grid on screen, when there is one
const cellsOf = (ids: number[]): GridCell[] => ids.map((id) => ({ id, name: Assets.tiles[id].name }));
const isArmed = (key: string) => !!ST.armed && ST.armed.key === key;

// ============================ buttons with a picture ============================
const thumbs = new Map<string, HTMLCanvasElement>();
function card(key: string, name: string, picture: () => HTMLElement, on: boolean, run: () => void, menu?: (e: MouseEvent) => void): HTMLElement {
  return h("button", {
    class: "lib-card" + (on ? " sel" : ""), title: name, "data-item": key, onclick: run,
    ...(menu ? { oncontextmenu: (e: MouseEvent) => { e.preventDefault(); menu(e); } } : {}),
  }, picture(), h("span", null, name));
}
function thumb(key: string, pieces: MapPiece[]): HTMLCanvasElement {
  let c = thumbs.get(key);
  if (!c) { c = pieceThumb(pieces, 72); thumbs.set(key, c); }
  return c;
}
/** Imported art arrived or changed: redraw every picture. */
export function refreshLibraryArt() { thumbs.clear(); dropPictures(); keyMap = null; shownFor = ""; if (root) draw(); }

function stampThumb(s: Stamp): HTMLElement {
  const c = h("canvas", { class: "piece-thumb", style: "width:72px;height:72px" }) as HTMLCanvasElement;
  c.width = c.height = 144;
  const g: any = c.getContext("2d");
  const k = 144 / (Math.max(s.w, s.h) * TILE);
  g.translate((144 - s.w * TILE * k) / 2, (144 - s.h * TILE * k) / 2); g.scale(k, k);
  for (const ln of ["ground", "decor", "decor2", "over"]) {
    const arr = (s.layers as any)[ln] || [];
    for (let i = 0; i < arr.length; i++) if (arr[i] && !isAutotileId(arr[i])) Assets.drawTile(g, arr[i] & 0xffff, (i % s.w) * TILE, Math.floor(i / s.w) * TILE);
  }
  return c;
}

/** Block pictures take a moment each, so one is drawn when its button comes near
 *  the visible part of the list. */
let watcher: IntersectionObserver | null = null;
const waiting = new WeakMap<Element, () => HTMLElement>();
function lazyThumb(key: string, pieces: MapPiece[]): HTMLElement {
  const ready = thumbs.get(key);
  if (ready) return ready;
  if (!watcher) {
    watcher = new IntersectionObserver((seen) => {
      for (const e of seen) {
        if (!e.isIntersecting) continue;
        watcher!.unobserve(e.target);
        const make = waiting.get(e.target);
        if (make && e.target.isConnected) e.target.replaceWith(make());
      }
    }, { root: body, rootMargin: "240px" });
  }
  const box = h("span", { class: "piece-thumb", style: "width:72px;height:72px" }) as HTMLElement;
  waiting.set(box, () => thumb(key, pieces));
  watcher.observe(box);
  return box;
}

function drawBlocks() {
  const all = shelf().filter((i) => (group === "all" || i.group === group) && matches(i.name));
  const wrap = h("div", { class: "lib-cards" });
  for (const i of all) wrap.appendChild(card(`shelf:${i.id}`, t(i.name), () => lazyThumb(`shelf:${i.id}`, i.pieces), isArmed(`shelf:${i.id}`), () => pickPieces(`shelf:${i.id}`, t(i.name), i.pieces)));
  if (!all.length) wrap.appendChild(empty(t("Nothing matches your search.")));
  body.appendChild(wrap);
  redraw = () => { for (const b of Array.from(wrap.children) as HTMLElement[]) b.classList.toggle("sel", isArmed(b.dataset.item || "")); };
}
function drawMine() {
  const wrap = h("div", { class: "lib-cards" });
  const mine: PiecePreset[] = ((S.proj as any).piecePresets || []).filter((p: PiecePreset) => matches(p.name));
  for (const p of mine) {
    const key = `mine:${p.id}`;
    wrap.appendChild(card(key, p.name, () => pieceThumb(p.pieces, 72), isArmed(key), () => pickPieces(key, p.name, p.pieces),
      (e) => showPopupMenu(e.clientX, e.clientY, [{ label: t("Delete"), onClick: () => confirmBox(t("Delete \"{name}\" from My Pieces? Pieces already on maps stay.", { name: p.name }), () => deleteMine(p.id)) }])));
  }
  for (const s of stamps().filter((s) => matches(s.name))) {
    wrap.appendChild(card(`stamp:${s.id}`, s.name, () => stampThumb(s), advState.placingStamp === s, () => {
      if (S.mode !== "map") setMode("map");
      advState.placingStamp = advState.placingStamp === s ? null : s;
      studioChanged();
    }, (e) => showPopupMenu(e.clientX, e.clientY, [{ label: t("Delete"), onClick: () => confirmBox(t("Delete stamp \"{name}\"?", { name: s.name }), () => { deleteStamp(s.id); studioChanged(); }) }])));
  }
  if (!wrap.children.length) wrap.appendChild(empty(query ? t("Nothing matches your search.")
    : t("Your own pieces live here. In Build, select something and choose Save to My Pieces. In Ground, Shift+drag over tiles and choose Save Selection as Stamp.")));
  body.appendChild(wrap);
}
function drawTerrains() {
  const wrap = h("div", { class: "lib-cards" });
  const list = ensureAutotiles(S.proj).filter((a: any) => matches(a.name));
  const on = isAutotileId(S.selectedTile) ? groupIdOf(S.selectedTile) : -1;
  for (const a of list) {
    wrap.appendChild(card(`auto:${a.id}`, a.name, (): HTMLElement => autotileSwatch(a.id, 72) || (h("span", { class: "piece-thumb" }) as HTMLElement), a.id === on, () => pickTile(tileIdOf(a.id)),
      (e) => showPopupMenu(e.clientX, e.clientY, [{ label: t("Delete"), onClick: () => confirmBox(t("Delete autotile \"{name}\"? Painted cells will render blank.", { name: a.name }), () => {
        pushUndo("Delete autotile");
        if (on === a.id) S.selectedTile = 1;
        deleteAutotile(S.proj, a.id);
        touch(); studioChanged();
      }) }])));
  }
  wrap.appendChild(h("button", { class: "lib-card add", onclick: importAutotile }, h("span", { class: "lib-plus" }, "＋"), h("span", null, t("Import…"))));
  body.appendChild(wrap);
}
/** A search finds anything by name: when the chosen group has no match but
 *  another one does, look in all of them. */
function widen() {
  if (!query.trim()) return;
  if (ST.libTab === "blocks" && group !== "all") {
    const found = shelf().filter((i) => matches(i.name));
    if (found.length && !found.some((i) => i.group === group)) group = "all";
    return;
  }
  const byName = (among: TileCategory | "all") => filterTileIds(tileIds(), (id) => Assets.tiles[id], among, query);
  if (ST.libTab === "tiles" && kind !== "all" && kind !== "auto" && kind !== "mine") {
    if (!byName(kind).length && byName("all").length) kind = "all";
  } else if (ST.libTab === "props" && theme !== "all" && theme !== "mine") {
    const found = byName("all").map((id) => Assets.tiles[id]).filter(standsUp);
    if (found.length && !found.some((d: any) => d.prop && d.prop.theme === theme)) theme = "all";
  }
}
function tileIds(): number[] {
  const ids: number[] = [];
  for (let id = 1; id < Assets.tiles.length; id++) if (Assets.tiles[id]) ids.push(id);
  return ids;
}
const empty = (text: string) => h("p", { class: "lib-empty dim" }, t(text));

// ============================ the panel ============================
const TABS: [LibraryTab, string][] = [["tiles", t("Tiles")], ["blocks", t("Blocks")], ["props", t("Props")], ["mine", t("Mine")]];
function chip(label: string, on: boolean, run: () => void) {
  return h("button", { class: "chip" + (on ? " sel" : ""), "aria-pressed": String(on), onclick: run }, t(label));
}
export function setLibraryTab(tab: LibraryTab) { ST.libTab = tab; body.scrollTop = 0; studioChanged(); }
/** Open a shelf without being asked by name: an old search word would hide what
 *  the shelf was opened to show, such as the piece that was just saved. */
export function bringForward(tab: LibraryTab) {
  query = "";
  if (search) search.value = "";
  if (body) body.scrollTop = 0;
  ST.libTab = tab;
}

function draw() {
  if (!root || !root.offsetParent) { shownFor = ""; return; }
  // Rebuild only when the list itself changed; otherwise just move highlights.
  const key = [ST.libTab, query, kind, group, theme, Assets.tiles.length, ((S.proj as any).piecePresets || []).map((p: any) => p.id), stamps().map((s) => s.id + s.name),
    ensureAutotiles(S.proj).length, ST.libTab !== "mine" && !(ST.libTab === "tiles" && kind === "auto") ? "" : [ST.armed && ST.armed.key, S.selectedTile, advState.placingStamp && advState.placingStamp.id].join()].join("|");
  if (key === shownFor) { if (redraw) redraw(); return; }
  shownFor = key;
  const keep = body.scrollTop;
  tabsEl.innerHTML = ""; chipsEl.innerHTML = ""; body.innerHTML = "";
  redraw = null;
  if (watcher) watcher.disconnect();
  for (const [id, label] of TABS) tabsEl.appendChild(h("button", { class: "lib-tab" + (ST.libTab === id ? " sel" : ""), role: "tab", "aria-selected": String(ST.libTab === id), onclick: () => setLibraryTab(id) }, t(label)));
  const ids = tileIds();
  if (ST.libTab === "tiles") {
    chipsEl.append(chip(CATEGORY_LABEL_KEY.all, kind === "all", () => { kind = "all"; draw(); }));
    for (const c of CATEGORY_ORDER) chipsEl.append(chip(CATEGORY_LABEL_KEY[c], kind === c, () => { kind = c; draw(); }));
    chipsEl.append(chip(t("Autotiles"), kind === "auto", () => { kind = "auto"; draw(); }), chip(t("My Tiles"), kind === "mine", () => { kind = "mine"; draw(); }));
    if (kind === "auto") drawTerrains();
    else {
      let found = filterTileIds(ids, (id) => Assets.tiles[id], kind === "mine" ? "all" : kind, query);
      if (kind === "mine") found = found.filter((id) => Assets.tiles[id].external);
      const cells = cellsOf(found);
      if (kind === "all" && !query.trim()) cells.unshift({ id: 0, name: t("Nothing (clears the layer)") });
      if (cells.length) redraw = pictureGrid(body, t("Tiles"), cells, (c) => S.selectedTile === c.id && !ST.armed, (c) => pickTile(c.id));
      else body.appendChild(noTiles());
    }
  } else if (ST.libTab === "props") {
    chipsEl.append(chip(t("All"), theme === "all", () => { theme = "all"; draw(); }));
    for (const g of PROP_THEMES) chipsEl.append(chip(g.name, theme === g.id, () => { theme = g.id; draw(); }));
    chipsEl.append(chip(t("My Tiles"), theme === "mine", () => { theme = "mine"; draw(); }));
    const onShelf = (d: any) => theme === "all" || (theme === "mine" ? !!d.external : !!d.prop && d.prop.theme === theme);
    const cells = cellsOf(filterTileIds(ids, (id) => Assets.tiles[id], "all", query).filter((id) => standsUp(Assets.tiles[id]) && onShelf(Assets.tiles[id])));
    if (cells.length) redraw = pictureGrid(body, t("Props"), cells, (c) => isArmed(`prop:${c.id}`), (c) => pickPieces(`prop:${c.id}`, c.name, [propFromTile(c.id, Assets.tiles[c.id].key, c.name, Assets.tiles[c.id].prop)]));
    else body.appendChild(theme === "mine" && !query ? noImports() : empty(t("Nothing matches your search.")));
  } else if (ST.libTab === "blocks") {
    chipsEl.append(chip(t("All"), group === "all", () => { group = "all"; draw(); }));
    for (const g of SHELF_GROUPS) chipsEl.append(chip(g.name, group === g.id, () => { group = g.id; draw(); }));
    drawBlocks();
  } else drawMine();
  body.scrollTop = keep;
}
function noTiles() {
  return kind !== "mine" || query ? empty(t("No tiles match your search.")) : noImports();
}
function noImports() {
  return h("div", { class: "lib-empty" }, h("p", { class: "dim" }, t("Pictures you import show up here.")), importFolderAvailable() ? h("button", { onclick() { void revealImportAssets().catch((e: any) => alert(String((e && e.message) || e))); } }, t("Open import-assets Folder…")) : null);
}

export function mountLibrary(): HTMLElement {
  if (root) return root;
  tabsEl = h("div", { class: "lib-tabs", role: "tablist" });
  chipsEl = h("div", { class: "lib-chips" });
  body = h("div", { class: "lib-body", "data-scroll": "" });
  search = h("input", { type: "search", class: "lib-search", placeholder: t("Search…"), "aria-label": t("Search…"), spellcheck: "false",
    oninput(e: any) { query = e.target.value; widen(); body.scrollTop = 0; draw(); } }) as HTMLInputElement;
  root = h("div", { id: "panel-library", class: "dock-panel-content" },
    h("div", { class: "lib-head" }, search, tabsEl, chipsEl), body);
  body.addEventListener("scroll", () => { if (redraw) redraw(); });
  new ResizeObserver(() => { if (studioOn()) draw(); }).observe(body);
  onStudio(draw);
  // Each task brings its own shelf forward, once, when you enter it.
  let task = S.mode;
  onStudio(() => {
    if (S.mode === task) return;
    task = S.mode;
    if (S.mode === "map" && (ST.libTab === "blocks" || ST.libTab === "props")) { bringForward("tiles"); studioChanged(); }
    if (S.mode === "build" && ST.libTab === "tiles" && ST.tool !== "paint") { bringForward("blocks"); studioChanged(); }
  }, true);
  return root;
}
