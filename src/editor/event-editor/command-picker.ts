/* RPGAtlas — src/editor/event-editor/command-picker.ts
   The Add Command window: every event command with an icon and a line about what it
   does, sorted into groups, with a search box, favorites, the ones used last, and the
   project's own script buttons. What it knows about a command is in command-catalog.ts.
   Copyright (C) 2026 RPGAtlas contributors — GPL-3.0-or-later (see LICENSE). */
/* eslint-disable @typescript-eslint/no-explicit-any */

import { t as tr } from "../i18n";
import { RA, editorState as S } from "../editor-state";
import { field, h, hint, tIn } from "../dom";
import { confirmBox, modal } from "../modals";
import { touch } from "../persistence";
import { COMMANDS, COMMAND_GROUPS, commandSearch, plainWords, type CommandInfo } from "./command-catalog";
import { commandIcon } from "./command-icons";

/** Favorites and the last used ones belong to this computer, not to the project. */
const KEY = "rpgatlas.addCommand";
const MOST_RECENT = 6;
interface Kept { favorites: string[]; recent: string[] }
const strings = (v: any): string[] => (Array.isArray(v) ? v.filter((x) => typeof x === "string") : []);
function readKept(): Kept {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) || "{}") || {};
    return { favorites: strings(raw.favorites), recent: strings(raw.recent) };
  } catch { return { favorites: [], recent: [] }; }
}
function keep(kept: Kept): void {
  try { localStorage.setItem(KEY, JSON.stringify(kept)); } catch { /* full or not allowed: they last until the app closes */ }
}

interface Entry { id: string; label: string; info: CommandInfo; make: () => any; preset?: any }
interface Card { el: HTMLElement; go: HTMLButtonElement; label: HTMLElement; about: HTMLElement; star: HTMLButtonElement | null }

/** `text` with the typed words marked, whether or not they were typed with accents. */
function marked(text: string, words: string[]): (string | HTMLElement)[] {
  const low = text.split("").map((c) => { const plain = plainWords(c); return plain.length === 1 ? plain : c; }).join("");
  const on = new Array(text.length).fill(false);
  for (const w of words) if (w) for (let at = low.indexOf(w); at >= 0; at = low.indexOf(w, at + 1)) on.fill(true, at, at + w.length);
  const out: (string | HTMLElement)[] = [];
  for (let i = 0; i < text.length;) {
    let j = i;
    while (j < text.length && on[j] === on[i]) j++;
    out.push(on[i] ? h("mark", null, text.slice(i, j)) : text.slice(i, j));
    i = j;
  }
  return out;
}

