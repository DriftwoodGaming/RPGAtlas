/* RPGAtlas — src/editor/database/values-tab.ts
   Database ▸ Custom Values: an author names a value once ("Holy Power"), says where it
   belongs, and it is a field on those pages from then on. `entryExtras` puts it there.
   Copyright (C) 2026 RPGAtlas contributors — GPL-3.0-or-later (see LICENSE). */
/* eslint-disable @typescript-eslint/no-explicit-any */

import { t } from "../i18n";
import { editorState as S } from "../editor-state";
import { VALUE_LISTS, customValues, valueOf, valuesOn, type CustomValue } from "../../shared/custom-values";
import { partRules } from "../../shared/gear-parts";
import { chk, field, group, h, nIn, row, sel, tIn, tick, ticks } from "../dom";
import { listFormTab, nameRefresher } from "./shared";

/** Where the game reads the value, in words. */
export function valueUses(proj: any, id: number): string[] {
  const found: Record<string, number> = {}, note = (what: string) => { found[what] = (found[what] || 0) + 1; };
  const inFormula = new RegExp("\\b[ab]\\.custom\\[\\s*" + id + "\\s*\\]");
  const walk = (x: any): void => {
    if (!x || typeof x !== "object") return;
    if (Array.isArray(x)) { if (typeof x[0] !== "number") x.forEach(walk); return; } // not the tiles of a map
    if (x.kind === "custom" && Number(x.id) === id) note(t("event condition"));
    if (x.t === "var" && Number(x.customId) === id) note(t("Control Variable command"));
    if (typeof x.formula === "string" && inFormula.test(x.formula)) note(t("formula"));
    for (const v of Object.values(x)) if (v && typeof v === "object") walk(v);
  };
  for (const m of proj.maps || []) walk(m.events);
  for (const key of ["commonEvents", "dialogues", "troops", "skills", "items"]) walk(proj[key]);
  for (const p of (proj.gearParts && proj.gearParts.list) || []) if ((p.rows || []).some((r: any) => r.stat === "value:" + id)) note(t("prefix or suffix"));
  return Object.entries(found).map(([what, n]) => n + " × " + what);
}
/** Answers to values that are gone must not turn up under a new one. */
function forgetGone(): void {
  const known = new Set(customValues(S.proj).map((v) => String(v.id)));
  for (const { v: list } of VALUE_LISTS) for (const e of (S.proj as any)[list] || []) {
    if (!e.custom) continue;
    for (const id of Object.keys(e.custom)) if (!known.has(id)) delete e.custom[id];
    if (!Object.keys(e.custom).length) delete e.custom;
  }
}
const TYPES: any = [{ v: "number", l: t("A number") }, { v: "text", l: t("Text") }, { v: "yesno", l: t("Yes or no") }];
TYPES.stringValues = true;

export const valuesTab = () => {
  const list = () => ((S.proj as any).customValues = (S.proj as any).customValues || []);
  const intro = h("div", { class: "dim values-intro" }, t("Give your weapons, enemies, skills and so on a field of your own, such as “Holy Power” or “Made of”. Name it here once and it appears on the pages you tick. On its own it does nothing; events, formulas and plugins can read it. Nothing in RPGAtlas needs you to use this."));
  return h("div", { class: "values-page" }, intro, listFormTab({
    kind: "customValues", list, allowEmpty: true, removed: forgetGone,
    blank: () => ({ id: 0, name: "New value", type: "number", on: ["weapons"], note: "" }),
    form(v: CustomValue, box: any, redrawList: any) {
      v.on = Array.isArray(v.on) ? v.on : [];
      const how = h("div", { class: "values-use" }), script = h("li"), name = nameRefresher(v, redrawList);
      const showName = () => { script.textContent = t("In a plugin or script: game.customValue(hero, \"{name}\").", { name: v.name }); };
      name.addEventListener("input", showName);
      function explain() {
        const uses = valueUses(S.proj, v.id), lines = [t("In an event: Conditional Branch, condition type “Custom Value”.")];
        if (v.type !== "text") lines.push(t("In an event: Control Variable, Op “Custom Value”, to put it into a variable."));
        if (v.type !== "text") lines.push(t("In the formula of a skill or item: a.custom[{id}] is the user's, b.custom[{id}] the target's. The formula box has a button for it.", { id: v.id }));
        showName();
        how.replaceChildren(h("div", { class: uses.length ? "" : "values-unused" }, uses.length ? t("Used by {list}.", { list: uses.join(", ") }) : t("Nothing in this game reads it yet, so it changes nothing so far. (Plugins are not checked.)")),
          h("ul", null, ...lines.map((x) => h("li", null, x)), script),
          h("div", { class: "dim" }, v.type === "number" ? t("A hero's number is that of the hero, their class, all they wear and their states added together.")
            : v.type === "yesno" ? t("A hero's answer is yes if the hero, their class, something they wear or one of their states says yes.")
              : t("A hero's text is the first one filled in: the hero's, then their class's, then what they wear, then their states'.")));
      }
      box.append(row(field("Name", name), field("What it holds", sel(v, "type", TYPES, explain))),
        row(field("A note for yourself, shown beside the field", tIn(v, "note"))),
        group("Which pages have it", ticks(...VALUE_LISTS.map(({ v: key, l }) => {
          const on = { v: v.on.includes(key) }, box2 = chk(on, "v");
          box2.addEventListener("change", () => { v.on = VALUE_LISTS.map((x) => x.v).filter((k) => (k === key ? on.v : v.on.includes(k))); });
          return tick(l, box2);
        }))),
        group("How to use it", how));
      explain();
    },
  }));
};

/** What a page of the Database gets besides its own fields: the author's values, and
 *  "never a prefix or suffix" in a game that has them. Nothing in any other game. */
export function entryExtras(list: string, e: any, box: any): void {
  const values = valuesOn(S.proj, list);
  if (values.length) box.append(group("Your own values", h("div", { class: "frow" }, ...values.map((v) => {
    const at = {
      get v() { return valueOf(e, v); },
      set v(x: any) {
        const empty = x === "" || x === 0 || x === false;
        if (!empty) (e.custom = e.custom || {})[v.id] = x;
        else if (e.custom) { delete e.custom[v.id]; if (!Object.keys(e.custom).length) delete e.custom; }
      },
    };
    const el = v.type === "yesno" ? tick(v.name, chk(at, "v"), v.note || undefined) : field(v.name, v.type === "text" ? tIn(at, "v") : nIn(at, "v", -999999, 999999));
    if (v.note) el.title = v.note;
    return el;
  }))));
  if (partRules(S.proj) && (list === "weapons" || list === "armors" || list === "items")) {
    const at = { get v() { return !!e.noParts; }, set v(on: boolean) { if (on) e.noParts = true; else delete e.noParts; } };
    box.append(ticks(tick("Never gets a prefix or suffix", chk(at, "v"), "For one-of-a-kind treasure that should always look the same.")));
  }
}
