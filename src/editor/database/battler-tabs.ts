/* RPGAtlas — src/editor/database/battler-tabs.ts
   The stat-driven Database tabs: Actors, Classes (with traits & learnings),
   and Skills (Enemies are in enemies-tab.ts). All built on the shared listFormTab scaffold.
   Verbatim move from the editor monolith (Phase 1 Stage C, Package 3):
   logic unchanged, closure vars routed through editor-state.ts.
   Copyright (C) 2026 RPGAtlas contributors — GPL-3.0-or-later (see LICENSE). */
/* eslint-disable @typescript-eslint/no-explicit-any */

import { t } from "../i18n";
import { sizeButton } from "../char-size";
import { Assets, RA, editorState as S } from "../editor-state";
import { characterSel } from "../art-picker";
import {
  h, tIn, nIn, sel, chk, field, row, tick, dbOpts,
  elementSelOpts, skillTypeSelOpts,
} from "../dom";
import { touch } from "../persistence";
import { customValues } from "../../shared/custom-values";
import { animationPicker } from "./animation-gallery";
import { gearEditor } from "./gear-tab";
import { openClassGallery, openSkillGallery, skillHeadingOf, sortSkillHeadings } from "./skill-gallery";
import { stateOps, statePicker } from "./state-gallery";
import { getFormula, parseFormula, powerAsFormula } from "../../shared/formula";
import {
  STAT_KEYS, listFormTab, nameRefresher, iconPickerField,
  traitsEditor, subTabs,
} from "./shared";

export const actorsTab = () => listFormTab({
  kind: "actors",
  list: () => S.proj.actors,
  blank: () => ({ id: 0, name: "Actor", classId: S.proj.classes[0].id, level: 1, charset: "hero", weaponId: 0, armorId: 0 }),
  form(e: any, box: any, redrawList: any) {
    const preview = h("span", { class: "char-preview" });
    function rp() {
      preview.innerHTML = "";
      const ci = Assets.charsetIndex(e.charset);
      if (ci >= 0) { preview.appendChild(Assets.faceCanvas(ci)); }
    }
    if (e.row !== "back") e.row = "front";
    const tabs = h("div");
    // The Equipment page depends on the class, so a new class rebuilds it.
    const drawTabs = () => {
      tabs.innerHTML = "";
      tabs.appendChild(subTabs("actors", [
        { label: t("Looks & story"), build: buildLooks },
        { label: t("Equipment"), build: () => gearEditor(e, "actor") },
        { label: t("Traits"), build: () => traitsEditor(e, t("No traits of their own. This hero only has those of their class and gear."),
          { about: t("These belong to the hero and stay with them in any class. They add to the class's traits: matching rates multiply."), levels: true }) },
      ]));
    };
    box.appendChild(row(field("Name", nameRefresher(e, redrawList)), field("Class", sel(e, "classId", dbOpts(S.proj.classes), drawTabs)),
      field("Initial level", nIn(e, "level", 1, 99)), field("Battle row", sel(e, "row", rowOpts()))));
    drawTabs();
    box.appendChild(tabs);

    function buildLooks() {
      const p = h("div");
      const size = sizeButton(() => e.charset, rp);
      p.appendChild(row(field("Sprite", characterSel(e, "charset", () => { rp(); size.refresh(); }, true)), field("Size", size.control), preview));
      if (e.maxLevel == null) e.maxLevel = 0;
      p.appendChild(row(field("Nickname (optional)", tIn(e, "nickname")), field("Highest level (0 = no limit)", nIn(e, "maxLevel", 0, 99))));
      const about = h("textarea", { rows: 3, oninput(ev: any) { e.profile = ev.target.value; touch(); } }, e.profile || "");
      p.appendChild(field("About this hero (players read it in the Status menu)", about));
      rp();
      return p;
    }
  },
});

// Battle row options (Phase 5): back row deals/takes 25% less physical
// damage and is targeted less. Absent = front, so old actors are unchanged.
function rowOpts() {
  const o: any = [{ v: "front", l: t("Front row") }, { v: "back", l: t("Back row") }];
  o.stringValues = true;
  return o;
}

