/* RPGAtlas — src/editor/tools/text-editor.ts
   Tools ▸ Edit Game Text…: every word of the game in one window, like a script
   to read and correct. Edits go straight into the project (and into undo); what
   counts as text is decided in game-text.ts. Typing touches only the
   row being typed in.
   Copyright (C) 2026 RPGAtlas contributors — GPL-3.0-or-later (see LICENSE). */

import { editorState as S } from "../editor-state";
import { t } from "../i18n";
import { h } from "../dom";
import { modal } from "../modals";
import { touch } from "../persistence";
import { beginEdit, commitEdit, endEdit } from "../edit-scope";
import type { ScopeSpec } from "../scoped-restore";
import { undo, undoTopLabel } from "../map-editor/history";
import { renderMap } from "../map-editor/map-render";
import { rebuildMapList } from "../map-editor/map-list";
import {
  collectText, fillIns, replaceIn, searchPattern, textStrings,
  type TextBlock, type TextEntry, type TextSection,
} from "./game-text";
import type { Place } from "../../shared/project-refs";
import { goToPlace } from "./go-to-place";

const LABEL = t("Edit Game Text");
/** Rows drawn at a time; more follow as you scroll. */
const CHUNK = 60;

let liveRefresh: null | (() => void) = null;
const redrawEditor = () => { rebuildMapList(); renderMap(); }; // map names may have changed
const scope: ScopeSpec = {
  label: LABEL,
  get: () => textStrings(S.proj),
  partial: true,
  refresh() { if (liveRefresh) liveRefresh(); else redrawEditor(); },
};

const placeButton = (p: Place) =>
  p.dialogueId != null ? t("Open dialogue") : p.tab ? t("Open in Database") : p.eventId != null ? t("Open event") : t("Go to map");

