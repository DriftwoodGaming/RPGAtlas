/* RPGAtlas — src/editor/database/state-gallery.ts
   The state gallery: every state with its icon and what it does in plain words, and a
   monster beside them that shows how the chosen one looks. Opened to pick a state
   (skills, items, events) and from Database > States to add built-in ones.
   Copyright (C) 2026 RPGAtlas contributors — GPL-3.0-or-later (see LICENSE). */
/* eslint-disable @typescript-eslint/no-explicit-any */

import { t as tr } from "../i18n";
import { Assets, RA, editorState as S } from "../editor-state";
import { h, sel } from "../dom";
import { modal } from "../modals";
import { touch } from "../persistence";
import { flashStatus } from "../map-editor/status";
import { isGoodState, stateFacts, stateLength } from "../../shared/state-rules";
import { elementName, stateName, traitWords } from "../../shared/trait-words";
import { addBuiltInStates, missingStates, stateGroupOf, stateGroupOrder } from "../state-library";
import { animStage } from "./anim-stage";

/** What `d` does, a sentence each. `states` is the list its ids are from. */
export function factsOf(d: any, states: any[]): string[] {
  const proj = { ...S.proj, states };
  return stateFacts(d, { state: (id) => stateName(proj, id), element: (key) => elementName(proj, key), trait: (t) => traitWords(proj, t) });
}
/** The stage of the animations, whose monster can have a state. */
export function stateStage(): { el: any; show: (d: any) => void; stop: () => void } {
  const stage = animStage(), monster: HTMLElement = stage.el.querySelector(".anim-battler.tgt");
  return {
    el: stage.el,
    show(d: any) {
      monster.className = monster.className.replace(/ ?look-\w+/g, "") + (d && d.motion ? " look-" + d.motion : "");
      monster.style.setProperty("--glow", (d && d.color) || "#ffffff");
      stage.stop();
      if (d && d.effect) void stage.play({ items: [{ at: 0, type: "effect", effect: d.effect }] });
    },
    stop: stage.stop,
  };
}