export const classesTab = () => listFormTab({
  kind: "classes",
  list: () => S.proj.classes,
  extra: (show: any, current: any) => [h("button", { class: "mini", title: t("See the ready-made classes, with skills from level 1 to 99, and use them in this game"),
    onclick: () => openClassGallery(current(), show) }, t("Ready-made…"))],
  blank: () => ({ id: 0, name: "Class", icon: 0, base: { mhp: 40, mmp: 12, atk: 10, def: 9, mat: 8, mdf: 8, agi: 8 },
    growth: { mhp: 7, mmp: 2, atk: 2, def: 1.8, mat: 1.8, mdf: 1.8, agi: 1.5 }, traits: [], learnings: [] }),
  form(e: any, box: any, redrawList: any) {
    // Post-1.0 UX: name/icon stay on top; the heavy sections live on sub-tabs.
    box.appendChild(row(field("Name", nameRefresher(e, redrawList)), iconPickerField(e, redrawList)));
    e.traits = Array.isArray(e.traits) ? e.traits : [];
    box.appendChild(subTabs("classes", [
      { label: t("Stats & curve"), build: buildStats },
      { label: t("Traits"), build: buildTraits },
      { label: t("Equipment"), build: () => gearEditor(e, "class") },
      { label: t("Skills learned"), build: buildLearnings },
    ]));

    function buildStats() {
      const p = h("div");
      const bRow = h("div", { class: "frow" }), gRow = h("div", { class: "frow" });
      for (const k of STAT_KEYS) bRow.appendChild(field(k.toUpperCase(), nIn(e.base, k, 0, 9999)));
      for (const k of STAT_KEYS) gRow.appendChild(field(t("+{toUpperCase}/lv", { toUpperCase: k.toUpperCase() }), nIn(e.growth, k, 0, 999, 0.1)));
      p.appendChild(h("div", { class: "subhead", style: "margin-top:0" }, t("Base stats (level 1)")));
      p.appendChild(bRow);
      p.appendChild(h("div", { class: "subhead" }, t("Growth per level")));
      p.appendChild(gRow);
      // Stat-curve preview (Stage E "formula fields"): the engine derives each
      // battle param as floor(base + growth·(level−1)); this shows that curve live
      // as the base/growth fields above change. Equipment/traits are excluded — it
      // is the class curve, not a fully-equipped actor.
      const curveBox = h("div", { class: "stat-curve" });
      const LEVELS = [1, 25, 50, 99];
      function recomputeCurve() {
        curveBox.innerHTML = "";
        const head = h("div", { class: "sc-row sc-head" }, h("span", { class: "sc-key" }, t("Lv")));
        for (const L of LEVELS) head.appendChild(h("span", { class: "sc-cell" }, String(L)));
        curveBox.appendChild(head);
        for (const k of STAT_KEYS) {
          const rowEl = h("div", { class: "sc-row" }, h("span", { class: "sc-key" }, k.toUpperCase()));
          const base = Number(e.base[k]) || 0, g = Number(e.growth[k]) || 0;
          for (const L of LEVELS) rowEl.appendChild(h("span", { class: "sc-cell" }, String(Math.floor(base + g * (L - 1)))));
          curveBox.appendChild(rowEl);
        }
      }
      recomputeCurve();
      p.appendChild(h("div", { class: "subhead" }, t("Stat curve preview")));
      p.appendChild(h("div", { class: "dim" }, t("floor(base + growth × (level − 1)), matching the engine. Equipment and traits are not applied here.")));
      p.appendChild(curveBox);
      p.addEventListener("input", recomputeCurve); // reflect base/growth edits live
      return p;
    }

    function buildTraits() {
      // The shared M3·B traits editor (also on Enemies and States).
      return traitsEditor(e, t("No traits. This class uses the engine's normal rules."), { levels: true });
    }

    function buildLearnings() {
      const p = h("div");
      const lbox = h("div", { class: "minilist" });
      function redrawL() {
        lbox.innerHTML = "";
        (e.learnings || []).forEach((l: any, i: any) => {
          const icon = h("span", { class: "learn-icon" });
          const drawIcon = () => { const s = RA.byId(S.proj.skills, l.skillId); icon.replaceChildren(Assets.iconSpan(s ? s.icon : 0)); };
          drawIcon();
          lbox.appendChild(h("div", { class: "minirow" },
            h("span", null, t("Lv")), nIn(l, "level", 1, 99), icon, sel(l, "skillId", dbOpts(S.proj.skills), drawIcon),
            h("button", { class: "mini", title: t("See the skills and choose one"), onclick: () => openSkillGallery({ mode: "pick", current: l.skillId, onPick(id) { l.skillId = id; touch(); redrawL(); } }) }, t("Browse…")),
            h("button", { class: "mini", onclick() { e.learnings.splice(i, 1); touch(); redrawL(); } }, "✕")));
        });
        lbox.appendChild(h("div", { class: "minirow" },
          h("button", { class: "mini", onclick() {
            e.learnings = e.learnings || [];
            e.learnings.push({ level: 1, skillId: S.proj.skills[0] ? S.proj.skills[0].id : 1 });
            touch(); redrawL();
          } }, t("+ add skill")),
          (e.learnings || []).length > 1 ? h("button", { class: "mini", title: t("Put the skills in the order they are learned"), onclick() {
            e.learnings.sort((a: any, b: any) => a.level - b.level); touch(); redrawL();
          } }, t("Sort by level")) : null));
      }
      redrawL();
      p.appendChild(lbox);
      return p;
    }
  },
});

