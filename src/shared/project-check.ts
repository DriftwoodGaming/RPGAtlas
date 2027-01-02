/* RPGAtlas — src/shared/project-check.ts
   Check My Project: looks for things that will go wrong in play — a door to a
   map that was deleted, a page waiting for a switch nothing turns on — and says
   so in plain words. "problem" is certainly broken; "tip" is probably a mistake.
   Pure data in, data out. GPL-3.0-or-later (see LICENSE). */

/* eslint-disable @typescript-eslint/no-explicit-any */

import { say } from "./words.js";
import {
  collectRefs, eachCommandList, REF_LISTS, walkCommandTree, type Place, type RefKind,
} from "./project-refs.js";

export interface Finding {
  level: "problem" | "tip";
  text: string;
  place: Place;
}

const arr = (v: any): any[] => (Array.isArray(v) ? v : []);

/** Commands that can't end an Autorun page: they show, play or move things but
 *  change nothing a page condition looks at. Anything not listed (plugin
 *  commands included) gets the benefit of the doubt. */
const CHANGES_NOTHING = new Set([
  "text", "choices", "if", "loop", "breakLoop", "label", "jump", "wait", "scrollText",
  "se", "music", "bgs", "me", "saveBgm", "resumeBgm", "stopSe", "jingle",
  "cameraZoom", "shake", "weather", "playAnim", "flash", "battleback", "parallax",
  "showPic", "movePic", "rotatePic", "tintPic", "erasePic", "tint", "scrollMap", "balloon", "openEvent",
  "heal", "transparency", "access", "followers", "windowTone", "save",
  "fadeOut", "fadeIn", "bars", "banner", "camera", "hud", "waitKey", "waitMove", "face", "eventPlace", "exitEvent", "note",
  "changeMp", "partyLead", "openMenu", "autosave", "fadeAudio", "battleMusic",
]);

export function checkProject(p: any): Finding[] {
  const out: Finding[] = [];
  const seen = new Set<string>();
  const report = (level: Finding["level"], text: string, place: Place) => {
    const key = text + "|" + place.label + "|" + place.eventId;
    if (seen.has(key)) return;
    seen.add(key);
    out.push({ level, text, place });
  };
  const maps = new Map<number, any>(arr(p.maps).map((m) => [Number(m.id), m]));
  const system: Place = { label: say("System"), tab: "System" };
  const sys = p.system || {};
  const outside = (m: any, x: any, y: any) =>
    !(Number(x) >= 0 && Number(y) >= 0 && Number(x) < m.width && Number(y) < m.height);

  // ---- things that point at nothing ----
  const refs = collectRefs(p);
  const known = {} as Record<string, Set<number>>;
  for (const kind in REF_LISTS)
    known[kind] = new Set(arr(p[REF_LISTS[kind as keyof typeof REF_LISTS].list]).map((e) => Number(e.id)));
  for (const r of refs) {
    if (r.kind === "switch" || r.kind === "var" || known[r.kind].has(r.id)) continue;
    report("problem", say("{what}: {kind} {id} doesn't exist. It may have been deleted.", { what: r.what, kind: say(REF_LISTS[r.kind].label), id: r.id }), r.place);
  }

  // ---- the start of the game ----
  const start = maps.get(Number(sys.startMapId));
  if (!start && !Number(sys.startMapId)) report("problem", say("The game has no start position."), system);
  if (start && outside(start, sys.startX, sys.startY))
    report("problem", say("The start position is outside “{map}”.", { map: start.name }), { label: start.name, mapId: start.id });
  if (!arr(sys.party).length) report("tip", say("The starting party is empty, so the game begins with no heroes."), system);

  // ---- places outside their map ----
  const target = (t: any, what: string, place: Place) => {
    const m = t && maps.get(Number(t.mapId));
    if (m && outside(m, t.x, t.y))
      report("problem", say("{what} sends the player to ({x},{y}), which is outside “{map}” ({size}).", { what, x: t.x, y: t.y, map: m.name, size: m.width + "×" + m.height }), place);
  };
  for (const m of maps.values()) {
    for (const ev of arr(m.events))
      if (outside(m, ev.x, ev.y))
        report("problem", say("This event is outside the map, at ({x},{y}).", { x: ev.x, y: ev.y }), { label: m.name + " → " + ev.name, mapId: m.id, eventId: ev.id });
    for (const z of arr(m.zones))
      if (z.kind === "transfer") target(z.transfer, say("The transfer zone"), { label: m.name + " → " + (z.name || say("Zone {n}", { n: z.id })), mapId: m.id });
  }

  // ---- enemies fought right on the map ----
  for (const m of maps.values()) for (const ev of arr(m.events)) arr(ev.pages).forEach((page: any) => {
    const c = page.combat, place: Place = { label: m.name + " → " + ev.name, mapId: m.id, eventId: ev.id };
    if (!c || !c.enabled) return;
    if (!Number(c.enemyId)) report("problem", say("This is an enemy on the map, but nobody has been chosen yet."), place);
    if (!page.charset) report("tip", say("This enemy on the map has no picture, so the player can't see it."), place);
    if (c.defeatSelfSwitch && !arr(ev.pages).some((other: any) => other !== page && other.cond && other.cond.selfSw === c.defeatSelfSwitch))
      report("tip", say("When this enemy is beaten, Self-Switch {name} goes ON, but no page of the event waits for it. The enemy will be back on the next visit.", { name: c.defeatSelfSwitch }), place);
  });

  // ---- command lists ----
  /** A script or plugin command can do anything, so stay quiet about what's missing. */
  let scripted = arr(p.plugins).some((pl) => pl && pl.on && !pl.builtin);
  eachCommandList(p, (commands, place, page) => {
    let canEnd = false;
    walkCommandTree(commands, (c) => {
      if (c.t === "transfer") target(c, say("Transfer Player"), place);
      if (c.t === "script" && /switches|vars|setSwitch|setVar/.test(String(c.code))) scripted = true;
      if (!CHANGES_NOTHING.has(c.t)) canEnd = true;
    });
    if (page && page.trigger === "auto" && commands.length && !canEnd)
      report("tip", say("This Autorun event never ends, so the player won't be able to move. Finish it with a Self-Switch, or Erase Event."), place);
  });

  for (const tr of arr(p.troops))
    if (!arr(tr.enemies).length && refs.some((r) => r.kind === "troop" && r.id === Number(tr.id)))
      report("tip", say("This troop is used in a battle but has no enemies in it."), { label: say("Troop") + ": " + tr.name, tab: "Troops", entryId: tr.id });

  // ---- waiting for something that never happens ----
  if (!scripted) {
    const named = (kind: RefKind, id: number) => {
      const name = arr(kind === "switch" ? sys.switches : sys.variables)[id - 1];
      return (kind === "switch" ? say("Switch") : say("Variable")) + " " + id + (name ? " (" + name + ")" : "");
    };
    const written = new Set(refs.filter((r) => r.writes).map((r) => r.kind + r.id));
    for (const r of refs)
      if (r.waits && !written.has(r.kind + r.id))
        report("tip", r.kind === "switch"
          ? say("{what}: waits for {name}, but nothing in the game ever turns it on.", { what: r.what, name: named(r.kind, r.id) })
          : say("{what}: waits for {name}, but nothing in the game ever changes it.", { what: r.what, name: named(r.kind, r.id) }), r.place);
  }
  return out.sort((a, b) => Number(a.level === "tip") - Number(b.level === "tip"));
}
