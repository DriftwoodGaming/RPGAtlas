/* RPGAtlas — src/editor/database/unleash-editor.ts
   Weapon Unleash and Armor Unleash in Database ▸ Weapons and ▸ Armors: which skills a
   piece uses by itself, when and how often. The rules are in shared/unleash.ts.
   Copyright (C) 2026 RPGAtlas contributors — GPL-3.0-or-later (see LICENSE). */
/* eslint-disable @typescript-eslint/no-explicit-any */

import { t as tr } from "../i18n";
import type { GearKind } from "../../shared/equip-slots";
import { ARMOR_MOMENTS, WEAPON_MOMENTS, gearStrength, unleashBonus, unleashWords } from "../../shared/unleash";
import { Assets, RA, editorState as S } from "../editor-state";
import { dbOpts, field, group, h, hint, nIn, row, sel, tIn } from "../dom";
import { touch } from "../persistence";
import { openSkillGallery } from "./skill-gallery";

const texts = (list: { v: string; l: string }[]): any => Object.assign(list.slice(), { stringValues: true });
const USUAL = { when: "", element: "", aim: "", gear: 100, power: 100, lowHp: 0, times: 0, say: "" };

/** The section, and `refresh` for when the stats above it change. */
export function unleashEditor(piece: any, kind: GearKind): { el: any; refresh: () => void } {
  const rows = h("div", { class: "unleash-list" }), title = kind === "weapon" ? tr("Weapon Unleash") : tr("Armor Unleash");
  let lines: (() => void)[] = [];
  const refresh = () => lines.forEach((f) => f());

  function one(u: any, i: number) {
    for (const [k, v] of Object.entries(USUAL)) if (u[k] == null) u[k] = v;
    const icon = h("span", { class: "learn-icon" }), words = h("div", { class: "unleash-words" }), strength = h("div", { class: "dim" });
    const say = () => {
      const s = RA.byId(S.proj.skills, u.skillId), by = unleashBonus(piece, u);
      words.textContent = unleashWords(S.proj, kind, u) || tr("Never goes off. Choose a skill and a chance.");
      strength.textContent = [
        tr("Its strength is {n}.", { n: gearStrength(piece) }),
        by ? tr("It adds {n} to the wearer's Attack and Magic while they use the skill.", { n: by }) : tr("None of it counts."),
        s && s.type === "heal" ? tr("Its healing grows with Magic.") : "",
      ].filter(Boolean).join(" ");
    };
    const skill = () => { const s = RA.byId(S.proj.skills, u.skillId); icon.replaceChildren(Assets.iconSpan(s ? s.icon : 0)); say(); };
    lines.push(say);
    const elements = texts([{ v: "", l: tr("Any element") }].concat(RA.typeList(S.proj, "elements").map((e: any) => ({ v: e.key, l: e.name }))));
    const line = tIn(u, "say");
    line.placeholder = tr("{name}'s {gear} unleashes {skill}!");
    const message = field("Message in battle (optional)", line);
    message.classList.add("long");
    const el = h("div", { class: "unleash-row" },
      h("div", { class: "unleash-head" }, icon, words,
        h("button", { type: "button", class: "mini danger", title: tr("Remove this skill"), onclick() { piece.unleash.splice(i, 1); if (!piece.unleash.length) delete piece.unleash; touch(); redraw(); } }, tr("Remove"))),
      row(
        field("Skill", h("span", { class: "unleash-skill" }, sel(u, "skillId", dbOpts(S.proj.skills, tr("(choose a skill)")), skill),
          h("button", { type: "button", class: "mini", title: tr("See the skills and choose one"),
            onclick: () => openSkillGallery({ mode: "pick", current: u.skillId, onPick(id) { u.skillId = id; touch(); redraw(); } }) }, tr("Browse…")))),
        field("Chance %", nIn(u, "chance", 1, 100)),
        field("When", sel(u, "when", texts(kind === "weapon" ? WEAPON_MOMENTS : ARMOR_MOMENTS))),
        ...(kind === "armor" ? [field("Only by element", sel(u, "element", elements))] : [])),
      row(
        field("Aimed at", sel(u, "aim", texts([{ v: "", l: tr("As the skill says") }, { v: "all", l: tr("Everybody on that side") }, { v: "self", l: tr("The wearer (helping skills)") }]))),
        field(tr("Counts the {kind}'s strength %", { kind }), nIn(u, "gear", 0, 999)),
        field("Skill strength %", nIn(u, "power", 0, 999)),
        field("Only below HP % (0 = always)", nIn(u, "lowHp", 0, 100)),
        field("Times a battle (0 = no limit)", nIn(u, "times", 0, 99))),
      message, strength);
    el.addEventListener("input", say);
    el.addEventListener("change", say);
    skill();
    return el;
  }
  function redraw() {
    lines = [];
    rows.replaceChildren(...(piece.unleash || []).map(one));
  }
  redraw();
  const about = kind === "weapon"
    ? tr("Skills the weapon sometimes uses by itself when its wearer attacks. They cost no MP. The hero's own stats count, and so does the weapon: a better weapon makes the same skill stronger.")
    : tr("Skills the armor sometimes uses by itself when its wearer is hit. They cost no MP. A robe can heal the whole party when fire hits it: choose Group Heal, and Fire under “Only by element”.");
  const el = group(title, hint(about), rows, h("button", { type: "button", class: "mini", onclick() {
    piece.unleash = piece.unleash || [];
    piece.unleash.push({ skillId: (S.proj.skills[0] || { id: 0 }).id, chance: 20 });
    touch(); redraw();
  } }, tr("+ Add a skill to unleash")));
  return { el, refresh };
}
