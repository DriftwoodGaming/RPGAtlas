/* RPGAtlas — src/editor/tools/text-editor.ts
   Tools ▸ Edit Game Text…: every word of the game in one window, like a script
   to read, correct and write on. Edits go straight into the project (and into
   undo); what counts as text is decided in game-text.ts, and how lines come and
   go in text-lines.ts. Typing touches only the row being typed in, and a new
   line only the event it is in: both cost the same in a game with a hundred
   lines and in one with many thousands.
   An event, dialogue or Database opened from here opens on top; this window
   waits below it and shows what changed when it is on top again.
   Copyright (C) 2026 RPGAtlas contributors — GPL-3.0-or-later (see LICENSE). */

/* eslint-disable @typescript-eslint/no-explicit-any */

import { editorState as S } from "../editor-state";
import { t } from "../i18n";
import { h } from "../dom";
import { ICONS } from "../icons";
import { modal, modalRoot, showPopupMenu } from "../modals";
import { touch } from "../persistence";
import { beginEdit, commitEdit, endEdit } from "../edit-scope";
import { cloneScoped, type ScopeSpec } from "../scoped-restore";
import { pushScopedUndo, redo, undo } from "../map-editor/history";
import { renderMap } from "../map-editor/map-render";
import { rebuildMapList } from "../map-editor/map-list";
import {
  fillIns, findAt, GameText, homeOf, replaceIn, searchPattern, textStrings,
  type TextBlock, type TextEntry, type TextSection,
} from "./game-text";
import { addLine, giveLine, partsAt, removeLine } from "./text-lines";
import type { Place } from "../../shared/project-refs";
import { goToPlace } from "./go-to-place";

const LABEL = t("Edit Game Text");
/** Rows drawn at a time; more follow as you scroll. */
const CHUNK = 60;
/** More rows than this are not drawn only to get back to a place. */
const FAR = 1500;
/** Names offered at once for a line. */
const NAMES = 14;

let live: null | { text: GameText; refresh(): void } = null;
const redrawEditor = () => { rebuildMapList(); renderMap(); }; // map names may have changed
const refresh = () => { if (live) live.refresh(); else redrawEditor(); };
/** Undo for words that were changed. */
const scope: ScopeSpec = {
  label: LABEL,
  get: (data) => textStrings(S.proj, data),
  partial: true,
  changes: () => (live ? live.text.takeChanges() : null),
  refresh,
};
/** Undo for lines that came, went or changed hands in one page or dialogue. */
const linesScope = (root: string): ScopeSpec => ({ label: LABEL, get: () => partsAt(S.proj, root), refresh });

/** Where the window was when it closed, to open there again. */
let lastPlace: null | { project: unknown; section: string; block: string; search: string } = null;

const placeButton = (p: Place) =>
  p.dialogueId != null ? t("Open dialogue") : p.tab ? t("Open in Database") : p.eventId != null ? t("Open event") : t("Go to map");
const iconButton = (icon: string, tip: string, run: () => void, more = "") =>
  h("button", { class: "mini gt-act" + more, type: "button", title: tip, "aria-label": tip, onclick: run, html: icon });

/** What is listed of one block, and how it is drawn. */
interface Item { key: string; section: TextSection; block: TextBlock; entries: TextEntry[] }
interface Row { el: HTMLElement; box: HTMLTextAreaElement; show(): void; showName(): void }
interface Part { el: HTMLElement; rows: Map<TextEntry, Row>; update(item: Item, first: boolean): void }

