/* RPGAtlas — src/editor/database/enemies-tab.ts
   Database > Enemies: how a monster looks (in battle and on the map), how strong it
   is, what it does on its turns, and what makes it special, with a summary in plain
   words that follows every change.
   Copyright (C) 2026 RPGAtlas contributors — GPL-3.0-or-later (see LICENSE). */
/* eslint-disable @typescript-eslint/no-explicit-any */

import { t as tr } from "../i18n";
import { Assets, RA, editorState as S } from "../editor-state";
import { enemyColor, enemySel } from "../art-picker";
import { h, tIn, nIn, sel, chk, field, row, tick, ticks, dbOpts, switchOpts, typeSelOpts } from "../dom";
import { fitPicture } from "../picture-fit";
import { touch } from "../persistence";
import { partChoice } from "./part-choice";
import { fairWords } from "../../shared/fair-level";
import { categoryOrder, enemyCategory, openMonsterGallery } from "./monster-gallery";
import { enemyFacts, enemyThumb, walkerOf } from "./monster-words";
import { enemyStore, foeForm } from "../foe-form";
import { stateOpts } from "./state-gallery";
import { listFormTab, nameRefresher, subTabs, traitsEditor } from "./shared";

const strings = (opts: any): any => { opts.stringValues = true; return opts; };
/** `a[key]` for a field; its usual value is left out of the project. */
const optional = (a: any, key: string, usual: any) => ({
  get v() { return a[key] == null ? usual : a[key]; },
  set v(value: any) { if (value === usual || value === false) delete a[key]; else a[key] = value === true ? 1 : value; },
});

/** What a row of the Actions list can be. A skill is "s" and its id. */
function whatOpts(): any {
  const skills = S.proj.skills.slice();
  const opts: any[] = [
    { v: "attack", l: tr("Attack"), group: tr("Everyone can") }, { v: "guard", l: tr("Guard"), group: tr("Everyone can") },
    { v: "wait", l: tr("Wait (and say something)"), group: tr("Everyone can") }, { v: "call", l: tr("Call for help…"), group: tr("Everyone can") }, { v: "flee", l: tr("Run away"), group: tr("Everyone can") },
  ];
  const kinds: [string, (s: any) => boolean][] = [
    [tr("Skills: attacks"), (s) => s.type === "phys"], [tr("Skills: helping its side"), (s) => s.type === "heal"], [tr("Skills: magic"), () => true],
  ];
  const done = new Set<any>();
  for (const [group, fits] of kinds) for (const s of skills) if (!done.has(s) && fits(s)) { done.add(s); opts.push({ v: "s" + s.id, l: s.id + ": " + s.name, group }); }
  return strings(opts);
}
const COND_KINDS: any = strings([
  { v: "always", l: tr("Any time") },
  { v: "turn", l: tr("On turn…") },
  { v: "hpBelow", l: tr("HP is low"), group: tr("Itself") },
  { v: "hpAbove", l: tr("HP is high"), group: tr("Itself") },
  { v: "mpBelow", l: tr("MP is low"), group: tr("Itself") },
  { v: "stateSelf", l: tr("Has a state"), group: tr("Itself") },
  { v: "friendHurt", l: tr("A friend is hurt"), group: tr("The others") },
  { v: "heroHurt", l: tr("A hero is hurt"), group: tr("The others") },
  { v: "alone", l: tr("It is alone"), group: tr("The others") },
  { v: "notAlone", l: tr("It has company"), group: tr("The others") },
  { v: "random", l: tr("By chance"), group: tr("The game") },
  { v: "partyLevel", l: tr("Party level"), group: tr("The game") },
  { v: "switch", l: tr("A switch is ON"), group: tr("The game") },
]);
const AIMS: any = strings([
  { v: "", l: tr("Anyone") }, { v: "weak", l: tr("The weakest hero") }, { v: "strong", l: tr("The healthiest hero") },
  { v: "magic", l: tr("The best magic user") }, { v: "fresh", l: tr("Someone without its state") },
]);
function blankCond(kind: string): any {
  if (kind === "turn") return { kind, a: 1, b: 0 };
  if (kind === "stateSelf") return { kind, stateId: S.proj.states[0] ? S.proj.states[0].id : 1 };
  if (kind === "partyLevel") return { kind, a: 5 };
  if (kind === "switch") return { kind, switchId: 1 };
  return kind === "alone" || kind === "notAlone" ? { kind } : { kind, pct: 50 };
}
function condFields(cond: any): any {
  const wrap = h("span", { class: "cond-fields" }), word = (s: string) => wrap.appendChild(h("span", null, s));
  if (!cond || cond.kind === "always" || cond.kind === "alone" || cond.kind === "notAlone") return wrap;
  if (cond.kind === "turn") {
    wrap.appendChild(nIn(cond, "a", 0, 999)); word(tr("then every")); wrap.appendChild(nIn(cond, "b", 0, 999)); word(tr("turns (0 = just once)"));
  } else if (cond.kind === "stateSelf") wrap.appendChild(sel(cond, "stateId", stateOpts()));
  else if (cond.kind === "partyLevel") { wrap.appendChild(nIn(cond, "a", 1, 99)); word(tr("or higher")); }
  else if (cond.kind === "switch") wrap.appendChild(sel(cond, "switchId", switchOpts()));
  else { wrap.appendChild(nIn(cond, "pct", 0, 100)); word(cond.kind === "hpAbove" ? tr("% or more") : cond.kind === "random" ? "%" : tr("% or less")); }
  return wrap;
}

