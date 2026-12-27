/* RPGAtlas — src/editor/studio/pieces.ts
   The Studio's commands on 3D pieces, with undo: add, delete, duplicate, turn,
   group, copy, save to "Mine". The geometry is in src/shared/build-edit.ts.
   Copyright (C) 2026 RPGAtlas contributors — GPL-3.0-or-later (see LICENSE). */
/* eslint-disable @typescript-eslint/no-explicit-any */

import { curMap, editorState as S, t } from "../editor-state";
import { h } from "../dom";
import { modal } from "../modals";
import { touch } from "../persistence";
import { pushUndo } from "../map-editor/history";
import { renderMap } from "../map-editor/map-render";
import { editingPieces } from "../map-editor/hd-viewport";
import { flashStatus } from "../map-editor/status";
import { ensureBuild, invalidateBuild } from "../../shared/blocks";
import { adopt, alike, boundsOf, landed, movedTo, nextGroup, nudge, replaced, turnSet, withGroups } from "../../shared/build-edit";
import type { MapBuild, MapPiece } from "../../shared/schema";
import { dropShapes } from "./projector";
import { ST, studioChanged } from "./studio-state";
import { bringForward } from "./library";

export function pieces(): MapPiece[] {
  const m = curMap();
  return (m && m.build && m.build.pieces) || [];
}
export function selected(): MapPiece[] { return pieces().filter((p) => ST.sel.has(p.id)); }
/** The selection without locked pieces: what a command may change. */
export function movable(): MapPiece[] { return selected().filter((p) => !p.locked); }

/** Drop ids that no longer exist (after undo, delete or a map switch). */
export function pruneSelection() {
  const alive = new Set(pieces().map((p) => p.id));
  for (const id of ST.sel) if (!alive.has(id)) ST.sel.delete(id);
  const m = curMap();
  if (!m || !Array.isArray(m.lights) || !m.lights[ST.lamp]) ST.lamp = -1;
}

/** Pieces changed in place: refresh walking rules, picture, save and panels. */
export function piecesEdited() {
  invalidateBuild(curMap());
  dropShapes();
  editingPieces(() => touch());
  renderMap();
  studioChanged();
}
export function editPieces(label: string, fn: (b: MapBuild, m: any) => void) {
  const m = curMap();
  if (!m) return;
  pushUndo(label, !m.build); // the first piece also switches the map to 3D
  fn(ensurePieces(m), m);
  piecesEdited();
}

/** The map's piece list, switching the map to 3D the first time. A map that
 *  never had a look of its own starts out bright, not in the engine's dusk. */
export function ensurePieces(m: any): MapBuild {
  const b = ensureBuild(m);
  if (!m.hd2d) m.hd2d = { enabled: true, tilt: 50, ambient: 1, shadows: 0.4, lights: true };
  else if (!m.hd2d.enabled) {
    m.hd2d.enabled = true;
    if (m.hd2d.ambient == null || m.hd2d.ambient === 0.45) m.hd2d.ambient = 1; // untouched default
  }
  return b;
}

export function select(ids: Iterable<number>, opts: { add?: boolean; alone?: boolean } = {}) {
  const m = curMap();
  const want = opts.alone || !m || !m.build ? new Set(ids) : withGroups(m.build, ids);
  if (opts.add) {
    const all = [...want].every((id) => ST.sel.has(id));
    for (const id of want) if (all) ST.sel.delete(id); else ST.sel.add(id);
  } else ST.sel = want;
  ST.lamp = -1;
  S.selectedEvent = null;
  studioChanged();
}

export function deleteSelected() {
  const m = curMap();
  if (ST.lamp >= 0 && m && m.lights) {
    pushUndo("Delete lamp", true);
    m.lights.splice(ST.lamp, 1);
    ST.lamp = -1;
    touch(); studioChanged();
    return;
  }
  const gone = new Set(movable().map((p) => p.id));
  if (!gone.size) { if (ST.sel.size) flashStatus(t("Locked pieces stay put. Unlock them first.")); return; }
  editPieces("Delete pieces", (b) => { b.pieces = b.pieces.filter((p) => !gone.has(p.id)); });
  ST.sel.clear();
  pruneSelection();
}
export function duplicateSelected() {
  const from = selected();
  if (!from.length) return;
  const w = boundsOf(from);
  editPieces("Duplicate pieces", (b, m) => {
    // Beside the original, or below it when the map ends there.
    const right = w.x2 + (w.x2 - w.x) <= m.width;
    const set = movedTo(from, right ? w.x2 : w.x, right ? w.y : Math.min(m.height - 1, w.y2), w.z);
    ST.sel = new Set(adopt(b, set, true).map((p) => p.id));
  });
}
export function turnSelected() {
  if (ST.armed) { turnSet(ST.armed.pieces); ST.turned = true; ST.ghost = null; studioChanged(); return; }
  const list = movable();
  if (!list.length) return;
  editPieces("Turn pieces", () => turnSet(list));
}
export function nudgeSelected(dx: number, dy: number, dz: number) {
  const list = movable();
  if (!list.length) return;
  editPieces("Move pieces", (_b, m) => { nudge(m, list, dx, dy, dz); });
}
export function groupSelected() {
  if (ST.sel.size < 2) { flashStatus(t("Select two or more pieces to group them (Shift+click adds one).")); return; }
  editPieces("Group pieces", (b) => { const g = nextGroup(b); for (const p of selected()) p.group = g; });
}
export function ungroupSelected() {
  if (!selected().some((p) => p.group)) return;
  editPieces("Ungroup pieces", () => { for (const p of selected()) delete p.group; });
}

