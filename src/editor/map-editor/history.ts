/* RPGAtlas — src/editor/map-editor/history.ts
   Unified undo / redo (Phase 3 Stage F). One stack, two entry kinds:
     kind "map"   — full map snapshots {layers, shadows, passOv, heights,
                    events}, exactly the pre-Stage-F behavior;
     kind "scope" — scoped snapshots pushed by edit-scope.ts transactions
                    (Database / Map Properties dialogs): the scope's data as
                    it was BEFORE the edit window, restored in place.
   undo()/redo() dispatch on the tag; every entry carries a short label the
   Edit menu / toolbar tooltips surface ("Undo — Paint", "Undo — Database
   edit"). The import cycle with edit-scope.ts is function-only (safe, same
   pattern as workspace ↔ help).
   Copyright (C) 2026 RPGAtlas contributors - GPL-3.0-or-later (see LICENSE). */
/* eslint-disable @typescript-eslint/no-explicit-any */

import { t } from "../i18n";
import { RA, editorState as S } from "../editor-state";
import { touch } from "../persistence";
import { renderMap } from "./map-render";
import { heightsOf, shadowsOf, passOvOf } from "./painting";
import { rebuildMapList } from "./map-list";
import { flashStatus } from "./status";
import { refreshToolbar } from "../workspace";
import { commitEdit, withEditsSuppressed, resyncEditBaseline } from "../edit-scope";
import { type ScopeSpec, cloneCovered, restoreScoped } from "../scoped-restore";

const STACK_MAX = 60;

  // ---- map snapshots (tiles, shadows, passability, heights, events) ----
  /** `look` also captures the map's lamps and light settings, for edits that
   *  change them (Studio's Light tab); other steps leave those alone. */
  export function snapshotOf(mapId: any, label?: string, look = false) {
    const m = RA.byId(S.proj.maps, mapId);
    // layersAdv (Phase 8) carries the generalized stack incl. tile-layer data;
    // clone it too or Advanced-editor paints/reorders would not undo. Absent on
    // classic maps — undefined round-trips as an absent key. zones (Phase 8
    // Stage D) are captured the same way so drawing/editing a gameplay zone in
    // the Advanced editor undoes as one step. regions (Phase 8 Stage F): region
    // tags are captured too so a Region-mode paint and an Automap `setRegion`
    // Apply both undo (this closed a latent gap — region edits pushed undo but
    // regions was not in the snapshot). Absent ⇒ undefined round-trips.
    return { kind: "map", label: label || t("Map edit"), mapId, layers: RA.clone(m.layers), shadows: shadowsOf(m).slice(), passOv: passOvOf(m).slice(), heights: heightsOf(m).slice(), events: RA.clone(m.events), layersAdv: m.layersAdv ? RA.clone(m.layersAdv) : undefined, zones: m.zones ? RA.clone(m.zones) : undefined, regions: m.regions ? m.regions.slice() : undefined,
      build: m.build ? RA.clone(m.build) : undefined, // 3D pieces (Atlas Studio)
      look: look ? { hd2d: m.hd2d ? RA.clone(m.hd2d) : undefined, lights: m.lights ? RA.clone(m.lights) : undefined } : undefined };
  }
  export function applySnapshot(s: any) {
    const m = RA.byId(S.proj.maps, s.mapId);
    if (!m) return;
    m.layers = s.layers; m.shadows = s.shadows; m.passOv = s.passOv; m.heights = s.heights; m.events = s.events;
    m.layersAdv = s.layersAdv;
    m.zones = s.zones;
    m.regions = s.regions;
    if (s.build) m.build = s.build; else delete m.build;
    if (s.look) { m.hd2d = s.look.hd2d; m.lights = s.look.lights; }
    if (S.curMapId !== s.mapId) { S.curMapId = s.mapId; rebuildMapList(); }
    S.selectedEvent = null;
    touch(); renderMap(); refreshToolbar();
  }
  export function pushUndo(label?: string, look = false) {
    S.undoStack.push(snapshotOf(S.curMapId, label, look));
    if (S.undoStack.length > STACK_MAX) S.undoStack.shift();
    S.redoStack.length = 0;
    refreshToolbar();
  }

  // ---- scoped snapshots (Database / Map Properties transactions) ----
  export function pushScopedUndo(scope: ScopeSpec, data: any) {
    S.undoStack.push({ kind: "scope", label: scope.label, scope, data });
    if (S.undoStack.length > STACK_MAX) S.undoStack.shift();
    S.redoStack.length = 0;
    refreshToolbar();
  }
  function applyScoped(e: any) {
    // The restore mutates data the active scope may cover — suppress noteEdit
    // so the undo itself doesn't open a new edit window, then re-baseline.
    withEditsSuppressed(() => {
      restoreScoped(e.scope, e.data);
      touch();
    });
    resyncEditBaseline();
    if (e.scope.refresh) e.scope.refresh();
    refreshToolbar();
  }

  // ---- the unified stack ----
  function captureOf(e: any) {
    return e.kind === "scope"
      ? { kind: "scope", label: e.label, scope: e.scope, data: cloneCovered(e.scope, e.data) }
      : snapshotOf(e.mapId, e.label, !!e.look);
  }
  function applyEntry(e: any) {
    if (e.kind === "scope") applyScoped(e); else applySnapshot(e);
  }
  /** Label of the entry the next undo/redo would apply ("" when empty). */
  export function undoTopLabel() {
    return S.undoStack.length ? S.undoStack[S.undoStack.length - 1].label || "" : "";
  }
  export function redoTopLabel() {
    return S.redoStack.length ? S.redoStack[S.redoStack.length - 1].label || "" : "";
  }
  export function undo() {
    commitEdit(); // pending scoped typing becomes the top entry first
    const u = S.undoStack.pop();
    if (!u) { flashStatus(t("Nothing to undo")); return; }
    S.redoStack.push(captureOf(u));
    applyEntry(u);
  }
  export function redo() {
    commitEdit(); // a fresh scoped edit invalidates redo (commit clears it)
    const r = S.redoStack.pop();
    if (!r) { flashStatus(t("Nothing to redo")); return; }
    S.undoStack.push(captureOf(r));
    applyEntry(r);
  }
