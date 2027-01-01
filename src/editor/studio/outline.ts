/* RPGAtlas — src/editor/studio/outline.ts
   The Outline: a list of everything on the map — pieces by group, events, lamps
   and tile layers — to find, select, hide or lock things that are hard to reach
   with the mouse. The eye only hides in the editor; the lock is saved.
   Copyright (C) 2026 RPGAtlas contributors — GPL-3.0-or-later (see LICENSE). */
/* eslint-disable @typescript-eslint/no-explicit-any */

import { curMap, editorState as S, t } from "../editor-state";
import { h } from "../dom";
import { focusPanel } from "../dock/dock";
import { showPopupMenu } from "../modals";
import { runAct, setMode } from "../workspace";
import { renderMap } from "../map-editor/map-render";
import { openEventEditor } from "../event-editor/event-editor";
import { buildLayersToolbar, ensureActiveLayer, renderLayersList } from "../advanced/adv-layers";
import { advHooks, advState } from "../advanced/adv-state";
import { cancelZoneDraft } from "../advanced/adv-zone-draw";
import { layerView } from "../../shared/layer-view";
import type { MapPiece, PieceKind } from "../../shared/schema";
import { STUDIO_ICONS } from "./studio-icons";
import { openPieceMenu } from "./piece-menu";
import { deleteSelected, editPieces, pieces, select } from "./pieces";
import { lookAtTile, wake } from "./stage";
import { closeAutomap, refreshAutomap } from "./advanced-doors";
import { onStudio, ST, studioChanged, studioOn, taskOf } from "./studio-state";

const MAX_ROWS = 300; // more than anyone scrolls through; searching narrows it
const ICON: Record<PieceKind, string> = {
  block: "build", slope: "height", stairs: "height", roof: "build", column: "build", fence: "rules", ladder: "rules", prop: "picture", light: "lamp",
};
let root: HTMLElement, list: HTMLElement;
let query = "";
const closed = new Set<string>();   // folded sections
const openGroups = new Set<number>();
let shownFor = "";
let wanted = 0; // the piece "Show in Outline" asked for: listed however long the list is

const hit = (name: string) => !query || name.toLowerCase().includes(query);
function icon(name: string, title: string, on: boolean, run: () => void) {
  const b = h("button", { class: "out-icon" + (on ? " on" : ""), title: t(title), "aria-label": t(title), onclick(e: any) { e.stopPropagation(); run(); } });
  b.innerHTML = STUDIO_ICONS[name];
  return b;
}
function eye(keys: string[]) {
  const off = keys.every((k) => ST.hidden.has(k));
  return icon(off ? "eyeoff" : "eye", off ? t("Show in the editor") : t("Hide in the editor"), off, () => {
    for (const k of keys) if (off) ST.hidden.delete(k); else ST.hidden.add(k);
    renderMap(); wake(); studioChanged();
  });
}
function padlock(set: MapPiece[]) {
  const on = set.every((p) => p.locked);
  return icon(on ? "lock" : "unlock", on ? t("Unlock") : t("Lock"), on, () => editPieces(on ? "Unlock pieces" : "Lock pieces", () => {
    const ids = new Set(set.map((p) => p.id));
    for (const p of pieces()) if (ids.has(p.id)) { if (on) delete p.locked; else p.locked = true; }
  }));
}
function rowOf(o: { name: string; pic: string; sel: boolean; depth?: number; run: (e: MouseEvent) => void; dbl?: () => void; menu?: (e: MouseEvent) => void; tools?: any[]; caret?: { open: boolean; flip: () => void }; key: string }) {
  const pic = h("span", { class: "out-pic" });
  pic.innerHTML = STUDIO_ICONS[o.pic] || "";
  return h("div", { class: "out-row" + (o.sel ? " sel" : ""), style: "padding-left:" + (8 + (o.depth || 0) * 14) + "px", "data-key": o.key, onclick: o.run, ...(o.dbl ? { ondblclick: o.dbl } : {}),
    ...(o.menu ? { oncontextmenu: (e: MouseEvent) => { e.preventDefault(); o.menu!(e); } } : {}) },
    o.caret ? h("button", { class: "out-caret", "aria-label": t(o.caret.open ? "Fold" : "Unfold"), onclick(e: any) { e.stopPropagation(); o.caret!.flip(); } }, o.caret.open ? "▾" : "▸") : h("span", { class: "out-caret" }),
    pic, h("span", { class: "out-name" }, o.name), ...(o.tools || []));
}
function section(id: string, title: string, count: number, fill: (box: HTMLElement) => void) {
  const shut = closed.has(id) && !query;
  list.appendChild(h("button", { class: "out-head", "aria-expanded": String(!shut), onclick() { if (closed.has(id)) closed.delete(id); else closed.add(id); shownFor = ""; draw(); } },
    h("span", { class: "out-caret" }, shut ? "▸" : "▾"), h("span", null, t(title)), h("span", { class: "dim" }, String(count))));
  if (shut) return;
  const box = h("div", { class: "out-box" });
  fill(box);
  list.appendChild(box);
}

