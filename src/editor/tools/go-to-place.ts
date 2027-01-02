/* RPGAtlas — src/editor/tools/go-to-place.ts
   Take the author to a Place from src/shared/project-refs.ts: open the event on
   its map, the dialogue at its node, or the Database at its entry. Shared by the
   Event Searcher, Check My Project and the Console's "validate".
   Copyright (C) 2026 RPGAtlas contributors — GPL-3.0-or-later (see LICENSE). */
/* eslint-disable @typescript-eslint/no-explicit-any */

import { TILE, editorState as S } from "../editor-state";
import { $ } from "../dom";
import { renderMap } from "../map-editor/map-render";
import { rebuildMapList } from "../map-editor/map-list";
import { openEventEditor } from "../event-editor/event-editor";
import { closeDatabase, openDatabase } from "../database";
import { setMode, refreshToolbar } from "../workspace";
import { openDialogueWorkspace } from "./dialogue-workspace";
import type { Place } from "../../shared/project-refs";

export function canGoTo(place: Place): boolean {
  return place.mapId != null || place.dialogueId != null || !!place.tab;
}

/** `cmd`: a command of that page, to be selected in the event's list. */
export function goToPlace(place: Place, cmd?: any): void {
  closeDatabase(); // its edit scope must end before another editor opens one
  if (place.dialogueId != null) return openDialogueWorkspace(place.dialogueId, place.nodeId);
  if (place.tab) return openDatabase(place.tab, place.entryId);
  const map = S.proj.maps.find((m: any) => m.id === place.mapId);
  if (!map) return;
  const ev: any = place.eventId == null ? null : map.events.find((e: any) => e.id === place.eventId);
  S.curMapId = map.id;
  if (ev) setMode("event");
  S.selectedEvent = ev || null;
  rebuildMapList(); renderMap(); refreshToolbar();
  if (!ev) return;
  const sc = $("mapscroll");
  sc.scrollLeft = ev.x * TILE * S.zoom - sc.clientWidth / 2;
  sc.scrollTop = ev.y * TILE * S.zoom - sc.clientHeight / 2;
  openEventEditor(ev, undefined, { page: place.page, cmd });
}
