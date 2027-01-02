/* RPGAtlas — src/editor/event-editor/command-options.ts
   What the forms of the event commands offer to choose from (heroes, events of the
   map, currencies, stats) and how a choice reads in the command list.
   Copyright (C) 2026 RPGAtlas contributors — GPL-3.0-or-later (see LICENSE). */
/* eslint-disable @typescript-eslint/no-explicit-any */

import { t as tr } from "../i18n";
import { RA, curMap, editorState as S } from "../editor-state";

// Change-actor-data family (Project Compass M2·C): the base parameters Atlas
// models (all eight since post-1.1 — Luck included), and the actor
// dropdowns. The exp/level/param/skill/state commands offer "Entire Party".
export const PARAM_OPTS = [
  { v: "mhp", l: tr("Max HP") }, { v: "mmp", l: tr("Max MP") }, { v: "atk", l: tr("Attack") },
  { v: "def", l: tr("Defense") }, { v: "mat", l: tr("M.Attack") }, { v: "mdf", l: tr("M.Defense") }, { v: "agi", l: tr("Agility") },
  { v: "luk", l: tr("Luck") },
];
export const PARAM_LABEL: Record<string, string> = { mhp: tr("Max HP"), mmp: tr("Max MP"), atk: tr("Attack"), def: tr("Defense"), mat: tr("M.Attack"), mdf: tr("M.Defense"), agi: tr("Agility"), luk: tr("Luck") };
export const actorOnlyOpts = () => S.proj.actors.map((a: any) => ({ v: a.id, l: a.name }));
export const actorPartyOpts = () => [{ v: 0, l: tr("Entire Party") }, ...actorOnlyOpts()];
export const actorLabel = (id: any) => (Number(id) === 0 ? tr("Entire Party") : (RA.byId(S.proj.actors, id) || { name: "#" + id }).name);
// Multi-currency wallet (Currency Types list). Id 1 — the list's first
// entry — is the classic gold purse; ids ≥ 2 are wallet balances. Commands
// store currencyId only when ≥ 2 so untouched projects stay byte-identical.
export const currencyOpts = () => RA.typeList(S.proj, "currencyTypes").map((t: any) => ({ v: t.id, l: t.name }));
export const currencyLabel = (id: any) => {
  const t = RA.typeList(S.proj, "currencyTypes").find((x: any) => x.id === Number(id));
  return t ? t.name : "?";
};
/** Commit helper: keep `currencyId` on the command only for wallet ids. */
export const setCurrency = (c: any, id: any) => {
  if (Number(id) > 1) c.currencyId = Number(id);
  else delete c.currencyId;
};
/** How a Set Move Route target reads in the command list. */
export const moveTargetName = (id: any) => {
  const map: any = curMap();
  const ev = ((map && map.events) || []).find((e: any) => e.id === (Number(id) || 0));
  return ev ? (ev.name || tr("Event {id}", { id: ev.id })) : tr("Event #{n}", { n: Number(id) || 0 });
};

/** The events on the map being edited, for Set Move Route's "Another
 *  Event…" target. Named events read by name; the rest by id and position,
 *  which is how the map editor labels them too. */
export const eventOpts = () => {
  const map: any = curMap();
  const events = (map && map.events) || [];
  return [{ v: 0, l: tr("(pick an event)") }].concat(
    events.map((ev: any) => ({
      v: ev.id,
      l: (ev.name ? ev.name + " (" + ev.x + "," + ev.y + ")" : tr("Event {id} ({x},{y})", { id: ev.id, x: ev.x, y: ev.y })),
    })),
  );
};


/** "3 (Coins)": the number of a variable and its name, if it has one. */
export const varName = (id: any) => id + (S.proj.system.variables[id - 1] ? " (" + S.proj.system.variables[id - 1] + ")" : "");

/** Somebody on the map: the player, the event that runs, or an event by its number.
 *  The ones in `first` come before them. */
export function whoOpts(...first: { v: any; l: string }[]): any[] {
  return [...first, { v: "player", l: tr("Player") }, { v: "this", l: tr("This Event") }, ...eventOpts().slice(1)];
}
export const whoName = (who: any): string =>
  who === "player" ? tr("Player") : who === "this" || !who ? tr("This Event") : moveTargetName(who);
