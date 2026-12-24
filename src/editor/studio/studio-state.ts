/* RPGAtlas — src/editor/studio/studio-state.ts
   What Atlas Studio remembers while you work: which layout is on, which task tab
   is open, the armed piece, the selection. None of it is part of the project.

   Studio and the classic editor share one document and one editor state
   (editor-state.ts); this only adds what the classic editor has no word for.
   studioChanged() tells the panels to redraw; calls in the same turn collapse
   into one. Copyright (C) 2026 RPGAtlas contributors — GPL-3.0-or-later. */

import type { MapPiece } from "../../shared/schema";
import type { PaintReach } from "../../shared/build-edit";
import type { PickHit } from "../../shared/build-pick";

export type EditorUi = "studio" | "classic";
export type StudioTask = "ground" | "build" | "events" | "light" | "rules";
export type BuildTool = "select" | "place" | "paint" | "erase";
export type LibraryTab = "tiles" | "blocks" | "props" | "mine";

const LS_UI = "rpgatlas_editor_ui";
const LS_VIEW = "rpgatlas_studio_view";

function startUi(): EditorUi {
  try {
    const q = new URLSearchParams(window.location.search).get("ui");
    if (q === "classic" || q === "studio") return q;
    return localStorage.getItem(LS_UI) === "classic" ? "classic" : "studio";
  } catch { return "studio"; }
}
function startView(): "3d" | "flat" {
  try { return localStorage.getItem(LS_VIEW) === "flat" ? "flat" : "3d"; } catch { return "3d"; }
}

export const ST = {
  ui: startUi(),
  view: startView(),
  /** Set when this device cannot draw 3D: the Flat view is all there is. */
  no3d: false,
  tool: "select" as BuildTool,
  /** The piece (or set) that the next click places. */
  armed: null as { name: string; pieces: MapPiece[]; /** its entry in the Library */ key: string } | null,
  /** The author turned the armed piece by hand: stop turning it for them. */
  turned: false,
  reach: "square" as PaintReach,
  /** Ids of the selected pieces on the current map. */
  sel: new Set<number>(),
  /** Index into map.lights of the selected old-style lamp, or -1. */
  lamp: -1,
  /** Hidden in the editor only: "p12" a piece, "e4" an event. */
  hidden: new Set<string>(),
  /** Work light: show dark or foggy maps bright and clear while editing. */
  work: false,
  /** A ready-made event waiting for a click on the map. */
  quick: null as { name: string; run: (cell: { x: number; y: number }) => void } | null,
  /** Hour shown on the stage; null = the map's own. */
  hour: null as number | null,
  hover: null as PickHit | null,
  /** Pieces drawn as a preview of the next click. */
  ghost: null as MapPiece[] | null,
  clip: null as MapPiece[] | null,
  grid: true,
  libTab: "tiles" as LibraryTab,
};

/** Which task tab an editing mode belongs to. */
export function taskOf(mode: string): StudioTask {
  return mode === "build" ? "build" : mode === "light" ? "light"
    : mode === "event" || mode === "start" ? "events"
      : mode === "pass" || mode === "region" || mode === "zone" ? "rules" : "ground";
}
export function studioOn(): boolean { return ST.ui === "studio"; }
export function rememberUi(ui: EditorUi) {
  ST.ui = ui;
  try { localStorage.setItem(LS_UI, ui); } catch { /* storage denied: this visit only */ }
}
export function rememberView(v: "3d" | "flat") {
  ST.view = v;
  try { localStorage.setItem(LS_VIEW, v); } catch { /* same */ }
}

const listeners: (() => void)[] = [], early: (() => void)[] = [];
let queued = false, held = false, waiting = false;
/** Panels redraw on every change. `now` is for tidying state (never the page). */
export function onStudio(fn: () => void, now = false) { (now ? early : listeners).push(fn); }
export function studioChanged() {
  if (queued) return;
  queued = true;
  queueMicrotask(() => {
    queued = false;
    if (!studioOn()) return;
    for (const fn of early) fn();
    // Rebuilding a panel between press and release would swallow the click.
    if (held) waiting = true; else redraw();
  });
}
function redraw() { waiting = false; if (studioOn()) for (const fn of listeners) fn(); }
if (typeof window !== "undefined") {
  const release = () => { if (held) { held = false; if (waiting) redraw(); } };
  window.addEventListener("pointerdown", () => { held = true; }, true);
  window.addEventListener("pointerup", () => setTimeout(release, 0), true); // after the click
  window.addEventListener("pointercancel", release, true);
  window.addEventListener("blur", release);
}
