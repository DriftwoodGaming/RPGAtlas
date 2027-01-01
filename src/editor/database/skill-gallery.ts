/* RPGAtlas — src/editor/database/skill-gallery.ts
   The skill gallery: every skill with its icon, what it does and how it looks in
   battle. Opened to pick a skill (what a class learns) and from Database > Skills to
   add built-in ones. Beside it the list of ready-made classes.
   Copyright (C) 2026 RPGAtlas contributors — GPL-3.0-or-later (see LICENSE). */
/* eslint-disable @typescript-eslint/no-explicit-any */

import { t as tr } from "../i18n";
import { Assets, editorState as S } from "../editor-state";
import { h, sel } from "../dom";
import { modal } from "../modals";
import { touch } from "../persistence";
import { flashStatus } from "../map-editor/status";
import { traitLevel } from "../../shared/level-traits";
import { traitWords } from "../../shared/trait-words";
import { OWN_SKILLS, addBuiltInClass, addBuiltInSkills, missingSkills, skillFacts, skillHeadingOrder, skillHeadings } from "../hero-library";
import { monsterStock } from "../monster-library";
import { animStage } from "./anim-stage";

let known: Map<string, string> | null = null;
/** The heading of one of the project's skills. Asked for every row of a list, so the
 *  built-in ones are looked through once. */
export const skillHeadingOf = (s: any): string => (known || (known = skillHeadings(monsterStock()))).get(s.name) || OWN_SKILLS;
export function sortSkillHeadings(names: string[]): string[] {
  const order = skillHeadingOrder(monsterStock());
  return [...new Set(names)].sort((a, b) => order.indexOf(a) - order.indexOf(b));
}

