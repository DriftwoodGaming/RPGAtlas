/* RPGAtlas — src/editor/studio/switch-ui.ts
   Turning Atlas Studio on and off. Both layouts edit the same open project; only
   the panels, bars and keys around it change, and each remembers its own panel
   arrangement. Copyright (C) 2026 RPGAtlas contributors — GPL-3.0-or-later. */

import { editorState as S, t } from "../editor-state";
import { buildMenubar, buildToolbar, setMode } from "../workspace";
import { defaultLayout, studioLayout } from "../dock/layout";
import { setDockProfile } from "../dock/dock";
import { flashStatus } from "../map-editor/status";
import { renderPalette } from "../map-editor/palette";
import { bindAdvancedTools } from "./outline";
import { cancelDrag } from "./build-tool";
import { initStage, stageUiChanged } from "./stage";
import { buildTools } from "./tools";
import { rememberUi, ST, studioChanged, studioOn, type EditorUi } from "./studio-state";

/** Tell the dock which arrangement to use. Before initDock at boot. */
export function dockForUi() {
  document.body.classList.toggle("ui-studio", studioOn());
  setDockProfile(studioOn()
    ? { key: "rpgatlas_dock_studio_v1", named: "rpgatlas_dock_studio_named_v1", start: studioLayout, skip: ["tiles", "hd", "adv"] }
    : { key: "rpgatlas_dock_v1", named: "rpgatlas_dock_named_v1", start: defaultLayout, skip: ["library", "outline", "settings"], intro: "console" });
}
/** Once at boot, after the panels exist. */
export function initStudio() {
  initStage(buildTools());
  bindAdvancedTools(studioOn());
}
export function switchUi(ui: EditorUi) {
  if (ui === ST.ui) return;
  cancelDrag();
  ST.armed = null; ST.quick = null; ST.tool = "select"; ST.sel.clear(); ST.lamp = -1;
  // Tasks the classic editor has no tool for go back to the map.
  if (S.mode === "build" || S.mode === "light" || S.mode === "zone") setMode("map");
  rememberUi(ui);
  dockForUi();
  bindAdvancedTools(studioOn());
  buildMenubar();
  buildToolbar();
  stageUiChanged();
  renderPalette();
  setMode(S.mode);
  studioChanged();
  flashStatus(t(studioOn() ? "Welcome to Atlas Studio. View ▸ Classic Editor Layout brings the old layout back." : "Classic layout. View ▸ Classic Editor Layout switches back to Atlas Studio."));
}
