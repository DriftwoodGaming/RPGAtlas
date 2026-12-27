/* RPGAtlas — src/editor/studio/commands.ts
   Atlas Studio's commands, so its rail, menus, keys and the command palette all
   drive one table (the ACT registry in workspace.ts), like every other command.
   Copyright (C) 2026 RPGAtlas contributors — GPL-3.0-or-later (see LICENSE). */
/* eslint-disable @typescript-eslint/no-explicit-any */

import { curMap, editorState as S, t } from "../editor-state";
import { registerCommand, setMode } from "../workspace";
import type { KeyBinding } from "../keymap";
import { isPanelVisible, togglePanel } from "../dock/dock";
import { deleteSelectedEvent } from "../map-editor/painting";
import { flashStatus } from "../map-editor/status";
import { cancelZoneDraft } from "../advanced/adv-zone-draw";
import { advState } from "../advanced/adv-state";
import { flipBrushH, flipBrushV, rotateBrush } from "../advanced/adv-transform";
import { cancelDrag, dragging } from "./build-tool";
import { openHeightPicture } from "./height-image";
import { showInOutline } from "./outline";
import { propertiesOfSelection } from "./piece-menu";
import {
  copyPieces, deleteSelected, disarm, duplicateSelected, groupSelected, landSelected, nudgeSelected, pastePieces, pickLamp, saveAsMine, select, selected, turnSelected, ungroupSelected,
} from "./pieces";
import { fitView, in3d, panBy, setView, wake } from "./stage";
import { ST, studioChanged, studioOn, type BuildTool } from "./studio-state";
import { bringForward } from "./library";
import { liveOn, setLive } from "./live";
import { switchUi } from "./switch-ui";

const pieceMode = () => S.mode === "build" || S.mode === "light";
const building = () => studioOn() && pieceMode();
const anything = () => building() && (ST.sel.size > 0 || ST.lamp >= 0);

/** Pick up a build tool, opening the Build task first if need be. */
function useTool(tool: BuildTool) {
  if (!pieceMode() || (S.mode === "light" && (tool === "place" || tool === "paint"))) setMode("build");
  if (tool === "place" && !ST.armed) {
    if (ST.libTab !== "blocks") bringForward("blocks");
    flashStatus(t("Choose a block, roof or prop in the Library, then click the map."));
  }
  // After setMode's own tidying up.
  queueMicrotask(() => { if (tool !== "place") ST.armed = null; ST.tool = tool; ST.ghost = null; if (tool === "paint" && ST.libTab !== "tiles") bringForward("tiles"); wake(); studioChanged(); });
}

