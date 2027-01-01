/* RPGAtlas — src/editor/database/states-tab.ts
   Database > States: what a state does, how it ends, how it looks and what is said
   about it, with a plain-words summary that follows every change. Fields that are at
   their usual value are left out of the project.
   Copyright (C) 2026 RPGAtlas contributors — GPL-3.0-or-later (see LICENSE). */
/* eslint-disable @typescript-eslint/no-explicit-any */

import { t } from "../i18n";
import { editorState as S } from "../editor-state";
import { h, tIn, nIn, sel, chk, field, row, tick, ticks, hint, elementSelOpts } from "../dom";
import { touch } from "../persistence";
import { STATE_GROUPS, STATE_LOOKS, holdOf, isGoodState, stateLength, stateLine } from "../../shared/state-rules";
import { stateGroupOf, stateGroupOrder } from "../state-library";
import { effectOpts } from "./animations-tab";
import { factsOf, openStateGallery, stateOpts, statePicker, stateStage } from "./state-gallery";
import { listFormTab, nameRefresher, iconPickerField, traitsEditor, subTabs } from "./shared";

/** `e[key]` for a field, where `usual` is what it means when it is missing. */
const optional = (e: any, key: string, usual: any) => ({
  get v() { return e[key] == null ? usual : e[key]; },
  set v(value: any) { if (value === usual) delete e[key]; else e[key] = value; },
});
const strings = (opts: any): any => { opts.stringValues = true; return opts; };