export interface SkillGalleryOptions {
  /** "pick": choose one for something. "library": add built-in ones to the project. */
  mode: "pick" | "library";
  current?: number;
  /** Hears the id of the chosen (or added) skill. */
  onPick: (id: number) => void;
}
export function openSkillGallery(o: SkillGalleryOptions): void {
  const stock = monsterStock(), library = o.mode === "library", headings = skillHeadings(stock);
  const headingOf = (s: any) => headings.get(s.name) || OWN_SKILLS;
  const entries: { skill: any; from: any; own: boolean; facts: string[]; words: string }[] = [];
  const list = (skills: any[], from: any, own: boolean) => {
    for (const skill of skills) {
      const facts = skillFacts(from, skill);
      entries.push({ skill, from, own, facts, words: [skill.name, headingOf(skill), skill.desc || "", ...facts].join(" ").toLowerCase() });
    }
  };
  if (!library) list(S.proj.skills, S.proj, true);
  list(library ? stock.skills : missingSkills(S.proj, stock), stock, false);
  const has = (e: any) => e.own || S.proj.skills.some((s: any) => s.name === e.skill.name);
  const look = { group: "", find: "" };
  let chosen: any = entries.find((e) => e.own && e.skill.id === o.current) || null;

  // ---- the cards ----
  const grid = h("div", { class: "anim-cards state-cards", role: "listbox", "aria-label": tr("Skills") });
  const cards = new Map<any, any>();
  function cardOf(entry: any): any {
    let card = cards.get(entry);
    if (!card) {
      card = h("button", { type: "button", class: "anim-card state-card", role: "option", onclick: () => choose(entry), ondblclick: () => take(entry) },
        Assets.iconSpan(entry.skill.icon), h("span", { class: "anim-card-name" }, entry.skill.name),
        h("span", { class: "state-card-fact" }, entry.facts[0]), h("span", { class: "anim-card-mark" }));
      cards.set(entry, card);
    }
    const there = has(entry);
    card.lastElementChild.textContent = library ? (there ? tr("✓ in this game") : "") : there ? "" : "built-in";
    card.classList.toggle("sel", entry === chosen);
    card.setAttribute("aria-selected", String(entry === chosen));
    return card;
  }
  const shownNow = () => {
    const words = look.find.trim().toLowerCase().split(/\s+/);
    return entries.filter((e) => (!look.group || headingOf(e.skill) === look.group) && words.every((w) => e.words.includes(w)));
  };
  function redraw() {
    const shown = shownNow(), rows: any[] = [];
    for (const g of sortSkillHeadings(shown.map((e) => headingOf(e.skill)))) {
      rows.push(h("div", { class: "anim-cards-head" }, tr(g)));
      for (const e of shown) if (headingOf(e.skill) === g) rows.push(cardOf(e));
    }
    if (!shown.length) rows.push(h("div", { class: "dim" }, tr("Nothing here is called that, or does that.")));
    grid.replaceChildren(...rows);
    const fresh = library ? shown.filter((e) => !has(e)).length : 0;
    all.hidden = !fresh;
    all.textContent = tr("Add these {fresh}", { fresh });
  }

  // ---- the chosen one ----
  const stage = animStage(), title = h("strong", { class: "anim-chosen" }), about = h("div", { class: "state-about" });
  function describe() {
    title.textContent = chosen ? chosen.skill.name : tr("Choose a skill");
    about.replaceChildren(...(chosen
      ? [h("div", { class: "dim" }, chosen.skill.desc || ""), h("ul", null, ...chosen.facts.map((f: string) => h("li", null, f)))]
      : [h("div", { class: "dim" }, tr("Click one to see what it does."))]));
    if (!use) return;
    use.disabled = !chosen || (library && has(chosen));
    if (library) use.textContent = chosen && has(chosen) ? tr("Already in your game") : tr("Add to my game");
  }
  function show(entry: any) {
    const anim = (entry.from.animations || []).find((a: any) => a.id === entry.skill.animationId);
    stage.stop();
    if (anim) void stage.play(anim);
  }
  function choose(entry: any) {
    const was = chosen;
    chosen = entry;
    if (was) cardOf(was);
    cardOf(entry);
    describe();
    show(entry);
  }
  function take(entry: any) {
    if (!entry || (library && has(entry))) return;
    let id = entry.skill.id;
    if (!entry.own) { [id] = addBuiltInSkills(S.proj, [entry.skill], stock); touch(); }
    if (!library) win.close();
    o.onPick(id);
    if (library) { flashStatus(tr("Added {name}", { name: entry.skill.name })); redraw(); describe(); }
  }

  const groups: any = [{ v: "", l: tr("Every skill ({n})", { n: entries.length }) }].concat(sortSkillHeadings(entries.map((e) => headingOf(e.skill))).map((g) => ({ v: g, l: tr(g) })));
  groups.stringValues = true;
  // `look` is not part of the project, so choosing a kind must not mark it changed.
  const kind = h("div", { "data-draft": "" }, sel(look, "group", groups, () => { redraw(); grid.scrollTop = 0; }));
  const find = h("input", { type: "search", placeholder: tr("Search by name, or by what it does…"), spellcheck: "false", "aria-label": tr("Search skills"), oninput(e: any) { look.find = e.target.value; redraw(); grid.scrollTop = 0; } });
  const all = h("button", { type: "button", hidden: "", title: tr("Add every skill shown here that this game does not have yet"),
    onclick() {
      const fresh = shownNow().filter((e) => !has(e)).map((e) => e.skill);
      if (!fresh.length) return;
      const ids = addBuiltInSkills(S.proj, fresh, stock);
      touch(); o.onPick(ids[0]); redraw(); describe();
      flashStatus(tr("Added {n} skills", { n: fresh.length }));
    } });
  let use: any = null;
  const win = modal({
    title: library ? "Built-in skills" : "Choose a skill",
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
  if (chosen) requestAnimationFrame(() => cards.get(chosen).scrollIntoView({ block: "center" }));
}

/** The ready-made classes: add one, or give its skills and traits to `current`. */
export function openClassGallery(current: any, onDone: (c: any) => void): void {
  const stock = monsterStock();
  const finish = (c: any, words: string) => { touch(); win.close(); onDone(c); flashStatus(words); };
  const cards = stock.classes.map((c: any) => {
    const skills = c.learnings.map((l: any) => ({ level: l.level, name: (stock.skills.find((s: any) => s.id === l.skillId) || {}).name }));
    return h("section", { class: "class-card" },
      h("div", { class: "class-card-head" }, Assets.iconSpan(c.icon), h("strong", null, c.name),
        h("span", { class: "dim" }, tr("{n} skills, {n2} traits, level 1 to {level}", { n: skills.length, n2: c.traits.length, level: skills[skills.length - 1].level }))),
      h("details", null, h("summary", null, tr("Skills")), h("p", null, skills.map((s: any) => s.level + " " + s.name).join(" · "))),
      h("details", null, h("summary", null, tr("Traits")), h("ul", null, ...c.traits.map((t: any) => h("li", null, tr("Level {traitLevel}: {traitWords}", { traitLevel: traitLevel(t), traitWords: traitWords(stock, t) }))))),
      h("div", { class: "class-card-acts" },
        h("button", { type: "button", onclick: () => finish(addBuiltInClass(S.proj, c, stock), tr("Added {name}", { name: c.name })) }, tr("Add as a new class")),
        current ? h("button", { type: "button", title: tr("{name} keeps its name, icon, stats and equipment", { name: current.name }), onclick: () => finish(addBuiltInClass(S.proj, c, stock, current), tr("{name} now has the skills and traits of the {name2}", { name: current.name, name2: c.name })) }, tr("Give its skills and traits to {name}", { name: current.name })) : null));
  });
  const win = modal({ title: "Ready-made classes", wide: true, content: h("div", { class: "class-cards" }, ...cards), buttons: [{ label: "Close" }] });
}