export function registerStudioCommands() {
  const cmd = (id: string, def: any) => registerCommand(id, { studio: true, enabled: studioOn, ...def });
  cmd("mode-build", { label: "Build", icon: "build", tip: "Build — place blocks, slopes, roofs, fences and props", active: () => S.mode === "build", run: () => setMode("build") });
  cmd("mode-light", { label: "Light", icon: "light", tip: "Light — moods, time of day and lamps", active: () => S.mode === "light", run: () => setMode("light") });
  cmd("mode-zone", { label: "Zones", icon: "zone", tip: "Zones — draw areas for monsters, weather, sounds and more", active: () => S.mode === "zone", run: () => setMode("zone") });
  cmd("build-select", { label: "Select Pieces", key: "V", tip: "Click a piece to select it, drag to move it. Shift+click adds more.", active: () => pieceMode() && ST.tool === "select", run: () => useTool("select") });
  cmd("build-place", { label: "Place Pieces", key: "B", tip: "Place the piece chosen in the Library", active: () => pieceMode() && ST.tool === "place" && S.mode === "build", run: () => useTool("place") });
  cmd("build-paint", { label: "Paint Pieces", key: "N", tip: "Paint tiles onto the sides of blocks and roofs", active: () => pieceMode() && ST.tool === "paint", run: () => useTool("paint") });
  cmd("build-erase", { label: "Erase Pieces", key: "E", tip: "Click a piece to remove it", active: () => pieceMode() && ST.tool === "erase", run: () => useTool("erase") });
  cmd("light-lamp", { label: "Add a Lamp", tip: "Place a lamp: click the ground, a wall or a roof", active: () => S.mode === "light" && !!ST.armed,
    run() { if (S.mode !== "light") setMode("light"); queueMicrotask(pickLamp); } });
  cmd("build-turn", { label: "Turn Piece", key: "R", enabled: () => building() && (!!ST.armed || ST.sel.size > 0), run: turnSelected });
  cmd("build-raise", { label: "Raise Piece", key: "PgUp", enabled: () => building() && ST.sel.size > 0, run: () => nudgeSelected(0, 0, 0.5) });
  cmd("build-lower", { label: "Lower Piece", key: "PgDn", enabled: () => building() && ST.sel.size > 0, run: () => nudgeSelected(0, 0, -0.5) });
  cmd("build-duplicate", { label: "Duplicate Piece", key: "Ctrl+D", enabled: () => building() && ST.sel.size > 0, run: duplicateSelected });
  cmd("build-delete", { label: "Delete Piece", key: "Del", enabled: anything, run: deleteSelected });
  cmd("build-properties", { label: "Piece Properties…", key: "Enter", tip: "Everything about the selected pieces in one window", enabled: () => building() && ST.sel.size > 0, run: propertiesOfSelection });
  cmd("build-outline", { label: "Show Piece in Outline", tip: "Find the selected piece in the list of everything on this map", enabled: () => building() && ST.sel.size > 0, run: () => { const p = selected()[0]; if (p) showInOutline(p); } });
  cmd("build-land", { label: "Move Piece to the Ground", tip: "Set it down on whatever is under it", enabled: () => building() && ST.sel.size > 0, run: landSelected });
  cmd("build-group", { label: "Group Pieces", key: "Ctrl+G", enabled: () => building() && ST.sel.size > 1, run: groupSelected });
  cmd("build-ungroup", { label: "Ungroup Pieces", key: "Ctrl+Shift+G", enabled: () => building() && selected().some((p) => p.group), run: ungroupSelected });
  cmd("build-save", { label: "Save to My Pieces…", enabled: () => building() && ST.sel.size > 0, run: saveAsMine });
  cmd("build-stop", { label: "Put Piece Away", key: "Esc", enabled: () => building() && !!ST.armed, run: disarm });
  cmd("build-height-picture", { label: "Hills from a Picture…", tip: "Turn a black-and-white picture into hills: light is high, dark is low", run: openHeightPicture });
  cmd("event-delete", { label: "Delete Event", key: "Del", enabled: () => studioOn() && S.mode === "event" && !!S.selectedEvent, run: deleteSelectedEvent });
  cmd("view-flat", { label: "Flat View", tip: "See the map from straight above", active: () => studioOn() && !in3d(), run: () => setView("flat") });
  cmd("view-3d", { label: "3D View", key: "F2", tip: "See the map in 3D", active: in3d, run: () => setView("3d") });
  cmd("view-grid", { label: "Tile Grid", active: () => ST.grid, run() { ST.grid = !ST.grid; wake(); studioChanged(); } });
  cmd("panel-library", { label: "Library Panel", tip: "Show or hide the Library", active: () => isPanelVisible("library"), run: () => togglePanel("library") });
  cmd("panel-outline", { label: "Outline Panel", tip: "Show or hide the list of everything on this map", active: () => isPanelVisible("outline"), run: () => togglePanel("outline") });
  cmd("panel-settings", { label: "Settings Panel", tip: "Show or hide the settings of what is selected", active: () => isPanelVisible("settings"), run: () => togglePanel("settings") });
  cmd("live-playtest", { label: "Live Playtest", icon: "live", tip: "While the game window is open, map changes appear in it at once", active: liveOn, run: () => setLive(!liveOn()) });
  registerCommand("ui-switch", {
    label: "Classic Editor Layout", tip: "Switch between Atlas Studio and the classic editor. Your project stays the same.",
    active: () => !studioOn(), run: () => switchUi(studioOn() ? "classic" : "studio"),
  });
}

/** Esc, one step at a time: stop the drag, put the piece away, let go. */
function backOut(): void {
  if (dragging()) cancelDrag();
  else if (ST.armed) disarm();
  else if (ST.tool !== "select") { ST.tool = "select"; studioChanged(); }
  else select([]);
  wake();
}
const go = (fn: () => void) => () => { fn(); wake(); };
const step = (x: number, y: number) => () => { if (ST.sel.size) nudgeSelected(x, y, 0); else panBy(x * 80, y * 80); wake(); };
const inStudio3d = () => studioOn() && in3d();

