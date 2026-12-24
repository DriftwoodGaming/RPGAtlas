/* RPGAtlas — src/editor/studio/advanced-doors.ts
   Where the classic Advanced panel's tools live in Atlas Studio: layers in the
   Outline, automapping in a drawer over the bottom of the map (not a dialog, so
   its preview stays visible). The tools themselves are the shared ones.
   Copyright (C) 2026 RPGAtlas contributors — GPL-3.0-or-later (see LICENSE). */

import { editorState as S, t } from "../editor-state";
import { h } from "../dom";
import { setMode } from "../workspace";
import { focusPanel } from "../dock/dock";
import { advState } from "../advanced/adv-state";
import { clearAutomapPreview, renderAutomapDrawer } from "../advanced/adv-automap";
import { studioChanged } from "./studio-state";

export function openLayers() {
  if (S.mode !== "map") setMode("map");
  focusPanel("outline");
  studioChanged();
}

let box: HTMLElement | null = null, drawer: HTMLElement | null = null;
export function openAutomapDialog() {
  if (box) { closeAutomap(); return; }
  if (S.mode !== "map") setMode("map");
  drawer = h("div", { class: "adv-automap open" });
  box = h("div", { class: "stage-drawer" },
    h("div", { class: "drawer-head" }, h("b", null, t("Automap Rules…").replace("…", "")), h("button", { class: "mini", onclick: closeAutomap }, t("Close"))), drawer as HTMLElement);
  document.getElementById("stage")!.appendChild(box!);
  refreshAutomap();
}
export function closeAutomap() {
  if (!box) return;
  box.remove();
  box = drawer = null;
  advState.automapOpen = false;
  clearAutomapPreview();
}
/** The rules changed: draw the open drawer again. */
export function refreshAutomap() {
  if (!drawer) return;
  advState.automapOpen = true;
  renderAutomapDrawer(drawer);
}
