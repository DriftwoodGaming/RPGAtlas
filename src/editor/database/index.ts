/* RPGAtlas — src/editor/database/index.ts
   The Database modal shell: the left vertical tab rail (.dbtabs-vert) and the
   tab list (dbTabs). Each tab's builder lives in its own module; this file
   assembles them and owns the modal open/close (rebuilding the map list &
   re-rendering the map on close, since edits can change names/graphics).
   Verbatim move from the editor monolith (Phase 1 Stage C, Package 3):
   logic unchanged, closure vars routed through editor-state.ts.
   Copyright (C) 2026 RPGAtlas contributors — GPL-3.0-or-later (see LICENSE). */
/* eslint-disable @typescript-eslint/no-explicit-any */

import { t as tr } from "../i18n";
import { RA, editorState as S } from "../editor-state";
import { h } from "../dom";
import { modal } from "../modals";
import { renderMap } from "../map-editor/map-render";
import { rebuildMapList } from "../map-editor/map-list";
import { beginEdit, endEdit } from "../edit-scope";
import type { ScopeSpec } from "../scoped-restore";
import { systemTab, controlsTab } from "./system-tab";
import { actorsTab, classesTab, skillsTab } from "./battler-tabs";
import { enemiesTab } from "./enemies-tab";
import { statesTab } from "./states-tab";
import { itemsTab, weaponsTab, armorsTab, troopsTab, commonEventsTab } from "./item-tabs";
import { questsTab } from "./quests-tab";
import { animationsTab } from "./animations-tab";
import { tilesetTab } from "./tilesets-tab";
import { typesTab, nameListTab } from "./types-tab";
import { selectEntryOnOpen } from "./shared";
import { multiplayerTab } from "./multiplayer-tab";
import { partsTab } from "./parts-tab";
import { valuesTab } from "./values-tab";

function dbTabs() {
  return [
    { label: tr("System"), build: systemTab },
    { label: tr("Controls"), build: controlsTab },
    { label: tr("Actors"), build: actorsTab },
    { label: tr("Classes"), build: classesTab },
    { label: tr("Skills"), build: skillsTab },
    { label: tr("Items"), build: itemsTab },
    { label: tr("Weapons"), build: weaponsTab },
    { label: tr("Armors"), build: armorsTab },
    { label: tr("Prefixes & Suffixes"), build: partsTab },
    { label: tr("Enemies"), build: enemiesTab },
    { label: tr("Troops"), build: troopsTab },
    { label: tr("Animations"), build: animationsTab },
    { label: tr("Common Events"), build: commonEventsTab },
    { label: tr("Quests"), build: questsTab },
    { label: tr("States"), build: statesTab },
    { label: tr("Tilesets"), build: () => tilesetTab() },
    { label: tr("Types"), build: () => typesTab() },
    { label: tr("Custom Values"), build: valuesTab },
    { label: tr("Multiplayer"), build: multiplayerTab },
    { label: tr("Switches"), build: () => nameListTab("switches", "S", RA.MAX_SWITCHES) },
    { label: tr("Variables"), build: () => nameListTab("variables", "V", RA.MAX_VARIABLES) },
  ];
}

// Unified undo (Stage F): while the Database is open, one edit scope covers
// the whole project document except its maps — every tab writes somewhere
// under it (actors/items/system/quests/tilesets/…), so a single scope catches
// bound-input edits AND structural ops (New/Delete/Bulk/Paste) uniformly.
// The scope object is shared across opens so old undo entries route their UI
// refresh to whichever Database dialog is open now (or the map chrome if none).
let liveDbRefresh: null | (() => void) = null;
const dbScope: ScopeSpec = {
  label: tr("Database edit"),
  get: () => S.proj,
  skip: ["maps"],
  refresh() {
    if (liveDbRefresh) liveDbRefresh();
    else { rebuildMapList(); renderMap(); } // names/tilesets may draw differently
  },
};

let closeOpen: null | (() => void) = null;
/** Close the Database if it is open (before jumping somewhere else). */
export function closeDatabase() {
  if (closeOpen) closeOpen();
}

/** Open the Database, optionally on a tab (by its English caption) and one of its entries. */
export function openDatabase(tab?: string, entryId?: number) {
  const tabs = dbTabs();
  const tabBar = h("div", { class: "dbtabs-vert" });
  const body = h("div", { class: "dbbody" });
  let cur = 0;
  function show(i: any) {
    const moved = cur !== i;
    cur = i;
    tabBar.querySelectorAll("button").forEach((b: any, bi: any) => b.classList.toggle("sel", bi === i));
    body.innerHTML = "";
    body.appendChild(tabs[i].build());
    if (moved) body.scrollTop = 0; // a new tab starts at its top; undo keeps your place
  }
  tabs.forEach((t, i) => tabBar.appendChild(h("button", { onclick: () => show(i) }, t.label)));
  const content = h("div", { class: "dbwrap" }, tabBar, body);
  const dlg = modal({ title: "Database", content, wide: true, class: "roomy db-modal", dismissable: false,
    onClose() { liveDbRefresh = null; closeOpen = null; endEdit(); },
    buttons: [{ label: "Close", primary: true, onClick(c: any) { c(); rebuildMapList(); renderMap(); } }] });
  liveDbRefresh = () => show(cur); // undo/redo while open rebuilds the current tab
  closeOpen = () => { dlg.close(); rebuildMapList(); renderMap(); };
  if (entryId != null) selectEntryOnOpen(entryId);
  show(Math.max(0, tabs.findIndex((x) => x.label === tab || x.label === tr(tab))));
  beginEdit(dbScope);
}
