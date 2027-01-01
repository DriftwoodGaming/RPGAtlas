/* RPGAtlas — src/editor/studio/piece-menu.ts
   The right-click menu of 3D pieces, on the map and in the Outline. Both open
   the same list; only "Show in Outline" and "Paste here" need the map.

   It is about the whole selection when the clicked piece is part of it, and
   otherwise about the piece (with its group). Clicking a line in another task
   opens Build first, so what was chosen is also what the Settings show.
   Copyright (C) 2026 RPGAtlas contributors — GPL-3.0-or-later (see LICENSE). */
/* eslint-disable @typescript-eslint/no-explicit-any */

import { keyCaps } from "../i18n";
import { curMap, editorState as S, t } from "../editor-state";
import { showPopupMenu } from "../modals";
import { setMode } from "../workspace";
import { renderMap } from "../map-editor/map-render";
import { BILLBOARDS, propBillboard } from "../../shared/billboard";
import { boundsOf, landed, withGroups } from "../../shared/build-edit";
import type { PickHit } from "../../shared/build-pick";
import type { MapPiece } from "../../shared/schema";
import { followGame, WAY_NAME } from "../billboard-choice";
import { pasteHere, takePicture } from "./build-tool";
import { openProperties } from "./piece-props";
import { chooseReplacement } from "./piece-swap";
import {
  copyPieces, deleteSelected, duplicateSelected, editPieces, groupSelected, landSelected, lockSelected, movable, nudgeSelected, pastePieces,
  pieces, renameSelected, replaceSelected, saveAsMine, select, selectAlike, selected, turnSelected, ungroupSelected,
} from "./pieces";
import { ST, studioChanged } from "./studio-state";

/** What the menu asks of the stage and the Outline, which know each other
 *  already (bound in stage.ts, so this file need not import either). */
export const menuHooks = {} as {
  lookAt: (x: number, y: number) => void;
  showInOutline: (p: MapPiece) => void;
  wake: () => void;
};

const pieceMode = () => S.mode === "build" || S.mode === "light";
type From = { hit: PickHit } | "outline";