export interface StateGalleryOptions {
  /** "pick": choose one for something. "library": add built-in ones to the project. */
  mode: "pick" | "library";
  /** Id of the state in use now. */
  current?: number;
  /** Hears the id of the chosen (or added) state. */
  onPick: (id: number) => void;
}
export function openStateGallery(o: StateGalleryOptions): void {
  const stock: any[] = RA.defaultStates(), own: any[] = S.proj.states, library = o.mode === "library";
  // Picking shows the project's own list, then the built-in ones it does not have yet.
  const entries: { state: any; own: boolean; facts: string[]; words: string }[] = [];
  const list = (states: any[], from: any[], isOwn: boolean) => {
    for (const state of states) {
      const facts = factsOf(state, from);
      entries.push({ state, own: isOwn, facts, words: [state.name, stateGroupOf(state), ...facts].join(" ").toLowerCase() });
    }
  };
  if (!library) list(own, own, true);
  list(library ? stock : missingStates(S.proj, stock), stock, false);
  const has = (e: any) => e.own || own.some((s) => s.name === e.state.name);
  const look = { group: "", find: "" };
  let chosen: any = entries.find((e) => e.own && e.state.id === o.current) || null;

  // ---- the cards ----
  const grid = h("div", { class: "anim-cards state-cards", role: "listbox", "aria-label": tr("States") });
  const cards = new Map<any, any>();
  function cardOf(entry: any): any {
    let card = cards.get(entry);
    if (!card) {
      card = h("button", { type: "button", class: "anim-card state-card", role: "option", onclick: () => choose(entry), ondblclick: () => take(entry) },
        Assets.iconSpan(entry.state.icon), h("span", { class: "anim-card-name" }, entry.state.name),
        h("span", { class: "state-card-fact" }, entry.facts[0] || tr("Does nothing by itself")), h("span", { class: "anim-card-mark" }));
      cards.set(entry, card);
    }
    const there = has(entry);
    card.lastElementChild.textContent = library ? (there ? tr("✓ in this game") : "") : there ? "" : "built-in";
    card.classList.toggle("sel", entry === chosen);
    card.setAttribute("aria-selected", String(entry === chosen));
    return card;
  }
  function redraw() {
    const q = look.find.trim().toLowerCase();
    const shown = entries.filter((e) => (!look.group || stateGroupOf(e.state) === look.group) && (!q || e.words.includes(q)));
    const rows: any[] = [];
    for (const g of stateGroupOrder(shown.map((e) => stateGroupOf(e.state)))) {
      rows.push(h("div", { class: "anim-cards-head" }, tr(g)));
      for (const e of shown) if (stateGroupOf(e.state) === g) rows.push(cardOf(e));
    }
    if (!shown.length) rows.push(h("div", { class: "dim" }, tr("Nothing here is called that, or does that.")));
    grid.replaceChildren(...rows);
  }

  // ---- the chosen one ----
  const stage = stateStage(), title = h("strong", { class: "anim-chosen" }), about = h("div", { class: "state-about" });
  function describe() {
    title.textContent = chosen ? chosen.state.name : tr("Choose a state");
    about.replaceChildren(...(chosen
      ? [h("div", { class: "dim" }, (isGoodState(chosen.state) ? tr("Good to have. {stateLength}.", { stateLength: stateLength(chosen.state) }) : tr("Bad to have. {stateLength}.", { stateLength: stateLength(chosen.state) }))), h("ul", null, ...chosen.facts.map((f: string) => h("li", null, f)))]
      : [h("div", { class: "dim" }, tr("Click one to see what it does."))]));
    if (!use) return;
    use.disabled = !chosen;
    if (library) use.textContent = chosen && has(chosen) ? tr("Add another copy") : tr("Add to my game");
  }
  function choose(entry: any) {
    const was = chosen;
    chosen = entry;
    if (was) cardOf(was);
    cardOf(entry);
    describe();
    stage.show(entry.state);
  }
  function take(entry: any) {
    if (!entry) return;
    let id = entry.state.id;
    if (!entry.own) { [id] = addBuiltInStates(S.proj, [entry.state], stock); touch(); }
    if (!library) win.close();
    o.onPick(id);
    // One can bring others along, so every mark is looked at again.
    if (library) { flashStatus(tr("Added {name}", { name: entry.state.name })); redraw(); describe(); all.hidden = !missingStates(S.proj, stock).length; }
  }

  const groups: any = [{ v: "", l: tr("Every kind ({n})", { n: entries.length }) }].concat(stateGroupOrder(entries.map((e) => stateGroupOf(e.state))).map((g) => ({ v: g, l: tr(g) })));
  groups.stringValues = true;
  // `look` is not part of the project, so choosing a kind must not mark it changed.
  const kind = h("div", { "data-draft": "" }, sel(look, "group", groups, () => { redraw(); grid.scrollTop = 0; }));
  const find = h("input", { type: "search", placeholder: tr("Search by name, or by what it does…"), spellcheck: "false", "aria-label": tr("Search states"), oninput(e: any) { look.find = e.target.value; redraw(); grid.scrollTop = 0; } });
  const all = h("button", { type: "button", hidden: library && missingStates(S.proj, stock).length ? null : "", title: tr("Add every built-in state this game does not have yet"),
    onclick() {
      const fresh = missingStates(S.proj, stock);
      if (!fresh.length) return;
      const ids = addBuiltInStates(S.proj, fresh, stock);
      touch(); o.onPick(ids[0]); all.hidden = true; redraw(); describe();
      flashStatus(tr("Added {n} states", { n: fresh.length }));
    } }, tr("Add all that are missing"));
  let use: any = null;
  const win = modal({
    title: library ? "Built-in states" : "Choose a state",
    class: "anim-gallery", dialogKeys: true,
    content: h("div", { class: "anim-gallery-body" },
      h("div", { class: "anim-gallery-list" }, h("div", { class: "anim-gallery-bar" }, kind, find, all), grid),
      h("div", { class: "anim-gallery-stage" }, stage.el, title, about)),
    buttons: [
      { label: library ? "Add to my game" : "Use this one", primary: true, onClick: () => take(chosen) },
      { label: library ? "Close" : "Cancel" },
    ],
    onClose() { stage.stop(); },
  });
  use = win.el.querySelector(".modal-btns .primary");
  describe();
  redraw();
  if (chosen) requestAnimationFrame(() => { cards.get(chosen).scrollIntoView({ block: "center" }); stage.show(chosen.state); });
}

/** What the state effect of a skill or item can do. */
export const stateOps = (add: string, remove: string): any[] => [{ v: "add", l: add }, { v: "remove", l: remove }, { v: "cure", l: tr("Cure every bad state") }, { v: "dispel", l: tr("Remove every good state") }];

/** Options for a state list, under their headings. */
export function stateOpts(none?: string): any[] {
  const list: any[] = S.proj.states || [];
  const opts: any[] = none == null ? [] : [{ v: 0, l: tr(none) }];
  for (const g of stateGroupOrder(list.map(stateGroupOf))) for (const d of list) if (stateGroupOf(d) === g) opts.push({ v: d.id, l: d.id + ": " + d.name, group: g });
  return opts;
}
/** A state list with a Browse button beside it, bound to obj[key]. */
export function statePicker(obj: any, key: string, none?: string): any {
  const box = h("span", { class: "anim-pick" });
  const fill = () => {
    box.replaceChildren(sel(obj, key, stateOpts(none)), h("button", { type: "button", title: tr("See the states and choose one"), onclick(ev: any) {
      ev.preventDefault();
      openStateGallery({ mode: "pick", current: Number(obj[key]) || 0, onPick(id) {
        obj[key] = id;
        fill();
        // Tells whoever listens to the list that it changed, as a click in it would.
        box.firstElementChild.dispatchEvent(new Event("change", { bubbles: true }));
      } });
    } }, tr("Browse…")));
  };
  fill();
  return box;
}