export const enemiesTab = () => listFormTab({
  kind: "enemies",
  list: () => S.proj.enemies,
  groupOf: (e: any) => (e.boss ? "Bosses" : enemyCategory(S.proj, e)),
  groupOrder: (names: string[]) => categoryOrder(names.filter((n) => n !== "Bosses")).concat(names.includes("Bosses") ? ["Bosses"] : []),
  pictureOf: (e: any) => ({ key: e.sprite + e.color, paint: () => enemyThumb(e, 26) }),
  extra: (show: any) => [h("button", { class: "mini", title: tr("See the built-in monsters and add them to this game"),
    onclick: () => openMonsterGallery({ what: "enemy", mode: "library", onPick: (id) => show(S.proj.enemies.find((e: any) => e.id === id)) }) }, tr("Built-in…"))],
  blank: () => ({ id: 0, name: "Enemy", sprite: "slime", color: enemyColor("slime"),
    stats: { mhp: 30, atk: 10, def: 6, mat: 5, mdf: 5, agi: 6 }, exp: 10, gold: 10, actions: [{ skillId: 0, weight: 5 }] }),
  form(e: any, outer: any, redrawList: any) {
    // Who it is stays on top; the rest is on sub-tabs.
    const preview = h("span", { class: "enemy-preview" });
    function rp() {
      const walk = walkerOf(e);
      preview.replaceChildren(fitPicture(Assets.enemyCanvas(e.sprite, e.color, Assets.enemySize(e.sprite, 120)), 132, 132, { pad: true }));
      if (walk) preview.appendChild(h("span", { class: "enemy-walker", title: tr("How it looks on the map: “{assetLabel}”", { assetLabel: Assets.assetLabel(walk) }) },
        fitPicture(Assets.charFrameCanvas(Assets.charsetIndex(walk), 0, 1), 64, 64, { most: 1 })));
    }
    // The summary, in the words the galleries use too.
    const summary = h("div", { class: "state-summary" });
    let said = "";
    function sumUp() {
      const lines = [fairWords(S.proj, [e])].concat(enemyFacts(S.proj, e));
      if (lines.join("\n") === said) return;
      said = lines.join("\n");
      summary.replaceChildren(h("strong", null, lines[0]), h("ul", null, ...lines.slice(1).map((f) => h("li", null, f))));
    }
    // Typing a number must stay quick, so the sum is done once the typing pauses.
    let later: any = 0;
    const soon = () => { clearTimeout(later); later = setTimeout(sumUp, 250); };
    const box = h("div", { oninput: soon, onchange: soon, onclick: soon });
    outer.appendChild(box);

    const colorIn = h("input", { type: "color", value: e.color || "#5aa84f", oninput(ev2: any) { e.color = ev2.target.value; touch(); rp(); }, onchange: redrawList });
    if (e.categoryId == null) e.categoryId = 0;
    let was = e.sprite;
    box.appendChild(h("div", { class: "enemy-head" }, preview, h("div", null,
      row(field("Name", nameRefresher(e, redrawList)),
        field("Category", sel(e, "categoryId", typeSelOpts("enemyCategories", "(none)"), redrawList))),
      row(field("Sprite", enemySel(e, "sprite", () => {
        // A new picture brings its own colour, unless somebody mixed one.
        if (!e.color || e.color === enemyColor(was)) { e.color = enemyColor(e.sprite); colorIn.value = e.color; }
        was = e.sprite;
        rp(); redrawList();
      })), field("Color", h("span", { class: "enemy-color" }, colorIn,
        h("button", { type: "button", class: "mini", title: tr("The colour this picture was painted in"), onclick(ev: any) {
          ev.preventDefault();
          e.color = enemyColor(e.sprite); colorIn.value = e.color; touch(); rp(); redrawList();
        } }, tr("Natural"))))),
      ticks(tick("This is a boss", chk(e, "boss"), "Shows a wide health bar with its name at the top of the battle, opens the battle with its name, and gives it a bigger end. Its strength comes from its stats, as always.")))));
    box.appendChild(summary);
    box.appendChild(subTabs("enemies", [
      { label: tr("Stats & rewards"), build: buildStats },
      { label: tr("Actions (AI)"), build: buildActions },
      { label: tr("On the map"), build: () => h("div", null,
        h("div", { class: "dim" }, tr("How it behaves in fights right on the map (Action Combat). Every event that uses this enemy starts out like this, and can still be changed on its own.")),
        foeForm(enemyStore(e))) },
      // M3·B: enemies carry their own traits (element/state rates, counters…).
      { label: tr("Traits"), build: () => traitsEditor(e, tr("No traits. This enemy uses the engine's normal rules.")) },
    ]));
    rp();
    sumUp();
    return;

    function buildStats() {
      const p = h("div");
      const st = h("div", { class: "frow" });
      for (const k of ["mhp", "mmp", "atk", "def", "mat", "mdf", "agi", "luk"]) st.appendChild(field(k.toUpperCase(), nIn(e.stats, k, 0, 99999)));
      p.appendChild(st);
      p.appendChild(h("div", { class: "dim" }, tr("Leave MMP at 0 and its skills cost it nothing. Give it some, and it can run out of magic.")));
      p.appendChild(row(field("EXP reward", nIn(e, "exp", 0)), field("Gold reward", nIn(e, "gold", 0))));
      // Multi-currency wallet: flat per-victory payouts on top of the gold
      // above. No roll — every defeat pays every row.
      p.appendChild(h("div", { class: "subhead" }, tr("Currency rewards")));
      const cbox = h("div", { class: "minilist" });
      function redrawC() {
        cbox.innerHTML = "";
        (e.currencyRewards || []).forEach((r: any, i: any) => {
          cbox.appendChild(h("div", { class: "minirow" },
            sel(r, "currencyId", typeSelOpts("currencyTypes")),
            h("span", null, "×"), nIn(r, "amount", 1, 9999999),
            h("button", { class: "mini", onclick() {
              e.currencyRewards.splice(i, 1);
              if (!e.currencyRewards.length) delete e.currencyRewards;
              touch(); redrawC();
            } }, "✕")));
        });
        cbox.appendChild(h("button", { class: "mini", onclick() {
          // Default a new row to the first wallet currency (Gems in a fresh
          // project) — the classic gold field above already covers id 1.
          const list = RA.typeList(S.proj, "currencyTypes");
          const first = list.find((t: any) => t.id > 1) || list[0];
          (e.currencyRewards || (e.currencyRewards = [])).push({ currencyId: first ? first.id : 1, amount: 1 });
          touch(); redrawC();
        } }, tr("+ add currency")));
      }
      redrawC();
      p.appendChild(cbox);
      p.appendChild(h("div", { class: "dim" },
        tr("Paid every time this enemy is defeated, on top of the gold above — e.g. a dragon that always leaves 2 Gems.")));
      // M3·C: victory drops — each row is one "1 in N" roll on defeat.
      p.appendChild(h("div", { class: "subhead" }, tr("Drops")));
      const dbox = h("div", { class: "minilist" });
      const dropArr = (kind: any) =>
        kind === "weapon" ? S.proj.weapons : kind === "armor" ? S.proj.armors : S.proj.items;
      function redrawD() {
        dbox.innerHTML = "";
        (e.drops || []).forEach((d: any, i: any) => {
          const entry = h("span");
          const parts = partChoice(d, () => d);
          entry.appendChild(sel(d, "id", dbOpts(dropArr(d.kind)), parts.redraw));
          dbox.appendChild(h("div", { class: "minirow" },
            sel(d, "kind", [{ v: "item", l: tr("Item") }, { v: "weapon", l: tr("Weapon") }, { v: "armor", l: tr("Armor") }], () => {
              const arr = dropArr(d.kind);
              d.id = arr.length ? arr[0].id : 0;
              touch(); redrawD();
            }),
            entry,
            h("span", null, tr("1 in")), nIn(d, "denominator", 1, 1000), parts.el,
            h("button", { class: "mini", onclick() {
              e.drops.splice(i, 1);
              if (!e.drops.length) delete e.drops;
              touch(); redrawD();
            } }, "✕")));
        });
        dbox.appendChild(h("button", { class: "mini", onclick() {
          (e.drops || (e.drops = [])).push({ kind: "item", id: S.proj.items.length ? S.proj.items[0].id : 1, denominator: 2 });
          touch(); redrawD();
        } }, tr("+ add drop")));
      }
      redrawD();
      p.appendChild(dbox);
      p.appendChild(h("div", { class: "dim" }, tr("Each drop is rolled when this enemy is defeated — “1 in 2” lands about half the time.")));
      return p;
    }

    function buildActions() {
      const p = h("div"), abox = h("div", { class: "enemy-actions" });
      const shares = new Map<any, any>();
      /** How often each row comes up while all of them can be used. */
      function redrawShares() {
        const total = e.actions.reduce((s: number, a: any) => s + (Number(a.weight) || 1), 0);
        for (const [a, el] of shares) el.textContent = tr("about {n}%", { n: Math.round(((Number(a.weight) || 1) * 100) / total) });
      }
      function card(a: any, i: number): any {
        const skill = a.act ? null : RA.byId(S.proj.skills, a.skillId);
        const what = {
          get v() { return a.act || (a.skillId ? "s" + a.skillId : "attack"); },
          set v(v: string) {
            delete a.act; delete a.enemyId;
            a.skillId = /^s\d/.test(v) ? Number(v.slice(1)) : 0;
            if (v === "attack" || a.skillId) return;
            a.act = v;
            if (v === "call") a.enemyId = e.id;
          },
        };
        const share = h("span", { class: "dim enemy-share", title: tr("How often it does this while it can do everything on the list") });
        shares.set(a, share);
        const weight = nIn(a, "weight", 1, 99);
        weight.addEventListener("input", redrawShares);
        const kind = { v: (a.cond && a.cond.kind) || "always" };
        const hurts = !a.act && (!skill || (skill.type !== "heal" && skill.scope === "enemy" && !skill.escapeBattle));
        const line = (...kids: any[]) => h("div", { class: "minirow" }, ...kids);
        const move = (to: number) => () => { const [m] = e.actions.splice(i, 1); e.actions.splice(to, 0, m); touch(); redrawA(); };
        const say = tIn(optional(a, "say", ""), "v");
        say.placeholder = tr("Nothing special");
        return h("div", { class: "enemy-action" },
          line(h("b", { class: "enemy-action-no" }, String(i + 1)),
            sel(what, "v", whatOpts(), redrawA),
            a.act === "call" ? sel(a, "enemyId", dbOpts(S.proj.enemies)) : null,
            h("label", { class: "enemy-inline" }, tr("How often"), weight), share,
            h("span", { class: "enemy-action-btns" },
              h("button", { class: "mini", title: tr("Move up"), "aria-label": tr("Move up"), ...(i ? {} : { disabled: "" }), onclick: move(i - 1) }, "↑"),
              h("button", { class: "mini", title: tr("Move down"), "aria-label": tr("Move down"), ...(i < e.actions.length - 1 ? {} : { disabled: "" }), onclick: move(i + 1) }, "↓"),
              h("button", { class: "mini danger", title: tr("Delete this action"), "aria-label": tr("Delete this action"), onclick() { e.actions.splice(i, 1); touch(); redrawA(); } }, "✕"))),
          line(h("label", { class: "enemy-inline" }, tr("When"), sel(kind, "v", COND_KINDS, (k: string) => {
            if (k === "always") delete a.cond; else a.cond = blankCond(k);
            touch(); redrawA();
          })), condFields(a.cond),
            h("label", { class: "enemy-inline", title: tr("0 = as often as it likes") }, tr("At most"), nIn(optional(a, "times", 0), "v", 0, 99), tr("times a battle"))),
          line(hurts ? h("label", { class: "enemy-inline" }, tr("Aims at"), sel(optional(a, "aim", ""), "v", AIMS)) : null,
            hurts || (skill && skill.scope === "enemies") ? h("label", { class: "enemy-inline", title: tr("It spends a turn getting ready, and players are told what is coming") }, chk(optional(a, "ready", false), "v"), tr("Warns one turn before")) : null,
            h("label", { class: "enemy-inline enemy-say", title: tr("Write {name} where its name should be") }, tr("Says"), say)));
      }
      function redrawA() {
        e.actions = e.actions || [];
        shares.clear();
        abox.replaceChildren(...e.actions.map(card));
        if (!e.actions.length) abox.appendChild(h("div", { class: "dim" }, tr("Nothing here: it just attacks.")));
        redrawShares();
      }
      redrawA();
      p.appendChild(h("div", { class: "dim" }, tr("Each turn it picks one of these, as long as what is written under “When” is true. A bigger “How often” number makes a row come up more.")));
      p.appendChild(abox);
      p.appendChild(h("button", { class: "mini", onclick() { e.actions.push({ skillId: 0, weight: 3 }); touch(); redrawA(); } }, tr("+ add action")));
      return p;
    }
  },
});