/** Opens the window. `defs` are the commands of command-defs.ts; `onPicked` gets a new one. */
export function openCommandPicker(defs: any[], onPicked: (cmd: any) => void): void {
  const kept = readKept();
  const builtIn: Entry[] = defs.filter((d) => !d.hidden).map((d) => ({
    id: d.t, label: d.label, make: d.make,
    info: COMMANDS[d.t] || { group: "system", icon: "code", about: "", find: "" },
  }));
  const order = Object.keys(COMMANDS);
  builtIn.sort((a, b) => order.indexOf(a.id) - order.indexOf(b.id));
  const mineOf = (): Entry[] => S.proj.commandPresets.map((p: any) => ({
    id: "mine:" + p.id, label: p.name, preset: p, make: () => ({ t: "script", code: p.code || "" }),
    info: { group: "mine", icon: "code", about: tr("Your own button: runs its script"), find: "my button custom script" },
  }));
  let entries: Entry[] = [], byId = new Map<string, Entry>(), find: (q: string) => string[] = () => [];
  function gather(): void {
    entries = [...builtIn, ...mineOf()];
    byId = new Map(entries.map((e) => [e.id, e]));
    find = commandSearch(entries.map((e) => ({ id: e.id, label: e.label, about: e.info.about, find: e.info.find })));
  }

  let view = "all", query = "", chosen = -1, shown: Entry[] = [];
  const cards = new Map<string, Card>();

  function take(entry: Entry): void {
    if (!entry.preset) {
      kept.recent = [entry.id, ...kept.recent.filter((id) => id !== entry.id)].slice(0, MOST_RECENT);
      keep(kept);
    }
    win.close();
    onPicked(entry.make());
  }
  function toggleFavorite(entry: Entry): void {
    const has = kept.favorites.includes(entry.id);
    kept.favorites = has ? kept.favorites.filter((id) => id !== entry.id) : [...kept.favorites, entry.id];
    keep(kept);
    drawStar(entry);
    drawRail();
    if (!query) { const at = list.scrollTop; draw(); list.scrollTop = at; }
  }
  function drawStar(entry: Entry): void {
    const star = (cards.get(entry.id) || {} as Card).star;
    if (!star) return;
    const on = kept.favorites.includes(entry.id);
    star.classList.toggle("on", on);
    star.setAttribute("aria-pressed", String(on));
    star.title = on ? tr("Take out of the favorites") : tr("Add to the favorites");
  }

  // ---- the cards ----
  function cardOf(entry: Entry): Card {
    let card = cards.get(entry.id);
    if (card) return card;
    const label = h("span", { class: "cmd-name" }, entry.label), about = h("span", { class: "cmd-about" }, entry.info.about);
    const only = entry.info.only;
    const go = h("button", { type: "button", class: "cmd-go", tabindex: "-1", "aria-label": entry.label, onclick: () => take(entry) },
      commandIcon(entry.info.icon),
      h("span", { class: "cmd-text" },
        h("span", { class: "cmd-line" }, label, only ? h("span", { class: "cmd-only" }, only === "battle" ? tr("in battles") : tr("online")) : null), about));
    const star = entry.preset ? null
      : h("button", { type: "button", class: "cmd-side cmd-star", tabindex: "-1", "aria-label": tr("Favorite: {name}", { name: entry.label }), onclick: () => toggleFavorite(entry) }, commandIcon("star"));
    const edit = entry.preset
      ? h("button", { type: "button", class: "cmd-side", tabindex: "-1", title: tr("Change or delete this button"), "aria-label": tr("Edit: {name}", { name: entry.label }), onclick: () => editPreset(entry.preset) }, commandIcon("pen")) : null;
    const el = h("div", { class: "cmd-card" + (entry.preset ? " cmdpreset" : "") }, go, star, edit);
    if (entry.preset) el.addEventListener("contextmenu", (e: MouseEvent) => { e.preventDefault(); editPreset(entry.preset); });
    card = { el, go, label, about, star };
    cards.set(entry.id, card);
    drawStar(entry);
    return card;
  }
  const newButton = () => h("button", { type: "button", class: "cmdaddnew", onclick: () => editPreset(null) }, tr("+ New button with your own script…"));

  const list = h("div", { class: "cmd-list", tabindex: "-1" });
  const count = h("span", { class: "cmd-count", "aria-live": "polite" });
  function section(title: string, icon: string, of: Entry[], more?: any): any[] {
    if (!of.length && !more) return [];
    shown.push(...of);
    return [h("div", { class: "cmd-head" }, commandIcon(icon), title), h("div", { class: "cmdgrid" }, ...of.map((e) => cardOf(e).el), more)];
  }
  /** Favorites and the last used ones, small, above the long list. */
  function chips(title: string, icon: string, ids: string[]): any {
    const of = ids.map((id) => byId.get(id)).filter(Boolean) as Entry[];
    return of.length ? h("div", { class: "cmd-chips" }, h("span", { class: "cmd-chips-title" }, commandIcon(icon), title),
      ...of.map((e) => h("button", { type: "button", class: "cmd-chip", tabindex: "-1", title: e.info.about, "aria-label": title + ": " + e.label, onclick: () => take(e) }, commandIcon(e.info.icon), e.label))) : null;
  }
  function draw(): void {
    const words = plainWords(query).split(" ").filter(Boolean);
    shown = [];
    let rows: any[];
    if (words.length) {
      const found = find(query).map((id) => byId.get(id)!) as Entry[];
      rows = found.length ? section(tr("Found"), "search", found) : [h("div", { class: "cmd-none" },
        h("strong", null, tr("No command is called that, or does that.")),
        h("div", null, tr("Try one plain word, like “door”, “music” or “dark”.")),
        h("button", { type: "button", onclick: () => { search.value = ""; typed(); search.focus(); } }, tr("Show all commands")))];
    } else if (view === "favorites") {
      const of = kept.favorites.map((id) => byId.get(id)).filter(Boolean) as Entry[];
      rows = of.length ? section(tr("Favorites"), "star", of) : [h("div", { class: "cmd-none" }, tr("Click the star on a command to keep it here."))];
    } else if (view === "recent") {
      const of = kept.recent.map((id) => byId.get(id)).filter(Boolean) as Entry[];
      rows = of.length ? section(tr("Used last"), "recent", of) : [h("div", { class: "cmd-none" }, tr("The commands you add show up here."))];
    } else {
      rows = view === "all" ? [chips(tr("Favorites"), "star", kept.favorites), chips(tr("Used last"), "recent", kept.recent)].filter(Boolean) : [];
      for (const g of COMMAND_GROUPS) if (view === "all" || view === g.id) rows.push(...section(g.label, g.icon, builtIn.filter((e) => e.info.group === g.id)));
      if (view === "all" || view === "mine") {
        rows.push(...section(tr("My Buttons"), "code", entries.filter((e) => e.preset), newButton()));
        if (view === "mine") rows.push(hint("Your own buttons run a piece of JavaScript as an event command. They are saved with this project."));
      }
    }
    for (const e of shown) {
      const card = cardOf(e);
      card.label.replaceChildren(...marked(e.label, words));
      card.about.replaceChildren(...marked(e.info.about, words));
    }
    list.replaceChildren(...rows);
    count.textContent = shown.length === 1 ? tr("{n} command", { n: 1 }) : tr("{n} commands", { n: shown.length });
    choose(words.length && shown.length ? 0 : -1);
  }

  // ---- the groups on the left ----
  const rail = h("div", { class: "cmd-rail", role: "tablist", "aria-label": tr("Groups of commands") });
  function drawRail(): void {
    const item = (id: string, label: string, icon: string, n: number) => h("button", {
      type: "button", role: "tab", class: "cmd-tab" + (!query && view === id ? " sel" : ""), "data-group": id, "aria-selected": String(!query && view === id),
      onclick: () => { view = id; query = search.value = ""; drawRail(); draw(); list.scrollTop = 0; search.focus(); },
    }, commandIcon(icon), h("span", null, label), h("span", { class: "cmd-tab-n", "aria-hidden": "true" }, String(n)));
    const known = (ids: string[]) => ids.filter((id) => byId.has(id)).length;
    rail.replaceChildren(
      item("all", tr("All commands"), "all", entries.length),
      item("favorites", tr("Favorites"), "star", known(kept.favorites)),
      item("recent", tr("Used last"), "recent", known(kept.recent)),
      h("div", { class: "cmd-rail-line" }),
      ...COMMAND_GROUPS.map((g) => item(g.id, g.label, g.icon, builtIn.filter((e) => e.info.group === g.id).length)),
      item("mine", tr("My Buttons"), "code", entries.filter((e) => e.preset).length));
  }

  // ---- the keyboard ----
  function choose(at: number): void {
    if (shown[chosen]) cardOf(shown[chosen]).el.classList.remove("sel");
    chosen = at;
    if (!shown[at]) { search.removeAttribute("aria-activedescendant"); return; }
    const card = cardOf(shown[at]);
    card.el.classList.add("sel");
    card.go.id = "cmd-chosen-" + at;
    search.setAttribute("aria-activedescendant", card.go.id);
    if (at) card.el.scrollIntoView({ block: "nearest" }); else list.scrollTop = 0;
  }
  /** The card above or below: the nearest one in the next line of cards. */
  function line(step: 1 | -1): number {
    const boxes = shown.map((e) => cardOf(e).el.getBoundingClientRect()), from = boxes[chosen];
    if (!from) return step > 0 ? 0 : -1;
    let best = -1;
    boxes.forEach((b, i) => {
      const down = (b.top - from.top) * step;
      if (down < 4) return;
      const top = best < 0 ? Infinity : (boxes[best].top - from.top) * step;
      if (down < top - 4 || (Math.abs(down - top) <= 4 && Math.abs(b.left - from.left) < Math.abs(boxes[best].left - from.left))) best = i;
    });
    return best < 0 ? chosen : best;
  }
  function typed(): void {
    query = search.value.trim();
    drawRail(); draw();
    list.scrollTop = 0;
  }
  const search = h("input", {
    type: "search", class: "cmd-search", spellcheck: "false", autocomplete: "off", placeholder: tr("Search: fade, door, give item, music…"), "aria-label": tr("Search commands"),
    oninput: typed,
    onkeydown(e: KeyboardEvent) {
      const beside = query ? 0 : e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
      if (e.key === "ArrowDown") choose(line(1));
      else if (e.key === "ArrowUp") choose(line(-1));
      else if (beside) choose(Math.max(0, Math.min(shown.length - 1, chosen + beside)));
      else if (e.key === "Enter") { if (e.isComposing) return; if (shown[chosen]) take(shown[chosen]); }
      else if (e.key === "Escape" && search.value) { search.value = ""; typed(); }
      else return;
      // Otherwise the window that opens next would take the same Enter for its OK.
      e.preventDefault(); e.stopPropagation();
    },
  });

  function editPreset(preset: any): void {
    const draft = { name: preset ? preset.name : "", code: preset ? preset.code : "" };
    const name = tIn(draft, "name"), code = h("textarea", { rows: 10, class: "code", spellcheck: "false" }, draft.code);
    const again = () => { touch(); cards.clear(); gather(); view = "mine"; query = search.value = ""; drawRail(); draw(); search.focus(); };
    const buttons: any[] = [
      { label: "Save", primary: true, onClick(close: any) {
        draft.name = name.value.trim(); draft.code = code.value;
        if (!draft.name) { name.focus(); return; }
        if (preset) Object.assign(preset, draft);
        else S.proj.commandPresets.push({ id: RA.nextId(S.proj.commandPresets), ...draft });
        close(); again();
      } },
      { label: "Cancel" },
    ];
    if (preset) buttons.unshift({ label: "Delete", onClick(close: any) {
      confirmBox(tr("Delete the saved command button \"{name}\"?", { name: preset.name }), () => {
        S.proj.commandPresets = S.proj.commandPresets.filter((p: any) => p.id !== preset.id);
        close(); again();
      });
    } });
    modal({
      title: preset ? "Edit Command Button" : "Add Command Button",
      class: "roomy cmd-modal", draft: true,
      content: h("div", null,
        field("Button name", name),
        field("JavaScript (runs as an event Script command; API is available as game)", code),
        hint("Saved command buttons are stored with this project.")),
      buttons, dismissable: false, dialogKeys: true,
    });
    name.focus();
  }

  gather();
  const win = modal({
    title: "Add Command", class: "roomy pick-modal", dialogKeys: true,
    content: h("div", { class: "cmd-pick", "data-draft": "" }, rail,
      h("div", { class: "cmd-main" },
        h("div", { class: "cmd-bar" }, commandIcon("search"), search, count), list,
        h("div", { class: "cmd-keys" }, tr("Arrow keys choose, Enter adds, Esc closes.")))),
    buttons: [{ label: "Cancel" }],
  });
  drawRail(); draw();
  search.focus();
}