/** How long a skill needs until it can be used again in a fight on the map; 0 = by its MP. */
function cooldownField(e: any): any {
  const wait = { get v() { return e.mapCooldown || 0; }, set v(v: number) { if (Number(v) > 0) e.mapCooldown = Number(v); else delete e.mapCooldown; } };
  const f = field("Ready again on the map after (seconds)", nIn(wait, "v", 0, 600, 0.5));
  f.title = t("Only for fights right on the map (Action Combat). 0 = automatic: the more MP it costs, the longer it takes.");
  return f;
}

export const skillsTab = () => listFormTab({
  kind: "skills",
  list: () => S.proj.skills,
  groupOf: skillHeadingOf, groupOrder: sortSkillHeadings,
  extra: (show: any) => [h("button", { class: "mini", title: t("See the built-in skills and add them to this game"),
    onclick: () => openSkillGallery({ mode: "library", onPick: (id) => show(S.proj.skills.find((s: any) => s.id === id)) }) }, t("Built-in…"))],
  blank: () => ({ id: 0, name: "Skill", icon: 8, type: "magic", power: 20, mp: 5, scope: "enemy", color: "#f07030", stateId: 0, stateOp: "add", stateChance: 100 }),
  form(e: any, box: any, redrawList: any) {
    // Post-1.0 UX: General fields on one sub-tab, the optional state effect
    // and the damage preview on the other. Rebuild-on-switch keeps the
    // preview in sync with Power/Type edits made on the General panel.
    if (!e.element) e.element = RA.elementOfSkill(e);
    box.appendChild(subTabs("skills", [
      { label: t("General"), build: buildGeneral },
      { label: t("Effects & preview"), build: buildEffects },
    ]));

    function buildGeneral() {
      const p = h("div");
      p.appendChild(row(field("Name", nameRefresher(e, redrawList)), iconPickerField(e, redrawList),
        field("Type", sel(e, "type", skillTypeSelOpts())),
        field("Element", sel(e, "element", elementSelOpts())),
        field("Power", nIn(e, "power", 0, 9999)), field("MP cost", nIn(e, "mp", 0, 999)),
        // M3·B: TP — costs/gains only matter once the project uses TP
        // (System ▸ “Show TP in battle”, or any skill with a TP cost).
        field("TP cost", nIn(e, "tpCost", 0, 100)),
        field("TP gained", nIn(e, "gainTp", 0, 100))));
      p.appendChild(row(field("Scope", sel(e, "scope", [
        { v: "enemy", l: t("One enemy") }, { v: "enemies", l: t("All enemies") },
        { v: "ally", l: t("One ally") }, { v: "allies", l: t("All allies") }, { v: "self", l: t("Only the user") }])),
        tick("Revives fallen ally", chk(e, "revive")),
        // M3·C: the MZ escape effect — a "Smoke Bomb" style skill.
        tick("Escapes the battle", chk(e, "escapeBattle"))));
      p.appendChild(row(field("Description (shown when players choose it)", tIn(e, "desc"))));
      p.appendChild(h("div", { class: "dim" }, t("Revive: a heal-type ally/allies skill that targets fallen (0 HP) party members and brings them back to life with its healed amount. Ordinary heals never touch the fallen.")));
      // Battle animation + multi-hit + action-sequence hook (Phase 5).
      // Animation "(automatic)" picks a painted effect by element or name;
      // the common event runs after the skill resolves in battle.
      if (e.animationId == null) e.animationId = 0;
      if (e.hits == null) e.hits = 1;
      if (e.commonEventId == null) e.commonEventId = 0;
      p.appendChild(row(
        field("Battle animation", animationPicker(e, "animationId", "(automatic)")),
        field("Hits", nIn(e, "hits", 1, 8)),
        cooldownField(e),
        field("After-use common event", sel(e, "commonEventId", dbOpts(S.proj.commonEvents || [], "(none)")))));
      return p;
    }

    function buildEffects() {
      const p = h("div");
      if (e.stateId == null) e.stateId = 0;
      if (!e.stateOp) e.stateOp = "add";
      if (e.stateChance == null) e.stateChance = 100;
      p.appendChild(h("div", { class: "subhead", style: "margin-top:0" }, t("State effect (optional)")));
      const stateField = field("State", statePicker(e, "stateId", "(none)"));
      const whichState = () => { stateField.hidden = e.stateOp === "cure" || e.stateOp === "dispel"; };
      whichState();
      p.appendChild(row(field("Effect", sel(e, "stateOp", stateOps(t("Add state"), t("Remove state")), () => whichState())),
        stateField,
        field("Chance %", nIn(e, "stateChance", 0, 100))));
      p.appendChild(h("div", { class: "dim" }, t("Damage: physical = power + 2·ATK − 1.2·DEF · magical = power + 2·MAT − 1.5·MDF · heal = power + 1.2·MAT. The state effect rolls per target hit (see the States tab).")));
      // Damage preview (Stage E "formula fields"): plug in a reference attacker
      // stat and target defense to see the base hit for this skill, using the
      // exact engine formula (pre-variance). Updates live as Power/Type change.
      const ref = { atk: 30, def: 10 };
      const out = h("span", { class: "dmg-out" });
      function recomputeDmg() {
        const power = Number(e.power) || 0;
        const heal = e.type === "heal";
        const phys = e.type === "phys";
        let d;
        if (heal) d = power + ref.atk * 1.2;
        else if (phys) d = power + ref.atk * 2 - ref.def * 1.2;
        else d = power + ref.atk * 2 - ref.def * 1.5;
        d = Math.max(heal ? 0 : 1, Math.round(d));
        out.textContent = (heal ? t("Heals ≈ {d} HP", { d }) : t("Deals ≈ {d} HP", { d }));
      }
      const previewNum = (obj: any, key: any) => h("input", {
        type: "number", value: String(obj[key]), style: "width:64px",
        oninput(ev: any) { obj[key] = Number(ev.target.value) || 0; recomputeDmg(); },
      });
      const atkLbl = h("span", null, "");
      const defWrap = h("label", { class: "dmg-fld dmg-def" }, h("span", null, t("Target DEF/MDF")), previewNum(ref, "def"));
      function relabel() {
        atkLbl.textContent = e.type === "phys" ? t("Attacker ATK") : t("Attacker MAT");
        defWrap.style.display = e.type === "heal" ? "none" : "";
      }
      relabel();
      recomputeDmg();
      p.appendChild(h("div", { class: "subhead" }, t("Damage preview")));
      p.appendChild(h("div", { class: "dmg-preview" },
        h("label", { class: "dmg-fld" }, atkLbl, previewNum(ref, "atk")),
        defWrap, out));
      p.addEventListener("input", () => { relabel(); recomputeDmg(); });
      p.appendChild(damageFormulaEditor(e, {
        ref,
        title: t("Advanced damage (optional)"),
        noneText: t("No formula — this skill uses Power above (the classic way)."),
        okText: t("✓ The formula replaces Power (a = user, b = target, v[n] = game variables, 2d6 = dice)."),
        badTail: t("The skill uses Power until it's fixed."),
        critical: true,
        start: () => powerAsFormula(e),
      }));
      // M3·B: buffs/debuffs, permanent growth, and taught skills.
      p.appendChild(h("div", { class: "subhead" }, t("Extra effects (optional)")));
      p.appendChild(extraEffectsEditor(e));
      return p;
    }
  },
});

