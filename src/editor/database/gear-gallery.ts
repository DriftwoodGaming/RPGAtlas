/* RPGAtlas — src/editor/database/gear-gallery.ts
   The gallery of ready-made weapons and armor: every piece with its icon, stats and
   what it unleashes. Opened from Database > Weapons and > Armors to add some of them
   to the game.
   Copyright (C) 2026 RPGAtlas contributors — GPL-3.0-or-later (see LICENSE). */
/* eslint-disable @typescript-eslint/no-explicit-any */

import { t } from "../i18n";
import type { GearKind } from "../../shared/equip-slots";
import { rarityColor } from "../../shared/rarity";
import { unleashesOf } from "../../shared/unleash";
import { Assets, editorState as S } from "../editor-state";
import { h, sel } from "../dom";
import { addBuiltInGear, gearFacts, gearHeading, gearList, gearStats, sortGearHeadings } from "../gear-library";
import { flashStatus } from "../map-editor/status";
import { modal } from "../modals";
import { monsterStock } from "../monster-library";
import { touch } from "../persistence";
import { animStage } from "./anim-stage";

export function openGearGallery(kind: GearKind, onAdd: (id: number) => void): void {
  const stock = monsterStock(), what = kind === "weapon" ? "weapons" : "armor";
  const entries = gearList(stock, kind).map((piece) => {
    const facts = gearFacts(stock, kind, piece), heading = gearHeading(stock, kind, piece);
    return { piece, facts, heading, special: unleashesOf(piece).length > 0, words: [piece.name, heading, piece.desc || "", ...facts].join(" ").toLowerCase() };
  }).sort((a, b) => a.piece.price - b.piece.price);
  type Entry = (typeof entries)[number];
  let names = new Set<string>();
  const count = () => { names = new Set(gearList(S.proj, kind).map((x) => x.name)); };
  const has = (e: Entry) => names.has(e.piece.name);
  count();
  const look = { group: "", find: "" };
  let chosen: Entry | null = null;

  const grid = h("div", { class: "anim-cards state-cards", role: "listbox", "aria-label": t("Ready-made {what}", { what }) });
  const cards = new Map<Entry, any>();
  function cardOf(entry: Entry): any {
    let card = cards.get(entry);
    if (!card) {
      const color = rarityColor(stock, entry.piece);
      card = h("button", { type: "button", class: "anim-card state-card", role: "option", onclick: () => choose(entry), ondblclick: () => add([entry]) },
        Assets.iconSpan(entry.piece.icon), h("span", { class: "anim-card-name", style: color ? "color:" + color : null }, entry.piece.name),
        h("span", { class: "state-card-fact" }, (entry.special ? t("{gearStats} · Unleash", { gearStats: gearStats(entry.piece) }) : gearStats(entry.piece))), h("span", { class: "anim-card-mark" }));
      cards.set(entry, card);
    }
    card.lastElementChild.textContent = has(entry) ? t("✓ in this game") : "";
    card.classList.toggle("sel", entry === chosen);
    card.setAttribute("aria-selected", String(entry === chosen));
    return card;
  }
  const shownNow = () => {
    const words = look.find.trim().toLowerCase().split(/\s+/);
    return entries.filter((e) => (!look.group || (look.group === "*" ? e.special : e.heading === look.group)) && words.every((w) => e.words.includes(w)));
  };
  function redraw() {
    const shown = shownNow(), rows: any[] = [];
    for (const g of sortGearHeadings(stock, kind, shown.map((e) => e.heading))) {
      rows.push(h("div", { class: "anim-cards-head" }, t(g)));
      for (const e of shown) if (e.heading === g) rows.push(cardOf(e));
    }
    if (!shown.length) rows.push(h("div", { class: "dim" }, t("Nothing here is called that, or does that.")));
    grid.replaceChildren(...rows);
    const fresh = shown.filter((e) => !has(e)).length;
    all.hidden = !fresh;
    all.textContent = t("Add these {fresh}", { fresh });
  }

  const stage = animStage(), title = h("strong", { class: "anim-chosen" }), about = h("div", { class: "state-about" });
  function describe() {
    title.textContent = chosen ? chosen.piece.name : (kind === "weapon" ? t("Choose a weapon") : t("Choose a piece of armor"));
    about.replaceChildren(...(chosen
      ? [h("div", { class: "dim" }, chosen.piece.desc || ""), h("ul", null, ...chosen.facts.map((f) => h("li", null, f))), h("div", { class: "dim" }, t("Costs {price} in a shop.", { price: chosen.piece.price }))]
      : [h("div", { class: "dim" }, t("Click one to see what it does. A skill it unleashes is shown here."))]));
    use.disabled = !chosen || has(chosen);
    use.textContent = chosen && has(chosen) ? t("Already in your game") : t("Add to my game");
  }
  function choose(entry: Entry) {
    const was = chosen;
    chosen = entry;
    if (was) cardOf(was);
    cardOf(entry);
    describe();
    stage.stop();
    const [first] = unleashesOf(entry.piece), skill = first && stock.skills.find((s: any) => s.id === first.skillId);
    const anim = skill && stock.animations.find((a: any) => a.id === skill.animationId);
    if (anim) void stage.play(anim);
  }
  function add(some: Entry[]) {
    const fresh = some.filter((e) => !has(e));
    if (!fresh.length) return;
    const ids = addBuiltInGear(S.proj, kind, fresh.map((e) => e.piece), stock);
    touch(); count(); onAdd(ids[0]); redraw(); describe();
    flashStatus((fresh.length > 1 ? t("Added {n} pieces", { n: fresh.length }) : t("Added {name}", { name: fresh[0].piece.name })));
  }

  const groups: any = [{ v: "", l: t("Everything ({n})", { n: entries.length }) }, { v: "*", l: t("Unleashes a skill ({n})", { n: entries.filter((e) => e.special).length }) }]
    .concat(sortGearHeadings(stock, kind, entries.map((e) => e.heading)).map((g) => ({ v: g, l: t(g) })));
  groups.stringValues = true;
  // `look` is not part of the project, so choosing a kind must not mark it changed.
  const kinds = h("div", { "data-draft": "" }, sel(look, "group", groups, () => { redraw(); grid.scrollTop = 0; }));
  const find = h("input", { type: "search", placeholder: t("Search by name, or by what it does…"), spellcheck: "false", "aria-label": t("Search {what}", { what }), oninput(e: any) { look.find = e.target.value; redraw(); grid.scrollTop = 0; } });
  const all = h("button", { type: "button", hidden: "", title: t("Add every piece shown here that this game does not have yet"), onclick: () => add(shownNow()) });
  const win = modal({
    title: t("Built-in {what}", { what }),
    class: "anim-gallery", dialogKeys: true,
    content: h("div", { class: "anim-gallery-body" },
      h("div", { class: "anim-gallery-list" }, h("div", { class: "anim-gallery-bar" }, kinds, find, all), grid),
      h("div", { class: "anim-gallery-stage" }, stage.el, title, about)),
    buttons: [{ label: "Add to my game", primary: true, onClick: () => { if (chosen) add([chosen]); } }, { label: "Close" }],
    onClose() { stage.stop(); },
  });
  const use = win.el.querySelector(".modal-btns .primary");
  describe();
  redraw();
}
