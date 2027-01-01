/* RPGAtlas — src/editor/database/monster-gallery.ts
   The monster galleries: every enemy, or every troop, by its picture, with what it
   does in plain words and about how strong it is. Opened to choose one, and from the
   Database's Enemies and Troops tabs to add built-in ones to the game.
   Copyright (C) 2026 RPGAtlas contributors — GPL-3.0-or-later (see LICENSE). */
/* eslint-disable @typescript-eslint/no-explicit-any */

import { t as tr } from "../i18n";
import { Assets, RA, editorState as S } from "../editor-state";
import { h, sel } from "../dom";
import { modal } from "../modals";
import { touch } from "../persistence";
import { flashStatus } from "../map-editor/status";
import { fitPicture } from "../picture-fit";
import { lazyPicture } from "../lazy-picture";
import { addBuiltInEnemies, addBuiltInTroops, missingEnemies, missingTroops, monsterStock } from "../monster-library";
import { fairWords } from "../../shared/fair-level";
import { enemyFacts, enemyThumb, membersOf, troopPicture, walkerOf } from "./monster-words";

export const enemyCategory = (proj: any, e: any): string =>
  (RA.typeList(proj, "enemyCategories").find((c: any) => c.id === Number(e.categoryId)) || { name: "Other" }).name;
export const categoryOrder = (names: string[]): string[] => {
  const list = RA.typeList(S.proj, "enemyCategories").map((c: any) => c.name), place = (n: string) => { const i = list.indexOf(n); return n === "Other" ? 999 : i < 0 ? 998 : i; };
  return [...new Set(names)].sort((a, b) => place(a) - place(b) || a.localeCompare(b));
};

interface Entry { rec: any; own: boolean; group: string; words: string }