// ---- clipboard ----
export function copyPieces(cut = false): boolean {
  const list = selected();
  if (!list.length) return false;
  ST.clip = JSON.parse(JSON.stringify(list));
  if (cut) deleteSelected();
  flashStatus(t("Copied. Press Ctrl+V, then click the map to place it."));
  return true;
}
export function pastePieces(): boolean {
  if (!ST.clip) return false;
  arm(ST.clip[0].name || t("Copied pieces"), ST.clip);
  return true;
}

/** Set the selected pieces down on whatever is under them. */
export function landSelected() {
  const list = movable();
  if (!list.length) return;
  editPieces("Move to the ground", (_b, m) => { landed(m, list); });
}
export function lockSelected(on: boolean) {
  editPieces(on ? "Lock pieces" : "Unlock pieces", () => { for (const p of selected()) if (on) p.locked = true; else delete p.locked; });
}
export function renameSelected() {
  const list = movable();
  if (!list.length) return;
  const input = h("input", { type: "text", value: list[0].name || "", placeholder: t("Name"), style: "width:100%", spellcheck: "false" }) as HTMLInputElement;
  modal({
    title: "Rename", content: input, draft: true, dialogKeys: true,
    buttons: [
      { label: "OK", primary: true, onClick(close: any) {
        const name = input.value.trim();
        close();
        editPieces("Rename piece", () => { for (const p of movable()) if (name) p.name = name; else delete p.name; });
      } },
      { label: "Cancel" },
    ],
  });
  setTimeout(() => { input.focus(); input.select(); }, 0);
}
/** Turn each selected piece into another one, where it stands. */
export function replaceSelected(by: MapPiece) {
  const gone = new Set(movable().map((p) => p.id));
  if (!gone.size) return;
  editPieces("Replace pieces", (b) => { b.pieces = b.pieces.map((p) => (gone.has(p.id) ? replaced(p, by) : p)); });
}
export function selectAlike(p: MapPiece) {
  select(pieces().filter((q) => alike(p, q) && !ST.hidden.has("p" + q.id)).map((q) => q.id), { alone: true });
}

/** Get a piece (or set) ready to place with the next click. */
export function arm(name: string, set: MapPiece[], key = "") {
  ST.armed = { name, pieces: movedTo(set, 0, 0, 0), key };
  ST.turned = false;
  ST.tool = "place";
  ST.sel.clear();
  studioChanged();
}
export function disarm() {
  ST.armed = null;
  ST.ghost = null;
  if (ST.tool === "place") ST.tool = "select";
  studioChanged();
}

// ---- "Mine" ----
export function saveAsMine() {
  const list = selected();
  if (!list.length) { flashStatus(t("Select the pieces to save first.")); return; }
  const input = h("input", { type: "text", value: list[0].name || "", placeholder: t("Name"), style: "width:100%", spellcheck: "false" }) as HTMLInputElement;
  modal({
    title: "Save to My Pieces",
    content: h("div", null, h("p", { class: "dim", style: "margin:0 0 8px" }, t("Saved pieces wait in the Library under Mine, ready for every map in this game.")), input),
    buttons: [
      { label: "Save", primary: true, onClick(close: any) {
        const name = input.value.trim();
        if (!name) { input.focus(); return; }
        const proj: any = S.proj;
        const mine = proj.piecePresets || (proj.piecePresets = []);
        const id = mine.reduce((n: number, p: any) => Math.max(n, p.id), 0) + 1;
        mine.push({ id, name, pieces: movedTo(list, 0, 0, 0).map((p, i) => ({ ...p, id: i + 1, locked: undefined })) });
        bringForward("mine");
        touch(); studioChanged();
        close();
      } },
      { label: "Cancel" },
    ],
    dialogKeys: true,
  });
  setTimeout(() => { input.focus(); input.select(); }, 0);
}
export function deleteMine(id: number) {
  const proj: any = S.proj;
  proj.piecePresets = (proj.piecePresets || []).filter((p: any) => p.id !== id);
  touch(); studioChanged();
}
/** Get a new lamp ready to place. */
export function pickLamp() {
  arm(t("Lamp"), [{ id: 1, kind: "light", name: "Lamp", x: 0, y: 0, z: 1, w: 1, d: 1, h: 1, light: { color: "#ffcc88", radius: 216 } }]);
}