export function openTextEditor(): void {
  const text = new GameText(() => S.proj);
  /** Steps of undo from before this window: not for its Undo button. */
  const earlier = new Set<unknown>([...S.undoStack, ...S.redoStack]);
  let current = ""; // a section's id, or "" for all of them
  let showUnsure = false;
  let away = false; // another window is open on top
  let lastUsed: TextEntry | null = null; // the row the caret was in
  let untouched: null | { box: HTMLTextAreaElement; value: string } = null; // what it said when the caret came

  // ---- finding ----
  const search = h("input", { type: "search", class: "gt-search", placeholder: t("Find words anywhere in the game…"), "aria-label": t("Find"), spellcheck: "false", oninput: () => soon(),
    onkeydown(e: KeyboardEvent) {
      if (e.key !== "Enter" || e.isComposing) return;
      e.preventDefault(); // on to the first one found
      current = "";
      draw();
      list.querySelector("textarea")?.focus();
    } });
  const by = h("input", { type: "text", class: "gt-by", placeholder: t("Replace with…"), "aria-label": t("Replace with…"), spellcheck: "false" });
  const capitals = h("input", { type: "checkbox", onchange: () => draw() });
  const words = h("input", { type: "checkbox", onchange: () => draw() });
  const onlyChanged = h("input", { type: "checkbox", onchange: () => draw() });
  const replaceBtn = h("button", { onclick: () => replaceAll() }, t("Replace All"));
  const said = h("span", { class: "gt-said", role: "status" });
  const nav = h("div", { class: "gt-nav", role: "navigation", "aria-label": t("Parts of the game") });
  const list = h("div", { class: "gt-list", onscroll: () => more() });

  let timer: ReturnType<typeof setTimeout> | undefined;
  const soon = () => { clearTimeout(timer); timer = setTimeout(() => { current = ""; draw(); }, 150); };
  const pattern = () => searchPattern({ text: search.value, capitals: capitals.checked, words: words.checked });

  // ---- drawing ----
  let plan: Item[] = [], drawn = 0; // the first `drawn` items of the plan are on screen
  const parts = new Map<string, Part>(), rows = new Map<TextEntry, Row>();
  let note: HTMLElement | null = null; // stands below the last row

  /** With `keep` the list stays as it is: a text in it stays there whatever it
   *  says now, and only rows that came or went are made or taken away. */
  function draw(keep = false) {
    clearTimeout(timer);
    const find = pattern();
    if (!keep) { for (const item of plan) for (const e of item.entries) e.stay = false; said.textContent = ""; }
    const found = (e: TextEntry) => e.stay || (!e.blank && (!onlyChanged.checked || e.changed) && (!find || e.value.search(find) >= 0));
    if (!text.sections.some((s) => s.id === current)) current = "";

    const counts = new Map<TextSection, number>(), used = new Set<string>();
    let hidden = 0, total = 0;
    plan = [];
    for (const section of text.sections) {
      let n = 0;
      for (const block of section.blocks) {
        const all = block.entries.filter(found), entries = showUnsure ? all : all.filter((e) => !e.unsure || e.stay);
        n += entries.length;
        if (current && section.id !== current) continue;
        hidden += all.length - entries.length;
        if (!entries.length) continue;
        let key = block.id;
        while (used.has(key)) key += "'";
        used.add(key);
        for (const e of entries) e.stay = true;
        plan.push({ key, section, block, entries });
      }
      counts.set(section, n);
      total += n;
    }
    drawNav(counts, total, !!find || onlyChanged.checked);
    replaceBtn.disabled = !find || !plan.length;

    if (note) note.remove();
    note = !plan.length ? h("p", { class: "gt-none" }, find ? t("Nothing in the game says “{text}”.", { text: search.value }) : onlyChanged.checked ? t("Nothing has been changed since you opened this window.") : t("There is no text here yet.")) : null;
    if (hidden) note = h("div", null, note, h("p", { class: "gt-none" }, t("More words found in scripts: {n}. They may be names the code needs.", { n: hidden }) + " ",
      h("button", { class: "mini", onclick() { showUnsure = true; draw(true); } }, t("Show them too"))));

    const before = keep ? drawn : 0;
    for (const [key, part] of parts) if (!keep || !used.has(key)) {
      part.el.remove();
      parts.delete(key);
      for (const e of part.rows.keys()) rows.delete(e);
    }
    if (!keep) list.scrollTop = 0;
    drawn = 0;
    let next: ChildNode | null = list.firstChild;
    while (drawn < plan.length && (drawn < before || parts.has(plan[drawn].key))) next = drawNext(next);
    more();
  }

  function drawNav(counts: Map<TextSection, number>, total: number, some: boolean) {
    const top = nav.scrollTop;
    nav.innerHTML = "";
    const button = (id: string, title: string, n: number) => nav.appendChild(h("button", {
      class: id === current ? "sel" : "", "data-section": id, "aria-current": id === current ? "true" : null,
      onclick() { current = id; draw(); },
    }, h("span", null, title), h("span", { class: "gt-count" }, String(n))));
    button("", some ? t("Everything found") : t("All text"), total);
    let group = "";
    for (const [s, n] of counts) {
      if (!n && s.id !== current) continue;
      if (s.group !== group) nav.appendChild(h("div", { class: "gt-group" }, group = s.group));
      button(s.id, s.title, n);
    }
    nav.scrollTop = top;
  }

  /** Brings the next item of the plan on screen, before `next`; returns what follows it. */
  function drawNext(next: ChildNode | null): ChildNode | null {
    const item = plan[drawn], first = !drawn || plan[drawn - 1].section.id !== item.section.id;
    let part = parts.get(item.key);
    if (!part) parts.set(item.key, part = newPart());
    part.update(item, first);
    drawn++;
    if (part.el === next) return next.nextSibling;
    list.insertBefore(part.el, next);
    return next;
  }

  /** Adds the next rows when the end of the list comes near. */
  function more() {
    while (drawn < plan.length && list.scrollHeight - list.scrollTop - list.clientHeight < 900)
      for (let n = 0; n < CHUNK && drawn < plan.length;) { n += plan[drawn].entries.length; drawNext(null); }
    if (drawn >= plan.length && note && !note.isConnected) list.appendChild(note);
  }

  /** A heading with its rows; above them the name of the section it begins. */
  function newPart(): Part {
    let item: Item;
    const mine = new Map<TextEntry, Row>();
    const section = h("h3", { class: "gt-section" }), title = h("span");
    const open = h("button", { class: "mini", onclick() { openPlace(item, open); } });
    const el = h("div", { class: "gt-part" }, section, h("div", { class: "gt-block" }, title, open)), fixed = el.childNodes.length;
    return { el, rows: mine, update(now, first) {
      item = now;
      section.hidden = !first;
      section.textContent = now.section.title;
      title.textContent = now.block.title;
      open.hidden = !now.block.place;
      if (now.block.place) open.textContent = placeButton(now.block.place);
      const wanted = new Set(now.entries);
      for (const [e, row] of mine) if (!wanted.has(e)) { row.el.remove(); mine.delete(e); rows.delete(e); }
      let next: ChildNode | null = el.childNodes[fixed] || null;
      for (const e of now.entries) {
        let row = mine.get(e);
        if (!row) { mine.set(e, row = newRow(e)); rows.set(e, row); }
        row.show();
        if (row.el === next) next = next.nextSibling; else el.insertBefore(row.el, next);
      }
    } };
  }

  function newRow(e: TextEntry): Row {
    // The same line is often said on several maps: keep the copies alike.
    const together = h("input", { type: "checkbox", ...(e.oneLine ? {} : { checked: "" }) }), many = h("span");
    const same = h("label", { class: "gt-same" }, together, many);
    const warning = h("div", { class: "gt-warn", role: "status" });
    const back = h("button", { class: "mini gt-back", type: "button", onclick() { change(e.was); show(); } }, t("Put back"));
    const who = e.line ? h("button", { class: "gt-name", type: "button", title: t("Change who says this"), onclick: () => chooseSpeaker(e, who) }) : h("span");
    const box: HTMLTextAreaElement = h("textarea", {
      rows: 1, spellcheck: "true", maxlength: e.max, placeholder: e.line ? t("Write what is said here…") : null,
      oninput() {
        if (e.oneLine && /[\r\n]/.test(box.value)) box.value = box.value.replace(/\s*[\r\n]+\s*/g, " ");
        change(box.value);
        mark();
      },
      onfocus() { lastUsed = e; untouched = { box, value: box.value }; },
      onkeydown(ev: KeyboardEvent) {
        if (ev.key !== "Enter" || ev.isComposing) return;
        if ((ev.ctrlKey || ev.metaKey) && e.line) { ev.preventDefault(); addNextTo(e, true); return; }
        if (!e.oneLine) return;
        ev.preventDefault(); // on to the next box
        const all = [...list.querySelectorAll("textarea")] as HTMLTextAreaElement[];
        all[all.indexOf(box) + 1]?.focus();
      },
    });
    const el = h("div", { class: "gt-row" + (e.line ? " gt-line" : ""), style: "--depth:" + Math.min(e.depth, 5) },
      h("div", { class: "gt-who" }, who),
      h("div", { class: "gt-what" }, box, warning, same),
      h("div", { class: "gt-acts" }, ...(e.line ? [
        iconButton(ICONS.lineAbove, t("Add a line above."), () => addNextTo(e, false)),
        iconButton(ICONS.lineBelow, t("Add a line below."), () => addNextTo(e, true)),
        iconButton(ICONS.trash, t("Remove the line."), () => askRemove(e), " gt-trash"),
      ] : [])),
      back);

    function change(value: string) {
      // A copy that was given words of its own keeps them.
      const before = e.value, alike = e.same.filter((x) => x !== e && (x.value === before || x.value === x.original));
      for (const x of together.checked ? [e, ...alike] : [e]) {
        x.set(value);
        if (x !== e) rows.get(x)?.show();
      }
      if (e.id.startsWith("speaker/")) for (const row of rows.values()) row.showName();
      touch();
    }
    function mark() {
      el.classList.toggle("changed", e.changed);
      el.classList.toggle("added", e.added);
      const lost = e.was === e.value ? [] : fillIns(e.was).filter((code) => !e.value.includes(code));
      const warn = lost.length ? t("Missing: {codes}. The game fills this in, so put it back unless you want to leave it out.", { codes: lost.join(" ") }) : "";
      if (warning.textContent !== warn) warning.textContent = warn;
    }
    function showName() {
      const name = e.speaker || e.label;
      if (who.textContent === name) return;
      who.textContent = name;
      who.classList.toggle("nobody", !e.speaker);
      box.setAttribute("aria-label", (e.speaker ? e.speaker + ", " : "") + e.label);
    }
    function show() {
      if (box.value !== e.value) box.value = e.value;
      if (untouched && untouched.box === box) untouched.value = box.value;
      back.title = t("Was: {text}", { text: e.was });
      same.hidden = e.same.length < 2;
      if (!same.hidden) many.textContent = t("Change it in all {n} places that say this", { n: e.same.length });
      showName();
      mark();
    }
    return { el, box, show, showName };
  }

  /** Scrolls to a text and lights it up for a moment. */
  function reveal(e: TextEntry, focus = false) {
    let i = plan.findIndex((x) => x.entries.includes(e));
    if (i < 0) { // in another part of the game
      const section = text.sections.find((s) => s.blocks.some((b) => b.entries.includes(e)));
      if (!section || !current) return;
      const message = said.textContent;
      current = section.id;
      draw();
      if (!e.stay) { e.stay = true; draw(true); } // empty again
      said.textContent = message;
      i = plan.findIndex((x) => x.entries.includes(e));
    }
    if (i < 0 || i - drawn > FAR) return;
    while (drawn <= i) drawNext(null);
    const row = rows.get(e)!;
    row.el.scrollIntoView({ block: "nearest" });
    light([e]);
    if (focus) row.box.focus({ preventScroll: true });
  }
  function light(entries: TextEntry[]) {
    for (const e of entries.slice(0, CHUNK)) {
      const el = rows.get(e)?.el;
      if (!el) continue;
      el.classList.remove("gt-lit");
      void el.offsetWidth; // start again
      el.classList.add("gt-lit");
    }
  }

  // ---- lines that come and go ----
  /** Changes the page or dialogue around a line, as a step of its own in undo.
   *  Reads only that event or dialogue again; returns its texts. */
  function reshape(e: TextEntry, act: () => unknown): TextEntry[] | null {
    const { root } = e.line!, lines = linesScope(root);
    commitEdit();
    const before = cloneScoped(lines);
    if (!act()) return null;
    pushScopedUndo(lines, before);
    touch();
    text.reread(homeOf(root));
    return text.in(homeOf(root));
  }
  function addNextTo(e: TextEntry, below: boolean) {
    let made: unknown;
    const now = reshape(e, () => (made = addLine(S.proj, e.line!, below)));
    const entry = now && now.find((x) => x.line && x.line.at === made);
    if (!entry) return;
    entry.added = entry.stay = true;
    draw(true);
    said.textContent = t("Line added.");
    reveal(entry, true);
  }
  function askRemove(e: TextEntry) {
    const keep = h("button", { onclick: () => ask.close() }, t("No, keep this line."));
    const ask = modal({
      title: "Remove this line?", class: "gt-ask", dialogKeys: true,
      content: h("div", null,
        h("p", null, e.line!.kind === "step" ? t("Are you sure you want to remove this line from the dialogue?") : t("Are you sure you want to remove this dialogue line from the event?")),
        h("blockquote", { class: "gt-quote" }, e.speaker ? h("b", null, e.speaker) : null, h("span", { class: e.value.trim() ? "" : "dim" }, e.value.trim() ? e.value : t("(an empty line)"))),
        h("p", { class: "dim" }, t("If you change your mind later, Undo brings it back."))),
      footer: h("div", { class: "modal-btns" },
        h("button", { class: "danger", onclick() { ask.close(); remove(e); } }, t("Yes, remove this line.")), keep),
      onClose: () => rows.get(e)?.box.focus({ preventScroll: true }),
    });
    keep.focus();
  }
  function remove(e: TextEntry) {
    const all = plan.flatMap((x) => x.entries), at = all.indexOf(e), next = all[at + 1] || all[at - 1];
    if (!reshape(e, () => removeLine(S.proj, e.line!))) return;
    draw(true);
    said.textContent = t("Line removed. Undo brings it back.");
    if (next) rows.get(next)?.box.focus({ preventScroll: true });
  }

  function chooseSpeaker(e: TextEntry, at: HTMLElement) {
    const line = e.line!, faces = new Map(text.names.map((p) => [p.name, p.face]));
    const give = (name: string) => {
      if (name === e.speaker || !reshape(e, () => giveLine(S.proj, line, name, faces.get(name)))) return;
      draw(true);
      light([e]);
    };
    // Those who talk here first, then everyone else.
    const here = line.kind === "step" ? (findAt(S.proj, line.root).speakers || []).map((s: { name: string }) => s.name)
      : text.in(homeOf(line.root)).filter((x) => x.line).map((x) => x.speaker);
    const names = [...new Set<string>([...here, ...faces.keys()])].filter((name) => name && name.trim());
    const r = at.getBoundingClientRect();
    showPopupMenu(r.left, r.bottom + 2, [
      ...names.slice(0, NAMES).map((name) => ({ label: name, key: name === e.speaker ? "✓" : "", onClick: () => give(name) })),
      ...(names.length ? ["separator"] : []),
      { label: t("Nobody"), key: e.speaker ? "" : "✓", onClick: () => give("") },
      { label: t("Someone else…"), onClick: () => askName(names, give) },
    ]);
  }
  function askName(names: string[], give: (name: string) => void) {
    const input = h("input", { type: "text", list: "gt-names", spellcheck: "false", "aria-label": t("Name") });
    modal({
      title: "Who says this?", class: "gt-ask", dialogKeys: true,
      content: h("div", null, input, h("datalist", { id: "gt-names" }, ...names.map((value) => h("option", { value })))),
      buttons: [{ label: "OK", primary: true, onClick(close: () => void) { close(); give(input.value.trim()); } }, { label: "Cancel" }],
    });
    setTimeout(() => input.focus(), 0);
  }

  // ---- changing many, and taking it back ----
  function replaceAll() {
    const find = pattern();
    if (!find) return;
    commitEdit(); // a step of its own in undo
    let n = 0;
    for (const { entries } of plan) for (const e of entries) {
      const next = replaceIn(e.value, find, by.value).slice(0, e.max);
      if (next !== e.value) { e.set(next); n++; }
    }
    if (n) touch();
    commitEdit();
    if (n) {
      if (by.value) search.value = by.value; // show what it says now
      text.read();
      draw();
    }
    said.textContent = n ? t("Texts changed: {n}", { n }) : t("Nothing was changed.");
  }
  /** Undo or redo one step made since this window opened, here or in a window
   *  opened from it. */
  function step(back: boolean) {
    commitEdit();
    const stack = back ? S.undoStack : S.redoStack, top = stack[stack.length - 1];
    if (!top || (top.label !== LABEL && earlier.has(top))) {
      said.textContent = back ? t("There is no text change to undo.") : t("There is no text change to redo.");
      return;
    }
    if (back) undo(); else redo();
    if (top.label !== LABEL) reload(); // text changes come back through `live`
    said.textContent = back ? t("Undone.") : t("Redone.");
    // What can be seen here comes first: a copy may be on another map.
    if (text.news.length) { reveal(text.news.find((e) => e.stay) || text.news[0]); light(text.news); }
  }
  function reload() { text.read(); draw(true); }

  // ---- other windows ----
  function openPlace(item: Item, button: HTMLElement) {
    const place = item.block.place!;
    if (place.mapId != null && place.eventId == null) { // the map is behind this window
      remember(search.value);
      dlg.close();
      goToPlace(place);
      return;
    }
    clearTimeout(timer);
    endEdit(); // that window keeps its own undo
    live = null;
    away = true;
    backTo = button;
    const line = lastUsed && item.entries.includes(lastUsed) ? lastUsed : item.entries[0];
    goToPlace(place, line.line && line.line.at);
    onTop();
  }
  let backTo: HTMLElement | null = null;
  /** The window that was opened from here has closed: go on where we were. */
  function onTop() {
    if (!away || modalRoot().lastElementChild !== overlay) return;
    away = false;
    start();
    reload();
    light(text.news);
    if (backTo && backTo.isConnected) backTo.focus({ preventScroll: true });
  }
  const watch = new MutationObserver(onTop);

  function onKey(e: KeyboardEvent) {
    if (modalRoot().lastElementChild !== overlay || !(e.ctrlKey || e.metaKey) || e.altKey) return;
    const at = e.target as any, redoing = e.code === "KeyY" || (e.code === "KeyZ" && e.shiftKey);
    if (e.code === "KeyF") { search.focus(); search.select(); }
    else if (redoing || e.code === "KeyZ") {
      // In a box that is being typed in, the keys belong to the box.
      if (at.tagName === "TEXTAREA" ? !(untouched && untouched.box === at && untouched.value === at.value)
        : at.tagName === "INPUT" && at.type !== "checkbox") return;
      step(!redoing);
    } else return;
    e.preventDefault();
    e.stopPropagation();
  }

  /** The part at the top of the list. */
  function topKey(): string {
    const top = list.getBoundingClientRect().top;
    return (plan.slice(0, drawn).find((x) => parts.get(x.key)!.el.getBoundingClientRect().bottom > top + 1) || { key: "" }).key;
  }
  const remember = (found: string) => { lastPlace = { project: S.proj, section: current, block: topKey(), search: found }; };
  function goBackTo(key: string) {
    let i = plan.findIndex((x) => x.key === key);
    if (i > 0 && plan.slice(0, i).reduce((n, x) => n + x.entries.length, 0) > FAR) {
      current = plan[i].section.id;
      draw();
      i = plan.findIndex((x) => x.key === key);
    }
    if (i < 1) return;
    while (drawn <= i) drawNext(null);
    more();
    list.scrollTop += parts.get(key)!.el.getBoundingClientRect().top - list.getBoundingClientRect().top;
  }

  const check = (box: HTMLElement, label: string) => h("label", { class: "gt-tick" }, box, label);
  const content = h("div", { class: "gt" },
    h("div", { class: "gt-bar" }, search, by, replaceBtn, check(capitals, t("Same capitals")), check(words, t("Whole words")), check(onlyChanged, t("Only what I changed")), said),
    nav, list);
  const dlg = modal({
    title: "Edit Game Text", class: "gt-modal", content, dismissable: false,
    footer: h("div", { class: "modal-btns gt-foot" },
      h("span", { class: "dim" }, t("Changes are saved as you type. Leave {words in braces} and codes like \\c[2] as they are: the game fills them in.")),
      h("button", { onclick: () => step(true) }, t("Undo")),
      h("button", { onclick: () => step(false) }, t("Redo")),
      h("button", { class: "primary", onclick: () => { remember(""); dlg.close(); } }, t("Done"))),
    onClose() {
      clearTimeout(timer);
      watch.disconnect();
      document.removeEventListener("keydown", onKey, true);
      endEdit();
      live = null;
      redrawEditor();
    },
  });
  const overlay = dlg.el.parentElement;
  watch.observe(modalRoot(), { childList: true });
  document.addEventListener("keydown", onKey, true);
  const start = () => { live = { text, refresh: reload }; beginEdit(scope); };
  start();
  const place = lastPlace && lastPlace.project === S.proj ? lastPlace : null;
  if (place) { current = place.section; search.value = place.search; }
  draw();
  if (place) goBackTo(place.block);
  setTimeout(() => search.focus(), 50);
}