export const nameOf = (p: MapPiece) => p.name || ({ block: t("Block"), slope: t("Slope"), stairs: t("Stairs"), roof: t("Roof"), column: t("Pillar"), fence: t("Fence"), ladder: t("Ladder"), prop: t("Prop"), light: t("Lamp") } as Record<PieceKind, string>)[p.kind];
function pieceRow(p: MapPiece, depth: number) {
  return rowOf({
    key: "p" + p.id, name: nameOf(p), pic: ICON[p.kind], sel: ST.sel.has(p.id), depth,
    run(e) {
      if (S.mode !== "build" && S.mode !== "light") setMode("build");
      ST.tool = "select"; ST.armed = null;
      // Inside an opened group a click means that one piece.
      select([p.id], { add: e.shiftKey || e.ctrlKey, alone: depth > 0 });
    },
    dbl: () => lookAtTile(p.x, p.y), tools: [eye(["p" + p.id]), padlock([p])],
    menu(e) {
      // Inside an opened group the menu, like a click, is about that one piece.
      if (depth > 0 && !ST.sel.has(p.id)) { if (S.mode !== "build" && S.mode !== "light") setMode("build"); select([p.id], { alone: true }); }
      openPieceMenu(e.clientX, e.clientY, p, "outline");
    },
  });
}
function fillPieces(box: HTMLElement, all: MapPiece[]) {
  const groups = new Map<number, MapPiece[]>();
  for (const p of all) if (p.group) { if (!groups.has(p.group)) groups.set(p.group, []); groups.get(p.group)!.push(p); }
  let n = 0;
  const done = new Set<number>();
  const sought = all.find((p) => p.id === wanted);
  for (let i = 0; i < all.length; i++) {
    let p = all[i];
    if (n >= MAX_ROWS) {
      box.appendChild(h("div", { class: "out-more dim" }, t("Search to find the rest.")));
      // The one that was asked for still gets its row, below the others.
      if (!sought || box.querySelector('[data-key="p' + wanted + '"]')) return;
      p = sought; i = all.length;
    }
    if (!p.group) { if (hit(nameOf(p))) { box.appendChild(pieceRow(p, 0)); n++; } continue; }
    if (done.has(p.group)) continue;
    done.add(p.group);
    const set = groups.get(p.group)!, open = openGroups.has(p.group) || !!query, found = set.filter((q) => hit(nameOf(q)));
    if (!found.length) continue;
    const g = p.group;
    box.appendChild(rowOf({
      key: "g" + g, name: nameOf(set[0]) + " (" + set.length + ")", pic: "group", sel: set.every((q) => ST.sel.has(q.id)),
      caret: { open, flip() { if (openGroups.has(g)) openGroups.delete(g); else openGroups.add(g); shownFor = ""; draw(); } },
      run(e) { if (S.mode !== "build" && S.mode !== "light") setMode("build"); ST.tool = "select"; ST.armed = null; select([p.id], { add: e.shiftKey || e.ctrlKey }); },
      dbl: () => lookAtTile(p.x, p.y), tools: [eye(set.map((q) => "p" + q.id)), padlock(set)],
      menu(e) {
        if (!set.every((q) => ST.sel.has(q.id))) { if (S.mode !== "build" && S.mode !== "light") setMode("build"); select([p.id]); }
        openPieceMenu(e.clientX, e.clientY, p, "outline");
      },
    }));
    n++;
    if (open) for (const q of found) { box.appendChild(pieceRow(q, 1)); n++; }
  }
}