export const statesTab = () => listFormTab({
  kind: "states",
  list: () => S.proj.states,
  groupOf: stateGroupOf, groupOrder: stateGroupOrder,
  extra: (show: any) => [h("button", { class: "mini", title: t("See the built-in states and add them to this game"),
    onclick: () => openStateGallery({ mode: "library", onPick: (id) => show(S.proj.states.find((d: any) => d.id === id)) }) }, t("Built-in…"))],
  blank: () => ({ id: 0, name: "State", icon: 12, color: "#a050d8", restrict: "none", hpTurn: 0, minTurns: 2, maxTurns: 4, removeAtEnd: true }),
  form(e: any, outer: any, redrawList: any) {
    const colorIn = h("input", { type: "color", value: e.color || "#a050d8", oninput(ev2: any) { e.color = ev2.target.value; touch(); } });
    const heading = tIn(e, "group");
    heading.setAttribute("list", "state-headings");
    heading.setAttribute("placeholder", t("None"));
    heading.addEventListener("change", redrawList);
    const names = stateGroupOrder(STATE_GROUPS.concat(S.proj.states.map((d: any) => String(d.group || "")).filter(Boolean)));

    // The summary, in the words players read in the Status menu.
    const summary = h("div", { class: "state-summary" });
    let said = "";
    function sumUp() {
      const facts = factsOf(e, S.proj.states), lines = [(isGoodState(e) ? t("Good to have · {stateLength}", { stateLength: stateLength(e) }) : t("Bad to have · {stateLength}", { stateLength: stateLength(e) }))].concat(facts.length ? facts : [t("Does nothing by itself yet")]);
      if (lines.join("\n") === said) return;
      said = lines.join("\n");
      summary.replaceChildren(h("strong", null, lines[0]), h("ul", null, ...lines.slice(1).map((f) => h("li", null, f))));
    }
    const box = h("div", { oninput: sumUp, onchange: sumUp, onclick: () => queueMicrotask(sumUp) });
    outer.appendChild(box);

    box.appendChild(row(field("Name", nameRefresher(e, redrawList)), iconPickerField(e, redrawList), field("Color", colorIn),
      field("Heading", h("span", null, heading, h("datalist", { id: "state-headings" }, ...names.map((v) => h("option", { value: v })))))));
    box.appendChild(summary);
    sumUp();
    box.appendChild(subTabs("states", [
      { label: t("General"), build: buildGeneral },
      { label: t("Removal"), build: buildRemoval },
      // M3·B: states can carry traits while active (Silence/Blind-style).
      { label: t("Traits"), build: () => traitsEditor(e, t("No traits. This state only does what General says.")) },
      { label: t("Look & Messages"), build: buildLook },
    ]));

    function buildGeneral() {
      const p = h("div");
      const oftenField = field("How often (% of turns)", nIn(optional(e, "restrictChance", 100), "v", 1, 100));
      const often = () => { oftenField.hidden = !holdOf(e); };
      if (e.restrict == null) e.restrict = "none";
      p.appendChild(row(
        field("Restriction", sel(e, "restrict", [
          { v: "none", l: t("None") }, { v: "act", l: t("Cannot act") }, { v: "foe", l: t("Attacks its enemies on its own") },
          { v: "any", l: t("Attacks anyone, friend or foe") }, { v: "ally", l: t("Attacks its own side") }], often)),
        oftenField,
        field("Good or bad?", sel({ get v() { return isGoodState(e) ? "good" : "bad"; }, set v(v: string) { e.good = v === "good"; } }, "v", strings([{ v: "bad", l: t("Bad to have") }, { v: "good", l: t("Good to have") }])))));
      often();
      p.appendChild(row(field("HP per turn %", nIn(e, "hpTurn", -100, 100)),
        field("Min turns", nIn(e, "minTurns", 1, 99)), field("Max turns", nIn(e, "maxTurns", 1, 99)),
        field("Damage is", sel(optional(e, "element", ""), "v", strings([{ v: "", l: t("(plain)") }].concat(elementSelOpts()))))));
      p.appendChild(hint("Negative HP per turn hurts each round (poison), positive heals (regen). Stats, hit chance, immunities and much more are on the Traits tab. Skills and items give a state or take it away: set that on their tabs."));
      p.appendChild(h("div", { class: "subhead" }, t("Special powers")));
      p.appendChild(row(
        field("Soaks up damage (% of max HP, 0 = no)", nIn(optional(e, "absorb", 0), "v", 0, 999)),
        field("Survives a deadly blow with % HP (0 = no)", nIn(optional(e, "lastStand", 0), "v", 0, 100)),
        field("Spreads to friends (% each turn, 0 = no)", nIn(optional(e, "spread", 0), "v", 0, 100))));
      return p;
    }

    function buildRemoval() {
      // M3·B: the MZ state-timing set — battle end, walking, damage, restriction.
      const p = h("div");
      p.appendChild(ticks(
        tick("Lasts until something ends it", chk(optional(e, "forever", false), "v"), "Its turns don't count down."),
        tick("Removed after battle", chk(e, "removeAtEnd"), "The state ends when the battle does."),
        tick("Removed when stunned", chk(optional(e, "removeByRestriction", false), "v"), "Ends the moment a cannot-act state lands."),
        tick("Safe from cure-alls", chk(optional(e, "stays", false), "v"), "“Cure every bad state” and “Remove every good state” leave it alone.")));
      p.appendChild(row(
        field("Steps to walk it off (0 = never)", nIn(optional(e, "stepsToRemove", 0), "v", 0, 9999)),
        field("Chance % removed when hit (0 = never)", nIn(optional(e, "removeByDamage", 0), "v", 0, 100))));

      p.appendChild(h("div", { class: "subhead" }, t("When its time runs out")));
      p.appendChild(row(
        field("Turns into", statePicker(optional(e, "becomes", 0), "v", "(nothing)")),
        field("HP change % (−100 = falls)", nIn(optional(e, "endHp", 0), "v", -100, 100))));

      p.appendChild(h("div", { class: "subhead" }, t("Ended by damage of this kind")));
      const melts = (key: string) => ({
        get v() { return (e.endedBy || []).includes(key); },
        set v(on: boolean) {
          const rest = (e.endedBy || []).filter((k: string) => k !== key).concat(on ? [key] : []);
          if (rest.length) e.endedBy = rest; else delete e.endedBy;
        },
      });
      p.appendChild(ticks(...elementSelOpts().map((o: any) => tick(o.l, chk(melts(o.v), "v")))));

      p.appendChild(h("div", { class: "subhead" }, t("States it takes away when it lands")));
      const chips = h("div", { class: "state-chips" });
      function redraw() {
        const now: number[] = e.replaces || [];
        const add = { v: 0 };
        chips.replaceChildren(
          ...now.map((id) => {
            const d = S.proj.states.find((s: any) => s.id === id);
            return h("button", { type: "button", class: "mini", title: t("Leave it alone after all"), onclick() {
              e.replaces = now.filter((x) => x !== id);
              if (!e.replaces.length) delete e.replaces;
              touch(); redraw();
            } }, (d ? d.name + " ✕" : t("State {id} ✕", { id })));
          }),
          sel(add, "v", stateOpts(t("+ add a state…")).filter((o) => o.v !== e.id && !now.includes(o.v)), (id: number) => {
            if (!id) return;
            e.replaces = now.concat(id);
            touch(); redraw();
          }));
      }
      redraw();
      p.appendChild(chips);
      p.appendChild(hint("Haste ends Slowed, for example, and one fighting style ends the other."));
      return p;
    }

    function buildLook() {
      const p = h("div"), stage = stateStage(), show = () => stage.show(e);
      const words = (label: string, key: string, when: "add" | "held" | "end") => {
        const input = tIn(e, key);
        // The line the game says when this is left empty.
        input.setAttribute("placeholder", stateLine({ ...e, [key]: "" }, when, "{name}"));
        input.addEventListener("change", () => { if (!e[key]) delete e[key]; });
        return field(label, input);
      };
      p.appendChild(h("div", { class: "state-look" },
        h("div", null,
          field("The fighter", sel(optional(e, "motion", ""), "v", strings(STATE_LOOKS.slice()), show)),
          field("Effect when it lands", sel(optional(e, "effect", ""), "v", strings([{ v: "", l: t("(automatic)") }].concat(effectOpts())), show)),
          h("button", { type: "button", class: "mini", onclick: show }, t("▶ Play again")),
          tick("Show the turns left", chk(optional(e, "showTurns", false), "v"), "A small number on its icon in battle.")),
        stage.el));
      const full = (el: any) => { el.classList.add("full"); return el; };
      p.appendChild(h("div", { class: "subhead" }, t("Messages")));
      p.appendChild(full(words(t("When it lands"), "msgAdd", "add")));
      p.appendChild(full(words(t("When it decides the turn"), "msgHeld", "held")));
      p.appendChild(full(words(t("When it ends"), "msgEnd", "end")));
      p.appendChild(full(field("Description for the Status menu", tIn(e, "desc"))));
      p.appendChild(hint("Write {name} where the fighter's name goes. Leave a line empty for the usual words."));
      requestAnimationFrame(show);
      return p;
    }
  },
});