/** Advanced damage (Project Compass M3·A): an optional MZ-style formula that
 *  replaces the structured power when set, plus — for skills — the
 *  variance/critical companions. The sandboxed parser (decision D1) validates
 *  live, in plain language.
 *
 *  Post-2.0 it also fronts tabletop DICE: the grammar understands `2d6`,
 *  `d20`, `4d6kh3` and `roll(count, sides)`, so the ready-made rolls are one
 *  click away and "Roll it five times" shows what the dice actually do —
 *  something the static "Deals ≈" preview can't. Shared by the Skills and
 *  Items forms (the engine has always read `formula` off items too; before
 *  this only the MZ importer could put one there). */
export function damageFormulaEditor(
  e: any,
  opts: {
    ref: { atk: number; def: number };
    /** Section heading. */
    title: string;
    /** Read with no formula set. */
    noneText: string;
    /** Read when the formula compiles. */
    okText: string;
    /** Tail after the parse error ("… <this> is used until it's fixed."). */
    badTail: string;
    /** Skills carry variance + a crit flag; items only variance. */
    critical: boolean;
    /** What an empty box stands for, when a formula takes its place. */
    start?: () => string;
  },
) {
  const p = h("div");
  p.appendChild(h("div", { class: "subhead" }, opts.title));
  const verdict = h("div", { class: "dim" });
  const rollOut = h("div", { class: "dim" });
  function checkFormula() {
    const src = String(e.formula || "").trim();
    rollOut.textContent = "";
    if (!src) {
      verdict.textContent = opts.noneText;
      return;
    }
    const res = parseFormula(src);
    verdict.textContent = res.ok
      ? opts.okText
      : t("This formula can't run yet — {error}. {badTail}", { error: res.error, badTail: opts.badTail });
  }
  const fIn = h("input", {
    type: "text",
    style: "width:min(520px, 52vw)", // most formulas are longer than an ordinary field
    value: e.formula == null ? "" : e.formula,
    placeholder: t("a.atk * 4 - b.def * 2   ·   or dice: 2d6 + a.atk"),
    oninput(ev: any) {
      const v = String(ev.target.value);
      if (v.trim()) e.formula = v;
      else delete e.formula;
      touch();
      checkFormula();
    },
  });
  /** Put `src` in the box exactly as a keystroke would (commit + revalidate). */
  const setFormula = (src: string) => {
    fIn.value = src;
    e.formula = src;
    touch();
    checkFormula();
  };
  // The author's own numbers, one click each: nobody has to remember what [3] was.
  const mine = customValues(S.proj).filter((v) => v.type !== "text");
  const addTo = (src: string) => {
    const old = String(e.formula || "").trim(), base = old || (opts.start ? opts.start() : "");
    if (!old && base && !Number(e.variance)) vIn.value = String((e.variance = 15)); // as much luck as Power has
    setFormula(base ? base + " + " + src : src);
  };
  const mineRow = mine.length ? h("div", { class: "minirow", style: "flex-wrap:wrap" }, h("span", { class: "dim" }, t("Your own values:")),
    ...mine.flatMap((v) => (opts.critical ? [["a", "user"], ["b", "target"]] : [["a", "target"]]).map(([who, word]) =>
      h("button", { type: "button", class: "mini", title: t("Adds {who}.custom[{id}] to the formula", { who, id: v.id }), onclick: () => addTo(who + ".custom[" + v.id + "]") }, "+ " + v.name + " (" + word + ")")))) : null;
  checkFormula();
  if (e.variance == null) e.variance = 0;
  const vIn = nIn(e, "variance", 0, 100);
  p.appendChild(opts.critical
    ? row(
      field("Formula", fIn),
      field("Variance %", vIn),
      tick("Can critical", chk(e, "critical")),
    )
    : row(field("Formula", fIn), field("Variance %", vIn)));
  p.appendChild(verdict);
  if (mineRow) p.appendChild(mineRow);
  const DICE_PRESETS: [string, string][] = [
    ["1d6", t("a small die")],
    [t("2d6 + a.atk"), t("two dice plus Attack")],
    [t("1d8 + Math.floor(a.level / 2)"), t("a die that grows with level")],
    ["2d20kh1", t("advantage — roll twice, keep the best")],
    ["2d20kl1", t("disadvantage — roll twice, keep the worst")],
    ["4d6kh3", t("roll four, drop the lowest")],
  ];
  p.appendChild(h("div", { class: "minirow" },
    h("span", { class: "dim" }, t("Dice:")),
    ...DICE_PRESETS.map(([src, why]) =>
      h("button", { class: "mini", title: why, onclick() { setFormula(src); } }, src)),
    h("button", {
      class: "mini",
      title: t("Evaluate the formula five times with sample stats"),
      onclick() {
        const f = getFormula(e.formula);
        if (!f) { rollOut.textContent = t("Nothing to roll — fix the formula first."); return; }
        const facade = (atk: number, def: number) => ({
          atk, def, mat: atk, mdf: def, agi: 10, mhp: 100, mmp: 20,
          hp: 100, mp: 20, level: 1, luk: 10,
        });
        const rolls: number[] = [];
        for (let i = 0; i < 5; i++) {
          rolls.push(Math.round(f.eval({
            a: facade(opts.ref.atk, opts.ref.def),
            b: facade(opts.ref.atk, opts.ref.def),
            v: () => 0,
            randomInt: (n: number) => Math.floor(Math.random() * Math.max(1, n)),
          })));
        }
        rollOut.textContent =
          t("Five rolls with sample stats: {list}  (lowest {n}, highest {n2})", { list: rolls.join(", "), n: Math.min(...rolls), n2: Math.max(...rolls) });
      },
    }, t("🎲 Roll it five times"))));
  p.appendChild(rollOut);
  p.appendChild(h("div", { class: "dim" },
    t("Dice work like a tabletop game: 2d6 rolls two six-sided dice and adds them, d20 rolls one twenty-sided die. Add kh1 to keep the highest (advantage) or kl1 the lowest (disadvantage) — 4d6kh3 rolls four and drops the worst. roll(a.level, 6) rolls one die per level.")));
  return p;
}