function draw() {
  if (!root || !root.offsetParent) { shownFor = ""; return; }
  const m = curMap();
  if (!m) return;
  const all = pieces(), lamps = m.lights || [];
  const key = JSON.stringify([m.id, query, taskOf(S.mode), [...ST.sel], ST.lamp, [...ST.hidden], S.selectedEvent && S.selectedEvent.id, advState.activeLayerId, S.layer, m.layersAdv,
    all.map((p) => [p.id, p.name, p.group, p.locked]), m.events.map((e: any) => [e.id, e.name]), lamps.length]);
  if (key === shownFor) return;
  shownFor = key;
  const keep = list.scrollTop;
  list.innerHTML = "";
  if (taskOf(S.mode) === "ground" && !query) section("layers", t("Layers"), layerView(m).length, (box) => {
    const auto = rowOf({ key: "auto", name: t("Auto layer"), pic: "star", sel: S.layer === "auto", run() { S.layer = "auto"; studioChanged(); } });
    auto.title = t("Picks the right layer by itself: ground below, things on top");
    const rows = h("div", { class: "adv-layers" + (S.layer === "auto" ? " auto" : "") });
    renderLayersList(rows);
    box.append(buildLayersToolbar(), auto, rows);
  });
  section("pieces", t("Pieces"), all.length, (box) => {
    if (!all.length) box.appendChild(h("div", { class: "out-more dim" }, t("Nothing built yet. Open Build and choose something from the Library.")));
    fillPieces(box, all);
  });
  section("events", t("Events"), m.events.length, (box) => {
    for (const ev of m.events.filter((e: any) => hit(e.name || "")).slice(0, MAX_ROWS)) {
      box.appendChild(rowOf({
        key: "e" + ev.id, name: ev.name || "#" + ev.id, pic: "events", sel: !!S.selectedEvent && S.selectedEvent.id === ev.id,
        run() { if (S.mode !== "event") setMode("event"); S.selectedEvent = ev; ST.sel.clear(); lookAtTile(ev.x, ev.y); renderMap(); wake(); studioChanged(); },
        dbl: () => openEventEditor(ev), tools: [eye(["e" + ev.id])],
        menu(e) {
          const choose = (run?: () => void) => () => { if (S.mode !== "event") setMode("event"); S.selectedEvent = ev; ST.sel.clear(); renderMap(); wake(); studioChanged(); if (run) run(); };
          choose()();
          const off = ST.hidden.has("e" + ev.id);
          showPopupMenu(e.clientX, e.clientY, [
            { label: t("Edit Event…"), onClick: choose(() => openEventEditor(ev)) },
            { label: t("Go to it on the map"), onClick: choose(() => lookAtTile(ev.x, ev.y)) },
            "separator",
            { label: t("Cut"), key: "Ctrl+X", onClick: choose(() => runAct("cut")) },
            { label: t("Copy"), key: "Ctrl+C", onClick: choose(() => runAct("copy")) },
            { label: t("Delete"), key: "Del", onClick: choose(() => runAct("event-delete")) },
            "separator",
            { label: t(off ? "Show in the editor" : "Hide in the editor"), onClick() { if (off) ST.hidden.delete("e" + ev.id); else ST.hidden.add("e" + ev.id); renderMap(); wake(); studioChanged(); } },
          ]);
        },
      }));
    }
  });
  if (lamps.length) section("lamps", t("Map lamps"), lamps.length, (box) => {
    lamps.forEach((L: any, i: number) => {
      if (!hit(t("Lamp"))) return;
      const go = (then?: () => void) => {
        if (S.mode !== "light") setMode("light");
        queueMicrotask(() => { ST.sel.clear(); ST.lamp = i; if (then) then(); else lookAtTile(L.rx, L.ry); studioChanged(); });
      };
      box.appendChild(rowOf({ key: "l" + i, name: t("Lamp") + " " + (i + 1), pic: "lamp", sel: ST.lamp === i, run: () => go(), menu: (e) => showPopupMenu(e.clientX, e.clientY, [
        { label: t("Go to it on the map"), onClick: () => go() },
        { label: t("Delete"), key: "Del", onClick: () => go(deleteSelected) },
      ]) }));
    });
  });
  list.scrollTop = keep;
}