/** Open the menu for `p` at a point on the screen. */
export function openPieceMenu(x: number, y: number, p: MapPiece, from: From) {
  const ids = ST.sel.has(p.id) && pieceMode() ? [...ST.sel] : [...withGroups(curMap().build, [p.id])];
  // In Ground the click may only be about the tile: choose nothing until asked.
  if (pieceMode()) { if (!ST.sel.has(p.id)) select(ids, { alone: true }); ST.tool = "select"; }
  const list = pieces().filter((q) => ids.includes(q.id)), free = list.filter((q) => !q.locked);
  const one = list.length === 1, can = free.length > 0, locked = !can;
  const act = (run: () => void) => () => {
    if (!pieceMode()) setMode("build");
    ST.tool = "select"; ST.armed = null; ST.ghost = null;
    select(ids, { alone: true });
    run();
    menuHooks.wake();
  };
  const line = (label: string, run: () => void, enabled = true, key?: string) => ({ label: t(label), key, enabled, onClick: act(run) });
  const keys = ids.map((id) => "p" + id), hidden = keys.every((k) => ST.hidden.has(k));
  const b = boundsOf(list), onMap = from !== "outline";
  const items: any[] = [];
  if (onMap && S.mode === "map") items.push({ label: t("Pick up this picture"), onClick: () => { takePicture((from as any).hit); } }, "separator");
  items.push(
    line(t("Properties…"), () => openProperties(), true, keyCaps("Enter")),
    onMap ? line(t("Show in Outline"), () => menuHooks.showInOutline(p)) : line(t("Go to it on the map"), () => menuHooks.lookAt((b.x + b.x2 - 1) / 2, (b.y + b.y2 - 1) / 2)),
    "separator",
    line(t("Cut"), () => copyPieces(true), can, keyCaps("Ctrl+X")),
    line(t("Copy"), () => copyPieces(), true, keyCaps("Ctrl+C")),
    onMap ? line(t("Paste here"), () => pasteHere((from as any).hit), !!ST.clip) : line(t("Paste"), () => pastePieces(), !!ST.clip, keyCaps("Ctrl+V")),
    line(t("Duplicate"), duplicateSelected, true, keyCaps("Ctrl+D")),
    line(t("Delete"), deleteSelected, can, keyCaps("Del")),
    "separator",
    line(t("Turn"), turnSelected, can && (free.length > 1 || (free[0].kind !== "prop" && free[0].kind !== "light")), "R"),
    line(t("Raise"), () => nudgeSelected(0, 0, 0.5), can, keyCaps("PgUp")),
    line(t("Lower"), () => nudgeSelected(0, 0, -0.5), can && boundsOf(free).z > 0, keyCaps("PgDn")),
    line(t("Move to the ground"), landSelected, can && wouldLand(free)),
  );
  const props = free.filter((q) => q.kind === "prop");
  if (props.length && props.length === free.length) {
    const now = props.every((q) => q.billboard === props[0].billboard) ? props[0].billboard || "" : null;
    const way = (v: string, label: string) => ({ label: (now === v ? "✓ " : "") + label, onClick: act(() => editPieces("Change how it is shown", () => {
      for (const q of movable()) if (q.kind === "prop") { if (v) q.billboard = v as "turn"; else delete q.billboard; }
    })) });
    items.push({ label: t("How it is shown"), submenu: [way("", followGame(propBillboard(S.proj.system))), ...BILLBOARDS.map((v) => way(v, t(WAY_NAME[v])))] });
  }
  items.push(
    "separator",
    line(t("Group"), groupSelected, list.length > 1 && !(list[0].group && list.every((q) => q.group === list[0].group)), keyCaps("Ctrl+G")),
    line(t("Ungroup"), ungroupSelected, list.some((q) => q.group), keyCaps("Ctrl+Shift+G")),
    line(locked ? t("Unlock") : t("Lock"), () => lockSelected(!locked)),
    { label: t(hidden ? "Show in the editor" : "Hide in the editor"), onClick: () => { hide(keys, !hidden); } },
    "separator",
    line(t("Select all like this"), () => selectAlike(p), pieces().length > 1),
    line(t("Rename…"), renameSelected, can),
    line(one ? t("Replace with…") : t("Replace all with…"), () => chooseReplacement((by) => replaceSelected(by)), can && list.every((q) => q.kind !== "light")),
    line(t("Save to My Pieces…"), saveAsMine),
  );
  showPopupMenu(x, y, items);
}
function wouldLand(list: MapPiece[]): boolean {
  return landed(curMap(), list.map((p) => ({ ...p })));
}
function hide(keys: string[], on: boolean) {
  for (const k of keys) if (on) ST.hidden.add(k); else ST.hidden.delete(k);
  renderMap(); menuHooks.wake(); studioChanged();
}

/** Right-click beside every piece, in Build or Light. */
export function openGroundMenu(x: number, y: number, hit: PickHit) {
  const all = pieces().filter((p) => !ST.hidden.has("p" + p.id));
  const tucked = [...ST.hidden].filter((k) => k[0] === "p" && pieces().some((p) => "p" + p.id === k));
  showPopupMenu(x, y, [
    { label: t("Paste here"), enabled: !!ST.clip, onClick: () => { pasteHere(hit); menuHooks.wake(); } },
    { label: t("Select all pieces"), key: "Ctrl+A", enabled: all.length > 0, onClick: () => select(all.map((p) => p.id)) },
    { label: t("Show hidden pieces"), enabled: tucked.length > 0, onClick: () => hide(tucked, false) },
  ]);
}

/** Properties of the selection, from the keyboard. */
export function propertiesOfSelection() { if (selected().length) openProperties(); }
