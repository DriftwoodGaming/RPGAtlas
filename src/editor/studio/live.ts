/* RPGAtlas — src/editor/studio/live.ts
   Live playtest, the editor's side: while a playtest window is open, send it the
   maps that changed, a moment after each edit. Uses the same channel as the
   Console (playtest-link.ts); src/engine/playtest-bridge.ts puts them in place.
   Copyright (C) 2026 RPGAtlas contributors — GPL-3.0-or-later (see LICENSE). */
/* eslint-disable @typescript-eslint/no-explicit-any */

import { editorState as S, t } from "../editor-state";
import { flashStatus } from "../map-editor/status";
import { sendToPlaytest } from "../playtest-link";
import { studioChanged, studioOn } from "./studio-state";

const LS_LIVE = "rpgatlas_live_playtest";
let on = (() => { try { return localStorage.getItem(LS_LIVE) !== "off"; } catch { return true; } })();
let timer: ReturnType<typeof setTimeout> | undefined;
/** What the running game was last given, by map id. Null = no game seen yet. */
let sent: Map<number, string> | null = null;
let busy = false, again = false;

export function liveOn(): boolean { return on; }
export function setLive(want: boolean) {
  on = want;
  try { localStorage.setItem(LS_LIVE, on ? "on" : "off"); } catch { /* this visit only */ }
  flashStatus(on ? t("Live playtest is on: map changes appear in the open game window.") : t("Live playtest is off: press Play to see your changes."));
  if (on) liveSoon();
  studioChanged();
}
/** A playtest starts from the saved project: that is what it knows. */
export function liveStart() {
  sent = new Map(S.proj.maps.map((m: any) => [m.id, JSON.stringify(m)]));
}
/** Something was edited (called from touch(), so keep it cheap). */
export function liveSoon() {
  if (!on || !sent || !studioOn()) return;
  clearTimeout(timer);
  timer = setTimeout(() => { void send(); }, 350);
}
async function send() {
  if (busy) { again = true; return; }
  busy = true;
  try {
    for (const m of S.proj.maps) {
      const now = JSON.stringify(m);
      if (!sent || sent.get(m.id) === now) continue;
      await sendToPlaytest({ op: "map", map: JSON.parse(now) }, 1500);
      sent.set(m.id, now);
    }
  } catch { /* the game window was closed: the next Play starts fresh */ } finally {
    busy = false;
    if (again) { again = false; liveSoon(); }
  }
}