/** Studio's keys. They come first in the editor's key table (boot.ts); each one
 *  only answers while Studio is on and its task is open. */
export const STUDIO_KEYS: KeyBinding[] = [
  { codes: ["Escape"], when: () => building() && (!!dragging() || !!ST.armed || ST.tool !== "select" || ST.sel.size > 0 || ST.lamp >= 0), run: backOut },
  { codes: ["Escape"], when: () => studioOn() && (!!ST.quick || !!advState.placingStamp || !!advState.polyPts), run: go(() => { ST.quick = null; advState.placingStamp = null; cancelZoneDraft(); studioChanged(); }) },
  { codes: ["KeyD"], ctrl: true, when: building, preventDefault: true, run: go(duplicateSelected) },
  { codes: ["KeyG"], ctrl: true, shift: true, when: building, preventDefault: true, run: go(ungroupSelected) },
  { codes: ["KeyG"], ctrl: true, when: building, preventDefault: true, run: go(groupSelected) },
  { codes: ["KeyC"], ctrl: true, when: building, preventDefault: true, run: () => { copyPieces(); } },
  { codes: ["KeyX"], ctrl: true, when: building, preventDefault: true, run: () => { copyPieces(true); } },
  { codes: ["KeyV"], ctrl: true, when: building, preventDefault: true, run: () => { pastePieces(); } },
  { codes: ["KeyA"], ctrl: true, when: building, preventDefault: true, run: () => { const b = curMap().build; if (b) select(b.pieces.map((p: any) => p.id)); } },
  // A button reached with the keyboard keeps its own Enter.
  { codes: ["Enter", "NumpadEnter"], ctrl: false, when: () => building() && ST.sel.size > 0 && !ST.armed && !(document.activeElement instanceof HTMLButtonElement), preventDefault: true, run: propertiesOfSelection },
  { codes: ["KeyV"], ctrl: false, when: building, run: () => useTool("select") },
  { codes: ["KeyB"], ctrl: false, when: building, run: () => useTool("place") },
  { codes: ["KeyN"], ctrl: false, when: building, run: () => useTool("paint") },
  { codes: ["KeyE"], ctrl: false, when: building, run: () => useTool("erase") },
  { codes: ["KeyR"], ctrl: false, when: building, run: go(turnSelected) },
  { codes: ["Delete", "Backspace"], when: building, preventDefault: true, run: go(deleteSelected) },
  { codes: ["PageUp"], when: building, preventDefault: true, run: go(() => nudgeSelected(0, 0, 0.5)) },
  { codes: ["PageDown"], when: building, preventDefault: true, run: go(() => nudgeSelected(0, 0, -0.5)) },
  { codes: ["ArrowLeft"], ctrl: false, when: () => building() && ST.sel.size > 0 || inStudio3d(), preventDefault: true, run: step(-1, 0) },
  { codes: ["ArrowRight"], ctrl: false, when: () => building() && ST.sel.size > 0 || inStudio3d(), preventDefault: true, run: step(1, 0) },
  { codes: ["ArrowUp"], ctrl: false, when: () => building() && ST.sel.size > 0 || inStudio3d(), preventDefault: true, run: step(0, -1) },
  { codes: ["ArrowDown"], ctrl: false, when: () => building() && ST.sel.size > 0 || inStudio3d(), preventDefault: true, run: step(0, 1) },
  { codes: ["Home"], when: inStudio3d, preventDefault: true, run: () => { fitView(); } },
  // Turning the brush in Ground, with Shift so the drawing tools keep X, Y, R.
  { codes: ["KeyX"], ctrl: false, shift: true, when: () => studioOn() && S.mode === "map", run: flipBrushH },
  { codes: ["KeyY"], ctrl: false, shift: true, when: () => studioOn() && S.mode === "map", run: flipBrushV },
  { codes: ["KeyR"], ctrl: false, shift: true, when: () => studioOn() && S.mode === "map", run: rotateBrush },
];