/** Open the Outline at a piece: unfold what hides it, scroll there, light it up. */
export function showInOutline(p: MapPiece) {
  focusPanel("outline"); // opens it, or brings its tab to the front
  query = "";
  (root.querySelector(".lib-search") as HTMLInputElement).value = "";
  closed.delete("pieces");
  if (p.group) openGroups.add(p.group);
  wanted = p.id;
  shownFor = "";
  draw();
  const row = list.querySelector('[data-key="p' + p.id + '"]') as HTMLElement | null;
  if (!row) return;
  row.scrollIntoView({ block: "center" });
  row.classList.add("found");
}

export function mountOutline(): HTMLElement {
  if (root) return root;
  list = h("div", { class: "out-list", "data-scroll": "" });
  root = h("div", { id: "panel-outline", class: "dock-panel-content" },
    h("input", { type: "search", class: "lib-search", placeholder: t("Find on this map…"), "aria-label": t("Find on this map…"), spellcheck: "false",
      oninput(e: any) { query = e.target.value.trim().toLowerCase(); draw(); } }), list);
  onStudio(draw);
  return root;
}

// ============================ the shared layer tools ============================
let classic: typeof advHooks | null = null;
/** The Advanced panel's layer, zone and automap code reports changes through
 *  advHooks. While Studio is on, those reports come here. */
export function bindAdvancedTools(on: boolean) {
  if (on && !classic) {
    classic = { ...advHooks };
    const all = () => {
      syncLayer();
      renderMap(); wake(); studioChanged();
    };
    Object.assign(advHooks, { render: () => { renderMap(); wake(); }, rebuildLayers: all, rebuildObjects: all, rebuild: all, rebuildRail: all, rebuildAutomap: () => { refreshAutomap(); wake(); } });
  } else if (!on && classic) {
    cancelZoneDraft();
    closeAutomap();
    Object.assign(advHooks, classic);
    classic = null;
    advState.rail = "layers";
    if (S.layer.startsWith("adv:")) S.layer = "auto";
  }
}

/** A row clicked in the Layers list becomes the layer the tools paint on. */
function syncLayer() {
  const m = curMap();
  ensureActiveLayer(m);
  const e = layerView(m).find((x) => x.id === advState.activeLayerId);
  if (!e || !studioOn()) return;
  S.layer = e.role || `adv:${e.id}`;

}
/** The other way round: a layer chosen by key or in the strip lights its row. */
export function followLayer() {
  const m = curMap();
  if (!m || S.layer === "auto") return;
  const e = layerView(m).find((x) => (x.role || "adv:" + x.id) === S.layer);
  if (e) advState.activeLayerId = e.id;
  else S.layer = "auto"; // it was deleted, or belongs to another map

}
