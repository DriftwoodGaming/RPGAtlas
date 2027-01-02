/* RPGAtlas — src/editor/tools/event-searcher.ts
   The Event Searcher modal: find message text or event names, or pick a switch,
   variable, item, map… and see everywhere it is used — events, common events,
   dialogues, quests and the Database (the walk is src/shared/project-refs.ts).
   Clicking a result goes there. The Database opens it on one entry through
   whereUsedButton(). setMode/refreshToolbar arrive through go-to-place.ts
   (function-only import cycle with workspace.ts; called on interaction only).
   Copyright (C) 2026 RPGAtlas contributors — GPL-3.0-or-later (see LICENSE). */
/* eslint-disable @typescript-eslint/no-explicit-any */

import { t } from "../i18n";
import { editorState as S } from "../editor-state";
import { h, field, dbOpts, switchOpts, varOpts } from "../dom";
import { modal } from "../modals";
import { walkCommands } from "../event-editor/command-list";
import { findUses, REF_LISTS, type Place, type RefKind } from "../../shared/project-refs";
import { goToPlace } from "./go-to-place";

interface Match { place: Place; hit: string; }

const kindLabel = (kind: RefKind) =>
  kind === "switch" ? t("Switch") : kind === "var" ? t("Variable") : t(REF_LISTS[kind].label);

function entryOptions(kind: RefKind): { v: number; l: string }[] {
  if (kind === "switch") return switchOpts().slice(1);
  if (kind === "var") return varOpts().slice(1);
  const list = (S.proj as any)[REF_LISTS[kind].list] || [];
  return kind === "map" || kind === "dialogue"
    ? list.map((e: any) => ({ v: e.id, l: e.id + ": " + e.name })) : dbOpts(list);
}

function searchNames(query: string): Match[] {
  const out: Match[] = [];
  for (const m of S.proj.maps)
    for (const ev of m.events)
      if ((ev.name || "").toLowerCase().includes(query))
        out.push({ place: { label: m.name + " → " + ev.name, mapId: m.id, eventId: ev.id }, hit: "(" + ev.x + "," + ev.y + ")" });
  return out;
}

function searchText(query: string): Match[] {
  const out: Match[] = [];
  const has = (s: any) => String(s || "").toLowerCase().includes(query);
  const quote = (s: any) => "“" + String(s || "").split("\n")[0].slice(0, 50) + "”";
  const inCommands = (commands: any): string | null => {
    let hit: string | null = null;
    walkCommands(commands, (c: any) => {
      if (hit) return;
      if ((c.t === "text" || c.t === "scrollText") && (has(c.text) || has(c.name))) hit = quote(c.text);
      else if (c.t === "banner" && (has(c.title) || has(c.sub))) hit = quote(has(c.title) ? c.title : c.sub);
      else if (c.t === "note" && has(c.text)) hit = quote(c.text);
      else if (c.t === "choices" && c.options.some(has)) hit = t("Choices: {list}", { list: c.options.join(" / ") });
    });
    return hit;
  };
  for (const d of S.proj.dialogues || [])
    for (const node of d.nodes || []) {
      // A hub has no options of its own — its player-facing lines are the
      // dialogue's topics, so they are searched alongside the node.
      const lines = [node.text, ...(node.options || []).map((o: any) => o.text),
        ...(node.kind === "hub" ? (d.topics || []).map((tp: any) => tp.text) : [])];
      const line = lines.find(has);
      const hit = line != null ? quote(line) : inCommands(node.commands);
      if (hit) out.push({ place: { label: t("Dialogue: {name}", { name: d.name }), dialogueId: d.id, nodeId: node.id }, hit });
    }
  for (const m of S.proj.maps)
    for (const ev of m.events)
      ev.pages.forEach((pg: any, i: number) => {
        const hit = inCommands(pg.commands);
        if (hit) out.push({ place: { label: m.name + " → " + ev.name, mapId: m.id, eventId: ev.id }, hit: t("Page {n}: {hit}", { n: i + 1, hit }) });
      });
  for (const ce of S.proj.commonEvents || []) {
    const hit = inCommands(ce.commands);
    if (hit) out.push({ place: { label: t("Common Event: {name}", { name: ce.name }), tab: t("Common Events"), entryId: ce.id }, hit });
  }
  return out;
}

/** Open the searcher, optionally already showing where one thing is used. */
export function openEventSearcher(kind?: RefKind, id?: number) {
  const results = h("div", { class: "search-results" });
  const input = h("input", { type: "text", placeholder: t("Search…"), onkeydown(e: any) { if (e.key === "Enter") run(); } });
  const entry = h("select", { class: "search-entry", onchange: () => run() });
  const kindSel = h("select", { class: "search-kind", onchange() { kindChanged(); } },
    h("option", { value: "text" }, t("Message text")),
    h("option", { value: "name" }, t("Event name")));
  const uses = h("optgroup", { label: t("Where is this used?") });
  for (const k of ["switch", "var", ...Object.keys(REF_LISTS)] as RefKind[])
    uses.appendChild(h("option", { value: k }, kindLabel(k)));
  kindSel.appendChild(uses);
  const typed = () => kindSel.value === "text" || kindSel.value === "name";

  const findField = field("Find", input), entryField = field("Which one", entry);
  const goBtn = h("button", { class: "primary", onclick: () => run() }, t("Search"));
  function kindChanged() {
    findField.style.display = goBtn.style.display = typed() ? "" : "none";
    entryField.style.display = typed() ? "none" : "";
    results.innerHTML = "";
    if (typed()) { input.focus(); return; }
    entry.innerHTML = "";
    for (const o of entryOptions(kindSel.value as RefKind)) entry.appendChild(h("option", { value: o.v }, o.l));
    run();
  }

  const note = (msg: string) => results.appendChild(h("div", { class: "search-row dim" }, msg));
  function run() {
    results.innerHTML = "";
    let matches: Match[];
    if (typed()) {
      const query = input.value.trim().toLowerCase();
      if (!query) return note(t("Enter a search term."));
      matches = kindSel.value === "name" ? searchNames(query) : searchText(query);
      if (!matches.length) return note(t("No matches."));
    } else {
      if (!entry.value) return note(t("There are none of these in your project yet."));
      matches = findUses(S.proj, kindSel.value as RefKind, Number(entry.value)).map((r) => ({ place: r.place, hit: r.what }));
      if (!matches.length) return note(t("Not used anywhere. (Plugins, and scripts that work out the number as they run, can't be checked.)"));
    }
    for (const r of matches)
      results.appendChild(h("div", { class: "search-row", onclick() { dlg.close(); goToPlace(r.place); } },
        h("b", null, r.place.label), h("span", { class: "dim" }, r.hit)));
  }

  const bar = h("div", { class: "search-bar" }, field("In", kindSel), findField, entryField, goBtn);
  const dlg = modal({ title: "Event Searcher", wide: true, content: h("div", null, bar, results) });
  if (kind) kindSel.value = kind;
  kindChanged();
  if (kind && id) { entry.value = String(id); run(); }
  setTimeout(() => (typed() ? input : entry).focus(), 50);
}

/** " It is used in 3 places." for delete confirmations; empty when unused. */
export function usedNote(kind: RefKind | undefined, id: number): string {
  if (!kind) return "";
  const n = findUses(S.proj, kind, id).length;
  return n ? (n === 1 ? t(" It is used in {n} place, which will stop working.", { n }) : t(" It is used in {n} places, which will stop working.", { n })) : "";
}
