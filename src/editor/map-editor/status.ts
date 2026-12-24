/* RPGAtlas — src/editor/map-editor/status.ts
   Status bar text + transient flash messages.
   Verbatim move from the editor monolith (Phase 1 Stage C, Package 1):
   logic unchanged, closure vars routed through editor-state.ts; calls into
   not-yet-extracted sections go through editorHooks.
   Copyright (C) 2026 RPGAtlas contributors - GPL-3.0-or-later (see LICENSE). */
/* eslint-disable @typescript-eslint/no-explicit-any */

import { Assets, TOOL_LABELS, LAYER_LABELS, t, editorState as S, curMap } from "../editor-state";
import { $ } from "../dom";
import { effectivePass } from "./map-render";
import { topLayerAt, getCell, eventAt } from "./painting";
import { tileId } from "../../shared/tile-flags";
import { zoomHooks } from "../workspace";

  /** Extra layers are called "adv:<id>" inside; show the name the author gave. */
  const layerName = (ln: string) => {
    if (LAYER_LABELS[ln]) return t(LAYER_LABELS[ln]);
    const e = ((curMap() || {}).layersAdv || []).find((x: any) => "adv:" + x.id === ln);
    return (e && e.name) || t("Layer");
  };
  export function setStatus() {
    const m = curMap();
    let s = m ? m.name + " (" + m.width + "×" + m.height + ")" : "";
    s += "  ·  " + (S.mode === "map" ? t(TOOL_LABELS[S.tool]) + " / " + layerName(S.layer)
      : S.mode === "event" ? t("Event mode (double-click = new/edit, drag = move, right-click = menu)")
      : S.mode === "pass" ? t("Passability (click cycles auto → ✕ block → ○ pass → ⌒ ledge)")
      : S.mode === "height" ? t("Heights — painting {value} with {tool} (keys 0–9 set the value, right-click picks, Eraser clears)", {
        value: S.heightVal,
        tool: t(TOOL_LABELS[S.tool]),
      })
      : S.mode === "region" ? t("Regions — painting id {value} with {tool} (digits set the id, -/= step it, right-click picks, Eraser clears)", {
        value: S.regionVal,
        tool: t(TOOL_LABELS[S.tool]),
      })
      : S.mode === "build" ? t("Build — pick something in the Library, then click or drag on the map")
      : S.mode === "light" ? t("Light — choose a mood, or add lamps to the map")
      : S.mode === "zone" ? t("Zones — drag on the map to draw an area")
      : t("Click the map to set the start position"));
    if (S.hoverCell && m) {
      s += "  ·  " + S.hoverCell.x + "," + S.hoverCell.y;
      if (S.mode === "map") {
        const ln = S.layer === "auto" ? topLayerAt(S.hoverCell.x, S.hoverCell.y) : S.layer;
        const t = tileId(getCell(S.hoverCell.x, S.hoverCell.y, ln)); // mask Stage-E flags
        s += "  ·  " + (ln.startsWith("adv:") ? layerName(ln) : ln) + ": " + (Assets.tiles[t] ? Assets.tiles[t].name : "?");
      }
      if (S.mode === "pass") {
        s += "  ·  " + (effectivePass(S.hoverCell.x, S.hoverCell.y) ? "○ " + t("passable") : "✕ " + t("blocked")) +
          (m.passOv[S.hoverCell.y * m.width + S.hoverCell.x] ? " (" + t("override") + ")" : "");
      }
      const ev = S.mode !== "pass" && S.mode !== "height" && S.mode !== "zone" && eventAt(S.hoverCell.x, S.hoverCell.y);
      if (ev) s += "  ·  " + ev.name;
    }
    if (S.mode === "map" && S.selection) s += "  ·  " + t("selection") + " " + (S.selection.x2 - S.selection.x1 + 1) + "×" + (S.selection.y2 - S.selection.y1 + 1);
    if (S.mode === "map") s += "  ·  " + t("brush") + ": " + (Assets.tiles[S.selectedTile] ? Assets.tiles[S.selectedTile].name : "?");
    $("status-text").textContent = s;
    $("zoom-ind").textContent = Math.round(((zoomHooks.now && zoomHooks.now()) || S.zoom) * 100) + "%";
  }
  let statusFlashT: any = null;
  export function flashStatus(msg: any) {
    $("status-text").textContent = msg;
    clearTimeout(statusFlashT);
    statusFlashT = setTimeout(setStatus, 2400);
  }