export interface MonsterGalleryOptions {
  what: "enemy" | "troop";
  /** "pick": choose one for something. "library": add built-in ones to the project. */
  mode: "pick" | "library";
  current?: number;
  /** Hears the id of the chosen (or added) one. */
  onPick: (id: number) => void;
}
export function openMonsterGallery(o: MonsterGalleryOptions): void {
  const stock = monsterStock(), library = o.mode === "library", troops = o.what === "troop";
  const key = troops ? "troops" : "enemies", many = key, own: any[] = S.proj[key];
  const missing = () => (troops ? missingTroops : missingEnemies)(S.proj, stock);
  const homeOf = (e: Entry) => (e.own ? S.proj : stock);
  const bossy = (proj: any, t: any) => membersOf(proj, t).some((m: any) => m.boss);
  const entries: Entry[] = [];
  const list = (recs: any[], proj: any, isOwn: boolean) => {
    for (const rec of recs) {
      const members = troops ? membersOf(proj, rec) : [rec];
      const group = troops ? (bossy(proj, rec) ? "Boss fights" : "Groups") : rec.boss ? "Bosses" : enemyCategory(proj, rec);
      entries.push({ rec, own: isOwn, group, words: [rec.name, group, ...members.flatMap((m: any) => [m.name, enemyCategory(proj, m), ...enemyFacts(proj, m)])].join(" ").toLowerCase() });
    }
  };
  if (!library) list(own, S.proj, true);
  list(library ? stock[key] : missing(), stock, false);
  const has = (e: Entry) => e.own || own.some((x) => x.name === e.rec.name);
  const order = (groups: string[]) => (troops ? ["Groups", "Boss fights"].filter((g) => groups.includes(g)) : categoryOrder(groups.filter((g) => g !== "Bosses")).concat(groups.includes("Bosses") ? ["Bosses"] : []));
  const look = { group: "", find: "", withTroop: true };
  let chosen: Entry | null = entries.find((e) => e.own && e.rec.id === o.current) || null;

  // ---- the cards ----
  const grid = h("div", { class: "anim-cards monster-cards" + (troops ? " wide" : ""), role: "listbox", "aria-label": troops ? tr("Troops") : tr("Enemies") });
  const cards = new Map<Entry, any>();
  function cardOf(entry: Entry): any {
    let card = cards.get(entry);
    if (!card) {
      const paint = () => (troops ? troopPicture(membersOf(homeOf(entry), entry.rec), 190, 96) : enemyThumb(entry.rec, 96));
      card = h("button", { type: "button", class: "anim-card monster-card", role: "option", onclick: () => choose(entry), ondblclick: () => take(entry) },
        lazyPicture("monster-pic", paint), h("span", { class: "anim-card-name" }, entry.rec.name), h("span", { class: "anim-card-mark" }));
      cards.set(entry, card);
    }
    const there = has(entry);
    card.lastElementChild.textContent = library ? (there ? tr("✓ in this game") : "") : there ? "" : "built-in";
    card.classList.toggle("sel", entry === chosen);
    card.setAttribute("aria-selected", String(entry === chosen));
    return card;
  }
  function redraw() {
    const q = look.find.trim().toLowerCase().split(/\s+/).filter(Boolean);
    const shown = entries.filter((e) => (!look.group || e.group === look.group) && q.every((w) => e.words.includes(w)));
    const rows: any[] = [];
    for (const g of order([...new Set(shown.map((e) => e.group))])) {
      rows.push(h("div", { class: "anim-cards-head" }, tr(g)));
      for (const e of shown) if (e.group === g) rows.push(cardOf(e));
    }
    if (!shown.length) rows.push(h("div", { class: "dim" }, tr("No monster here is called that, or does that.")));
    grid.replaceChildren(...rows);
  }

  // ---- the chosen one ----
  const stage = h("div", { class: "monster-stage" }), title = h("strong", { class: "anim-chosen" }), about = h("div", { class: "state-about monster-about" });
  function describe() {
    title.textContent = chosen ? chosen.rec.name : troops ? tr("Choose a troop") : tr("Choose an enemy");
    if (!chosen) {
      stage.replaceChildren();
      about.replaceChildren(h("div", { class: "dim" }, tr("Click one to see what it is like.")));
    } else {
      const proj = homeOf(chosen), members = troops ? membersOf(proj, chosen.rec) : [chosen.rec];
      stage.replaceChildren(troopPicture(members, 420, 200));
      const walk = troops ? "" : walkerOf(chosen.rec);
      if (walk) stage.appendChild(h("span", { class: "monster-walker", title: tr("How it looks on the map") }, fitPicture(Assets.charFrameCanvas(Assets.charsetIndex(walk), 0, 1), 72, 72, { most: 1 })));
      const kinds = [...new Set(members)];
      // `proj` for its names, this game's heroes for how hard it is.
      about.replaceChildren(h("div", { class: "dim" }, fairWords({ ...proj, actors: S.proj.actors, classes: S.proj.classes }, members) + "."),
        ...(troops ? kinds.map((m: any) => h("div", null, h("b", null, m.name), h("ul", null, ...enemyFacts(proj, m).map((f) => h("li", null, f)))))
          : [h("ul", null, ...enemyFacts(proj, chosen.rec).map((f) => h("li", null, f)))]));
    }
    if (!use) return;
    use.disabled = !chosen;
    if (library) use.textContent = chosen && has(chosen) ? tr("Add another copy") : tr("Add to my game");
  }
  function choose(entry: Entry) {
    const was = chosen;
    chosen = entry;
    if (was) cardOf(was);
    cardOf(entry);
    describe();
  }
  /** Bring built-in ones in. Enemies can come with a troop to meet them in. */
  function bring(recs: any[]): number[] {
    if (troops) return addBuiltInTroops(S.proj, recs, stock);
    const ids = addBuiltInEnemies(S.proj, recs, stock);
    if (library && look.withTroop) {
      const names = new Set(recs.map((r) => r.name));
      const fits = missingTroops(S.proj, stock).filter((t) => membersOf(stock, t).some((m: any) => names.has(m.name)) &&
        membersOf(stock, t).every((m: any) => S.proj.enemies.some((e: any) => e.name === m.name)));
      addBuiltInTroops(S.proj, fits, stock);
      // Somebody whose usual company isn't here gets a troop of its own.
      recs.forEach((r, i) => {
        if (S.proj.troops.some((t: any) => t.enemies.includes(ids[i]))) return;
        S.proj.troops.push({ id: RA.nextId(S.proj.troops), name: r.name, enemies: [ids[i]], pages: [] });
      });
    }
    return ids;
  }
  function take(entry: Entry | null) {
    if (!entry) return;
    const id = entry.own ? entry.rec.id : bring([entry.rec])[0];
    if (!entry.own) touch();
    if (!library) win.close();
    o.onPick(id);
    if (library) { flashStatus(tr("Added {name}", { name: entry.rec.name })); redraw(); describe(); all.hidden = !missing().length; }
  }

  const counts = order([...new Set(entries.map((e) => e.group))]);
  const groups: any = [{ v: "", l: tr("Every kind ({n})", { n: entries.length }) }].concat(counts.map((g) => ({ v: g, l: tr(g) })));
  groups.stringValues = true;
  // `look` is not part of the project, so choosing a kind must not mark it changed.
  const kind = h("div", { "data-draft": "" }, sel(look, "group", groups, () => { redraw(); grid.scrollTop = 0; }));
  const find = h("input", { type: "search", placeholder: tr("Search by name, or by what they do…"), spellcheck: "false", "aria-label": tr("Search monsters"), oninput(e: any) { look.find = e.target.value; redraw(); grid.scrollTop = 0; } });
  const all = h("button", { type: "button", hidden: library && missing().length ? null : "", title: tr("Add every built-in one this game does not have yet"),
    onclick() {
      const fresh = missing();
      if (!fresh.length) return;
      const ids = bring(fresh);
      touch(); o.onPick(ids[0]); all.hidden = true; redraw(); describe();
      flashStatus(tr("Added {n} {many}", { n: fresh.length, many }));
    } }, tr("Add all that are missing"));
  let use: any = null;
  const together = library && !troops ? h("label", { class: "fld tick" }, h("input", { type: "checkbox", checked: "", onchange(e: any) { look.withTroop = e.target.checked; } }),
    h("span", { class: "tick-text" }, h("span", { class: "tick-name" }, tr("Add a troop too")), h("span", { class: "tick-hint" }, tr("Battles are fought against troops, so it can be met right away.")))) : null;
  const win = modal({
    title: library ? tr("Built-in {many}", { many }) : troops ? "Choose a troop" : "Choose an enemy",
    class: "anim-gallery", dialogKeys: true,
    content: h("div", { class: "anim-gallery-body" },
      h("div", { class: "anim-gallery-list" }, h("div", { class: "anim-gallery-bar" }, kind, find, all), grid),
      h("div", { class: "anim-gallery-stage" }, stage, title, about, together ? h("div", { "data-draft": "" }, together) : null)),
    buttons: [
      { label: library ? "Add to my game" : "Use this one", primary: true, onClick: () => take(chosen) },
      { label: library ? "Close" : "Cancel" },
    ],
  });
  use = win.el.querySelector(".modal-btns .primary");
  describe();
  redraw();
  if (chosen) requestAnimationFrame(() => cards.get(chosen!)?.scrollIntoView({ block: "center" }));
}