/** M3·B: the buff/debuff + grow + learn effect lists, shared by the Skills
 *  and Items forms. Buffs raise/lower a stat ±25% per step for a few rounds;
 *  Grow adds to the stat permanently; Learn teaches a skill for good. */
export function extraEffectsEditor(e: any) {
  const wrap = h("div", { class: "minilist" });
  const statOpts = () => {
    const o: any = STAT_KEYS.map((k) => ({ v: k, l: k.toUpperCase() }));
    o.stringValues = true;
    return o;
  };
  const opOpts = () => {
    const o: any = [
      { v: "buff", l: t("Raise (buff)") }, { v: "debuff", l: t("Lower (debuff)") },
      { v: "removeBuff", l: t("Remove raise") }, { v: "removeDebuff", l: t("Remove lower") },
    ];
    o.stringValues = true;
    return o;
  };
  function redraw() {
    wrap.innerHTML = "";
    (e.buffs || []).forEach((b: any, i: number) => {
      const turnsCtl = b.op === "buff" || b.op === "debuff"
        ? [h("span", null, t("for")), nIn(b, "turns", 1, 99), h("span", null, t("rounds"))]
        : [];
      wrap.appendChild(h("div", { class: "minirow" },
        sel(b, "op", opOpts(), () => { touch(); redraw(); }),
        sel(b, "stat", statOpts()),
        ...turnsCtl,
        h("button", { class: "mini", onclick() { e.buffs.splice(i, 1); if (!e.buffs.length) delete e.buffs; touch(); redraw(); } }, "✕")));
    });
    (e.grow || []).forEach((g: any, i: number) => {
      wrap.appendChild(h("div", { class: "minirow" },
        h("span", null, t("Grow")), sel(g, "stat", statOpts()),
        h("span", null, t("by")), nIn(g, "amount", 1, 999), h("span", null, t("forever")),
        h("button", { class: "mini", onclick() { e.grow.splice(i, 1); if (!e.grow.length) delete e.grow; touch(); redraw(); } }, "✕")));
    });
    (e.learn || []).forEach((_id: any, i: number) => {
      const holder = { v: e.learn[i] };
      wrap.appendChild(h("div", { class: "minirow" },
        h("span", null, t("Teach skill")),
        sel(holder, "v", dbOpts(S.proj.skills), (v: any) => { e.learn[i] = Number(v); touch(); }),
        h("button", { class: "mini", onclick() { e.learn.splice(i, 1); if (!e.learn.length) delete e.learn; touch(); redraw(); } }, "✕")));
    });
    wrap.appendChild(h("div", null,
      h("button", { class: "mini", onclick() {
        (e.buffs || (e.buffs = [])).push({ stat: "atk", op: "buff", turns: 3 });
        touch(); redraw();
      } }, t("+ buff/debuff")),
      h("button", { class: "mini", onclick() {
        (e.grow || (e.grow = [])).push({ stat: "atk", amount: 1 });
        touch(); redraw();
      } }, t("+ permanent growth")),
      h("button", { class: "mini", onclick() {
        (e.learn || (e.learn = [])).push(S.proj.skills[0] ? S.proj.skills[0].id : 1);
        touch(); redraw();
      } }, t("+ teach a skill")),
    ));
  }
  redraw();
  return wrap;
}