export function openTextEditor(): void {
  let sections: TextSection[] = [];
  let current = ""; // a section's id, or "" for all of them
  let showUnsure = false;
  /** What each text said when the window opened, for the mark and "Put back". */
  const atOpen = new Map<string, string>();
  const rows = new Map<TextEntry, () => void>();

  // ---- finding ----
  const search = h("input", { type: "search", class: "gt-search", placeholder: t("Find words anywhere in the game…"), "aria-label": t("Find"), spellcheck: "false", oninput: () => soon() });
  const by = h("input", { type: "text", class: "gt-by", placeholder: t("Replace with…"), "aria-label": t("Replace with…"), spellcheck: "false" });
  const capitals = h("input", { type: "checkbox", onchange: () => draw() });
  const words = h("input", { type: "checkbox", onchange: () => draw() });
  const replaceBtn = h("button", { onclick: () => replaceAll() }, t("Replace All"));
  const said = h("span", { class: "gt-said", role: "status" });
  const nav = h("div", { class: "gt-nav", role: "navigation", "aria-label": t("Parts of the game") });
  const list = h("div", { class: "gt-list", onscroll: () => more() });

  let timer: ReturnType<typeof setTimeout> | undefined;
  const soon = () => { clearTimeout(timer); timer = setTimeout(() => { current = ""; draw(); }, 150); };
  const pattern = () => searchPattern({ text: search.value, capitals: capitals.checked, words: words.checked });
  const hits = (e: TextEntry, find: RegExp | null) => !find || e.value.search(find) >= 0;
  const entriesOf = (s: TextSection) => s.blocks.flatMap((b) => b.entries);

  function reload() {
    sections = collectText(S.proj);
    for (const s of sections) for (const e of entriesOf(s)) if (!atOpen.has(e.id)) atOpen.set(e.id, e.value);
  }

  // ---- drawing ----
  let waiting: { section: TextSection; block: TextBlock; entries: TextEntry[] }[] = [];
  let lastSection: TextSection | null = null;
  function draw(keepPlace = false) {
    clearTimeout(timer);
    const top = list.scrollTop, find = pattern();
    const shown = (s: TextSection) => entriesOf(s).filter((e) => (showUnsure || !e.unsure) && hits(e, find)).length;
    if (!sections.some((s) => s.id === current)) current = "";

    nav.innerHTML = "";
    const button = (id: string, title: string, n: number) => nav.appendChild(h("button", {
      class: id === current ? "sel" : "", "data-section": id, "aria-current": id === current ? "true" : null,
      onclick() { current = id; draw(); },
    }, h("span", null, title), h("span", { class: "gt-count" }, String(n))));
    const counts = sections.map(shown);
    button("", find ? t("Everything found") : t("All text"), counts.reduce((a, b) => a + b, 0));
    let group = "";
    sections.forEach((s, i) => {
      if (!counts[i] && s.id !== current) return;
      if (s.group !== group) nav.appendChild(h("div", { class: "gt-group" }, group = s.group));
      button(s.id, s.title, counts[i]);
    });

    list.innerHTML = "";
    rows.clear();
    lastSection = null;
    let hidden = 0, total = 0;
    waiting = [];
    for (const section of sections) {
      if (current && section.id !== current) continue;
      for (const block of section.blocks) {
        const found = block.entries.filter((e) => hits(e, find));
        const entries = found.filter((e) => showUnsure || !e.unsure);
        hidden += found.length - entries.length;
        total += entries.length;
        if (entries.length) waiting.push({ section, block, entries });
      }
    }
    if (!total) list.appendChild(h("p", { class: "gt-none" }, find ? t("Nothing in the game says “{text}”.", { text: search.value }) : t("There is no text here yet.")));
    if (hidden) waiting.push({ section: sections[0], block: { title: "", entries: [] }, entries: [] });
    unsureNote = hidden ? h("p", { class: "gt-none" }, t("More words found in scripts: {n}. They may be names the code needs.", { n: hidden }) + " ",
      h("button", { class: "mini", onclick() { showUnsure = true; draw(true); } }, t("Show them too"))) : null;
    replaceBtn.disabled = !find || !total;
    more();
    if (!keepPlace) list.scrollTop = 0;
    else while (list.scrollTop < top && waiting.length) { more(true); list.scrollTop = top; }
  }
  let unsureNote: HTMLElement | null = null;

  /** Adds the next rows when the end of the list comes near. */
  function more(force = false) {
    while (waiting.length && (force || list.scrollHeight - list.scrollTop - list.clientHeight < 900)) {
      force = false;
      for (let n = 0; n < CHUNK && waiting.length;) {
        const { section, block, entries } = waiting.shift()!;
        if (!entries.length) { if (unsureNote) list.appendChild(unsureNote); continue; }
        if (section !== lastSection) list.appendChild(h("h3", { class: "gt-section" }, section.title));
        lastSection = section;
        list.appendChild(h("div", { class: "gt-block" }, h("span", null, block.title),
          block.place ? h("button", { class: "mini", onclick() { dlg.close(); goToPlace(block.place!); } }, placeButton(block.place)) : null));
        for (const e of entries) list.appendChild(rowOf(e));
        n += entries.length;
      }
    }
  }

  function rowOf(e: TextEntry): HTMLElement {
    const others = e.same.filter((x) => x !== e);
    const was = atOpen.get(e.id) ?? e.value, need = fillIns(was);
    // The same line is often said on several maps: keep the copies alike.
    const together = h("input", { type: "checkbox", ...(others.length && !e.oneLine ? { checked: "" } : {}) });
    const warning = h("div", { class: "gt-warn", role: "status" });
    const back = h("button", { class: "mini gt-back", title: t("Was: {text}", { text: was }), onclick() { change(was); show(); } }, t("Put back"));
    const box = h("textarea", {
      rows: 1, spellcheck: "true", "aria-label": (e.speaker ? e.speaker + ", " : "") + e.label, maxlength: e.max,
      oninput() {
        if (e.oneLine && /[\r\n]/.test(box.value)) box.value = box.value.replace(/\s*[\r\n]+\s*/g, " ");
        change(box.value);
        mark();
      },
      onkeydown(ev: KeyboardEvent) {
        if (ev.key !== "Enter" || !e.oneLine || ev.isComposing) return;
        ev.preventDefault(); // on to the next box
        const all = [...list.querySelectorAll("textarea")] as HTMLTextAreaElement[];
        all[all.indexOf(box) + 1]?.focus();
      },
    });
    const row = h("div", { class: "gt-row" + (e.speaker ? " gt-line" : ""), style: "--depth:" + Math.min(e.depth, 5) },
      h("div", { class: "gt-who" }, e.speaker || e.label),
      h("div", { class: "gt-what" }, box, warning,
        others.length ? h("label", { class: "gt-same" }, together, t("Change it in all {n} places that say this", { n: e.same.length })) : null),
      back);

    function change(value: string) {
      // A copy that was given words of its own keeps them.
      const before = e.value, alike = others.filter((x) => x.value === before || x.value === x.original);
      for (const x of together.checked ? [e, ...alike] : [e]) {
        x.set(value);
        if (x !== e) rows.get(x)?.();
      }
      touch();
    }
    function mark() {
      row.classList.toggle("changed", e.value !== was);
      const lost = need.filter((code) => !e.value.includes(code));
      warning.textContent = lost.length ? t("Missing: {codes}. The game fills this in, so put it back unless you want to leave it out.", { codes: lost.join(" ") }) : "";
    }
    const show = () => { box.value = e.value; mark(); };
    rows.set(e, show);
    show();
    return row;
  }

  // ---- changing many, and taking it back ----
  function replaceAll() {
    const find = pattern();
    if (!find) return;
    commitEdit(); // a step of its own in undo
    let n = 0;
    for (const s of sections) {
      if (current && s.id !== current) continue;
      for (const e of entriesOf(s)) {
        if (e.unsure && !showUnsure) continue;
        const next = replaceIn(e.value, find, by.value).slice(0, e.max);
        if (next !== e.value) { e.set(next); n++; }
      }
    }
    if (n) touch();
    commitEdit();
    said.textContent = n ? t("Texts changed: {n}", { n }) : t("Nothing was changed.");
    if (!n) return;
    if (by.value) search.value = by.value; // show what it says now
    reload();
    draw();
  }
  function takeBack() {
    commitEdit();
    if (undoTopLabel() !== LABEL) { said.textContent = t("There is no text change to undo."); return; }
    undo(); // comes back through liveRefresh
    said.textContent = t("Undone.");
  }

  const check = (box: HTMLElement, label: string) => h("label", { class: "gt-tick" }, box, label);
  const content = h("div", { class: "gt", onkeydown(e: KeyboardEvent) {
    if ((e.ctrlKey || e.metaKey) && e.code === "KeyF") { e.preventDefault(); e.stopPropagation(); search.focus(); search.select(); }
  } },
  h("div", { class: "gt-bar" }, search, by, replaceBtn, check(capitals, t("Same capitals")), check(words, t("Whole words")), said),
  nav, list);
  const dlg = modal({
    title: "Edit Game Text", class: "gt-modal", content, dismissable: false,
    footer: h("div", { class: "modal-btns gt-foot" },
      h("span", { class: "dim" }, t("Changes are saved as you type. Leave {words in braces} and codes like \\c[2] as they are: the game fills them in.")),
      h("button", { onclick: takeBack }, t("Undo")),
      h("button", { class: "primary", onclick: () => dlg.close() }, t("Done"))),
    onClose() { clearTimeout(timer); liveRefresh = null; endEdit(); redrawEditor(); },
  });
  beginEdit(scope);
  liveRefresh = () => { reload(); draw(true); };
  reload();
  draw();
  setTimeout(() => search.focus(), 50);
}
