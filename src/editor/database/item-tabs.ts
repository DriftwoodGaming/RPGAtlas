/* RPGAtlas — src/editor/database/item-tabs.ts
   The equipment/inventory Database tabs: Items, Weapons, Armors, Troops, and
   Common Events. All built on the shared listFormTab scaffold; Common Events
   embeds the shared command-list widget.
   Verbatim move from the editor monolith (Phase 1 Stage C, Package 3):
   logic unchanged, closure vars routed through editor-state.ts.
   Copyright (C) 2026 RPGAtlas contributors — GPL-3.0-or-later (see LICENSE). */
/* eslint-disable @typescript-eslint/no-explicit-any */

import { t as tr } from "../i18n";
import { RA, editorState as S } from "../editor-state";
import { WEAPON_AIMS } from "../../shared/weapon-aim.js";
import { WEAPON_STYLES } from "../../shared/weapon-moves";
import { h, tIn, nIn, sel, chk, field, group, row, tick, ticks, dbOpts, switchOpts, typeSelOpts, MUSIC_OPTS } from "../dom";
import { touch } from "../persistence";
import { animationPicker } from "./animation-gallery";
import { cutOpts } from "./battle-cut-preview";
import { fairWords } from "../../shared/fair-level";
import { openGearGallery } from "./gear-gallery";
import { gearHeading, sortGearHeadings } from "../gear-library";
import { openMonsterGallery } from "./monster-gallery";
import { unleashEditor } from "./unleash-editor";
import { enemyThumb, membersOf, troopPicture } from "./monster-words";
import { stateOps, statePicker } from "./state-gallery";
import { cmdListWidget } from "../event-editor/command-list";
import { STAT_KEYS, listFormTab, nameRefresher, iconPickerField, subTabs, traitsEditor } from "./shared";
import { kindOfType, typeOfPiece, type GearKind } from "../../shared/equip-slots";
import { damageFormulaEditor, extraEffectsEditor } from "./battler-tabs";

export const itemsTab = () => listFormTab({
  kind: "items",
  list: () => S.proj.items,
  blank: () => ({ id: 0, name: "Item", icon: 24, price: 50, hp: 50, mp: 0, desc: "" }),
  form(e: any, box: any, redrawList: any) {
    // Rarity tag (Types tab planning list) — organisational only, 0 = none.
    if (e.rarityId == null) e.rarityId = 0;
    box.appendChild(row(field("Name", nameRefresher(e, redrawList)), iconPickerField(e, redrawList), field("Price", nIn(e, "price", 0)),
      field("Rarity", sel(e, "rarityId", typeSelOpts("itemRarities", "(none)")))));
    const desc = field("Description", tIn(e, "desc"));
    desc.classList.add("full");
    box.appendChild(desc);
    box.appendChild(row(field("Restores HP", nIn(e, "hp", 0, 9999)), field("Restores MP", nIn(e, "mp", 0, 9999))));
    box.appendChild(ticks(
      tick("Revives fallen ally", chk(e, "revive"), "Works only on a fallen (0 HP) ally, bringing them back with the “Restores HP” amount. Other items can't be used on the fallen."),
      // M3·C: the MZ escape effect — a Smoke Bomb item.
      tick("Escapes the battle", chk(e, "escapeBattle"), "The party runs away when it is used, like a smoke bomb."),
      // Post-1.1: story items — their own tab when item categories are on.
      tick("Key item (story item)", chk(e, "keyItem"), "Players can look at it but never use it up.")));
    // M3·B: state add/cure (the Antidote pattern) + TP + buff/grow/learn extras.
    if (e.stateId == null) e.stateId = 0;
    if (!e.stateOp) e.stateOp = "remove";
    if (e.stateChance == null) e.stateChance = 100;
    box.appendChild(h("div", { class: "subhead" }, tr("State effect (optional)")));
    const stateField = field("State", statePicker(e, "stateId", "(none)"));
    const whichState = () => { stateField.hidden = e.stateOp === "cure" || e.stateOp === "dispel"; };
    whichState();
    box.appendChild(row(
      field("Effect", sel(e, "stateOp", stateOps(tr("Add state"), tr("Cure state")), whichState)),
      stateField,
      field("Chance %", nIn(e, "stateChance", 0, 100)),
      field("TP given", nIn(e, "gainTp", 0, 100))));
    // Advanced recovery: the engine has always evaluated an item's `formula`
    // (menus.ts useItemOn — it ADDS to the flat Restores HP, with the item's
    // variance), but only the MZ importer could ever put one there. Now that
    // formulas speak tabletop dice a "2d4 + 2" potion is worth authoring, so
    // the field is here — same sandboxed parser, same live plain-language check.
    box.appendChild(damageFormulaEditor(e, {
      ref: { atk: 30, def: 10 },
      title: tr("Advanced recovery (optional)"),
      noneText: tr("No formula — this item restores exactly the amounts above (the classic way)."),
      okText: tr("✓ The formula's result is ADDED to Restores HP (a and b are both the ally using it, 2d6 = dice)."),
      badTail: tr("Only the flat amounts above are used until it's fixed."),
      critical: false,
    }));
    box.appendChild(h("div", { class: "subhead" }, tr("Extra effects (optional)")));
    box.appendChild(extraEffectsEditor(e));
  },
});

/** The equipment types that hold weapons, or armor. */
function slotOpts(kind: GearKind): any[] {
  return RA.typeList(S.proj, "equipTypes").filter((x: any) => kindOfType(x) === kind).map((x: any) => ({ v: x.id, l: x.name }));
}
/** What a weapon or armor does besides its stats. */
function gearTraits(e: any) {
  return group("Traits", traitsEditor(e, tr("No traits. It only adds the stats above."), {
    gear: true,
    about: tr("What the hero gets while wearing it: a fire ring that halves Fire damage, a sword that can poison. For a two-handed weapon, add Equipment ▸ Keeps empty: Shield."),
  }));
}

/** One line of text as wide as the page. */
function longField(label: string, input: any) {
  const el = field(label, input);
  el.classList.add("long");
  return el;
}
/** The parts the Weapons and Armors tabs share: headings, the gallery, stats and what the piece does. */
const gearTab = (kind: GearKind) => ({
  groupOf: (e: any) => gearHeading(S.proj, kind, e),
  groupOrder: (names: string[]) => sortGearHeadings(S.proj, kind, names),
  extra: (show: any) => [h("button", { class: "mini", title: (kind === "weapon" ? tr("See the ready-made weapons and add some to this game") : tr("See the ready-made armor and add some to this game")),
    onclick: () => openGearGallery(kind, (id) => show((kind === "weapon" ? S.proj.weapons : S.proj.armors).find((x: any) => x.id === id))) }, tr("Built-in…"))],
});
function gearRest(e: any, kind: GearKind, animation?: any): any[] {
  const pr = h("div", { class: "frow" }), unleash = unleashEditor(e, kind);
  for (const k of STAT_KEYS) { if (e.params[k] == null) e.params[k] = 0; pr.appendChild(field(k.toUpperCase() + " +", nIn(e.params, k, -999, k === "mhp" || k === "mmp" ? 9999 : 999))); }
  pr.addEventListener("input", unleash.refresh); // its strength comes from the stats
  if (e.desc == null) e.desc = "";
  return [pr, ...(animation ? [animation] : []), longField(tr("Description"), tIn(e, "desc")), unleash.el, gearTraits(e)];
}

export const weaponsTab = () => listFormTab({
  ...gearTab("weapon"),
  kind: "weapons",
  list: () => S.proj.weapons,
  blank: () => ({ id: 0, name: "Weapon", icon: 48, price: 100, wtypeId: 1, params: { atk: 5 } }),
  form(e: any, box: any, redrawList: any) {
    e.params = e.params || {};
    if (e.rarityId == null) e.rarityId = 0;
    const slots = slotOpts("weapon");
    // Worth asking only in a game with more than one place for a weapon.
    if (slots.length > 1 && !slots.some((o: any) => o.v === e.etypeId)) e.etypeId = typeOfPiece(S.proj, "weapon", e);
    box.appendChild(row(field("Name", nameRefresher(e, redrawList)), iconPickerField(e, redrawList),
      field("Type", sel(e, "wtypeId", typeSelOpts("weaponTypes"))),
      ...(slots.length > 1 ? [field("Equip slot", sel(e, "etypeId", slots))] : []), field("Price", nIn(e, "price", 0)),
      field("Rarity", sel(e, "rarityId", typeSelOpts("itemRarities", "(none)")))));
    // Normal-attack battle animation (Phase 5). "(default FX)" = legacy hit FX.
    if (e.animationId == null) e.animationId = 0;
    // How it moves in fights on the map (Action Combat), when it differs from its type.
    const styles: any = [{ v: "", l: tr("(like its type)") }, ...WEAPON_STYLES.map((s) => ({ v: s.id, l: s.name }))];
    styles.stringValues = true;
    const own = (key: string): { v: string } => ({ get v() { return e[key] || ""; }, set v(v: string) { if (v) e[key] = v; else delete e[key]; } });
    const aims: any = [{ v: "", l: tr("(automatic)") }, ...WEAPON_AIMS.map((a) => ({ v: a.id, l: a.label }))];
    aims.stringValues = true;
    box.append(...gearRest(e, "weapon", h("div", { class: "frow" }, field("Attack animation", animationPicker(e, "animationId", "(automatic)")), field("On the map it moves like", sel(own("mapStyle"), "v", styles)), field("Its picture points", sel(own("mapAim"), "v", aims)))));
  },
});

export const armorsTab = () => listFormTab({
  ...gearTab("armor"),
  kind: "armors",
  list: () => S.proj.armors,
  blank: () => ({ id: 0, name: "Armor", icon: 56, price: 80, atypeId: 1, etypeId: 4, params: { def: 4 } }),
  form(e: any, box: any, redrawList: any) {
    e.params = e.params || {};
    if (e.rarityId == null) e.rarityId = 0;
    box.appendChild(row(field("Name", nameRefresher(e, redrawList)), iconPickerField(e, redrawList), field("Price", nIn(e, "price", 0))));
    box.appendChild(row(field("Type", sel(e, "atypeId", typeSelOpts("armorTypes"))),
      field("Equip slot", sel(e, "etypeId", slotOpts("armor"))),
      field("Rarity", sel(e, "rarityId", typeSelOpts("itemRarities", "(none)")))));
    box.append(...gearRest(e, "armor"));
  },
});

export const troopsTab = () => listFormTab({
  kind: "troops",
  list: () => S.proj.troops,
  pictureOf(t: any) {
    const members = membersOf(S.proj, t), first = members.find((m: any) => m.boss) || members[0];
    return { key: first ? first.sprite + first.color : "", paint: () => (first ? enemyThumb(first, 26) : null) };
  },
  extra: (show: any) => [h("button", { class: "mini", title: tr("See the built-in groups of monsters and add them to this game"),
    onclick: () => openMonsterGallery({ what: "troop", mode: "library", onPick: (id) => show(S.proj.troops.find((t: any) => t.id === id)) }) }, tr("Built-in…"))],
  blank: () => ({ id: 0, name: "Troop", enemies: [], pages: [] }),
  form(e: any, box: any, redrawList: any) {
    // Post-1.0 UX: name stays on top; members and battle-event pages live on
    // sub-tabs. curPage sits at form scope so switching sub-tabs (or back)
    // keeps the selected battle-event page.
    box.appendChild(field("Name", nameRefresher(e, redrawList)));
    // How it will look, and about how hard it will be.
    const stage = h("div", { class: "troop-stage" }), hard = h("div", { class: "troop-fair" });
    function lineUp() {
      const members = membersOf(S.proj, e);
      stage.replaceChildren(members.length ? troopPicture(members, 560, 170) : h("div", { class: "dim" }, tr("Nobody is in this troop yet. Choose its members below.")));
      hard.textContent = members.length ? tr("{fairWords} · {reduce} EXP · {reduce2} {n}", { fairWords: fairWords(S.proj, members), reduce: members.reduce((s: number, m: any) => s + (Number(m.exp) || 0), 0), reduce2: members.reduce((s: number, m: any) => s + (Number(m.gold) || 0), 0), n: S.proj.system.currency || "gold" }) : "";
    }
    lineUp();
    box.appendChild(stage);
    box.appendChild(hard);
    e.pages = Array.isArray(e.pages) ? e.pages : [];
    let curPage = e.pages[0] || null;
    box.appendChild(subTabs("troops", [
      { label: tr("Members"), build: buildMembers },
      { label: tr("Battle events"), build: buildBattleEvents },
    ]));
    return;

    function buildMembers() {
      const p = h("div");
      const mbox = h("div", { class: "troop-slots" });
      // M3·C: per-slot "hidden at start" (revealed by the Enemy Appear
      // command). Stored sparsely — no hidden slots, no field.
      const hiddenSet = new Set<number>(e.hiddenSlots || []);
      const syncHidden = () => {
        const list = [...hiddenSet].filter((i) => i < e.enemies.length).sort((a, b) => a - b);
        if (list.length) e.hiddenSlots = list;
        else delete e.hiddenSlots;
      };
      function redrawM() {
        mbox.innerHTML = "";
        for (let i = 0; i < 4; i++) {
          const slot = { v: e.enemies[i] || 0 };
          const slotBox = mbox.appendChild(h("div", { class: "troop-slot" }));
          slotBox.appendChild(field(tr("Slot {n}", { n: i + 1 }), sel(slot, "v", dbOpts(S.proj.enemies, "(empty)"), () => {
            // hiddenSlots indexes the COMPACTED enemies array (that's what the
            // battle reads), while these are four fixed grid slots. Leaving a
            // gap used to shift every flag onto the wrong enemy — or drop it
            // silently while the checkbox stayed ticked. Translate as we
            // collect, then redraw so grid and array line up again.
            const arr: any[] = [];
            const moved = new Set<number>();
            mbox.querySelectorAll("select").forEach((s2: any, gridIndex: number) => {
              const v = Number(s2.value);
              if (!v) return;
              if (hiddenSet.has(gridIndex)) moved.add(arr.length);
              arr.push(v);
            });
            e.enemies = arr;
            hiddenSet.clear();
            moved.forEach((x) => hiddenSet.add(x));
            syncHidden();
            touch();
            redrawM();
            lineUp();
            redrawList();
          })));
          const member = RA.byId(S.proj.enemies, e.enemies[i]);
          slotBox.appendChild(h("div", { class: "troop-slot-row" },
            h("span", { class: "troop-slot-pic" }, member ? enemyThumb(member, 64) : null),
            h("button", { type: "button", class: "mini", title: tr("Choose by looking at pictures"), onclick() {
              openMonsterGallery({ what: "enemy", mode: "pick", current: e.enemies[i], onPick(id) {
                if (i < e.enemies.length) e.enemies[i] = id; else e.enemies.push(id);
                touch(); redrawM(); lineUp(); redrawList();
              } });
            } }, tr("Browse…"))));
          // An empty slot can't be hidden — the flag would be thrown away by
          // syncHidden while the box still looked ticked.
          const empty = i >= e.enemies.length;
          slotBox.appendChild(tick("Hidden at start", h("input", {
            type: "checkbox",
            title: empty ? tr("Pick an enemy for this slot first") : tr("Start this enemy hidden (reveal it with Enemy Appear)"),
            onchange(ev2: any) {
              if (ev2.target.checked) hiddenSet.add(i);
              else hiddenSet.delete(i);
              syncHidden();
              touch();
            },
            ...(empty ? { disabled: "" } : {}),
            ...(hiddenSet.has(i) ? { checked: "" } : {}),
          })));
        }
      }
      redrawM();
      p.appendChild(h("div", { class: "subhead", style: "margin-top:0" }, tr("Members (up to 4)")));
      p.appendChild(mbox);
      p.appendChild(h("div", { class: "dim" }, tr("A hidden member joins the fight when a battle event runs “Enemy Appear” on its slot.")));
      p.appendChild(h("div", { class: "subhead" }, tr("Into battle")));
      const own = { get v() { return e.transition || ""; }, set v(id: string) { if (id) e.transition = id; else delete e.transition; } };
      p.appendChild(field("Screen effect when this battle starts", sel(own, "v", cutOpts({ v: "", l: tr("Same as other battles") }))));
      const song = { get v() { return e.music || ""; }, set v(key: string) { if (key) e.music = key; else delete e.music; } };
      const songs: any = [{ v: "", l: tr("Same as other battles") } as any].concat(MUSIC_OPTS());
      songs.stringValues = true;
      p.appendChild(field("Music in this battle", sel(song, "v", songs)));
      p.appendChild(h("div", { class: "dim" }, tr("Give a boss an entrance of its own. The effects can be watched on the System tab, under “Battles”.")));
      return p;
    }

    function buildBattleEvents() {
      const p = h("div");
      // ---- battle-event pages (Phase 5): commands that run mid-battle ----
      const pageBar = h("div", { class: "troop-pagebar" });
      const pageBody = h("div");
      function blankPage() {
        return { cond: { turn: { a: 1, b: 0 } }, span: "battle", commands: [] };
      }
      function redrawPages() {
        pageBar.innerHTML = "";
        e.pages.forEach((pg: any, i: any) => {
          pageBar.appendChild(h("button", { class: "mini" + (pg === curPage ? " sel" : ""),
            onclick() { curPage = pg; redrawPages(); } }, tr("Page {n}", { n: i + 1 })));
        });
        pageBar.appendChild(h("button", { class: "mini", title: tr("Add a battle-event page"), onclick() {
          const pg = blankPage();
          e.pages.push(pg); curPage = pg; touch(); redrawPages();
        } }, tr("+ page")));
        if (curPage) {
          pageBar.appendChild(h("button", { class: "mini danger", title: tr("Delete this page"), onclick() {
            e.pages.splice(e.pages.indexOf(curPage), 1);
            curPage = e.pages[0] || null;
            touch(); redrawPages();
          } }, tr("× delete")));
        }
        redrawPageBody();
      }
      function redrawPageBody() {
        pageBody.innerHTML = "";
        const pg = curPage;
        if (!pg) {
          pageBody.appendChild(h("div", { class: "dim" },
            tr("No battle events. Add a page to run event commands mid-battle when its condition is met (boss dialogue, reinforcement switches, phase changes…).")));
          return;
        }
        pg.cond = pg.cond || {};
        if (!["battle", "turn", "moment"].includes(pg.span)) pg.span = "battle";
        pg.commands = Array.isArray(pg.commands) ? pg.commands : [];
        const c = pg.cond;
        // condition editors: each block is optional; ALL set blocks must hold
        c.turn = c.turn || { a: 0, b: 0 };
        c.enemyHpBelow = c.enemyHpBelow || { index: 0, pct: 0 };
        c.actorHpBelow = c.actorHpBelow || { actorId: 0, pct: 0 };
        if (c.switchId == null) c.switchId = 0;
        pageBody.appendChild(row(
          field("Turn a (0 = off)", nIn(c.turn, "a", 0, 999)),
          field("+ every b turns", nIn(c.turn, "b", 0, 999)),
          // M3·C: the MZ "Turn End" condition — only the between-turns
          // check can fire the page.
          tick("Only at turn end", chk(c, "turnEnd")),
          field("Span", sel(pg, "span", [
            { v: "battle", l: tr("Once per battle") },
            { v: "turn", l: tr("Once per turn") },
            { v: "moment", l: tr("Each time it becomes true") },
          ]))));
        pageBody.appendChild(row(
          field("Enemy slot", sel(c.enemyHpBelow, "index",
            e.enemies.map((eid: any, i: any) => {
              const en = RA.byId(S.proj.enemies, eid);
              return { v: i, l: (en ? tr("Slot {n} · {name}", { n: i + 1, name: en.name }) : tr("Slot {n}", { n: i + 1 })) };
            }))),
          field("enemy HP ≤ % (0 = off)", nIn(c.enemyHpBelow, "pct", 0, 100)),
          field("Actor", sel(c.actorHpBelow, "actorId", dbOpts(S.proj.actors, "(off)"))),
          field("actor HP ≤ %", nIn(c.actorHpBelow, "pct", 0, 100)),
          field("Switch ON", sel(c, "switchId", switchOpts()))));
        pageBody.appendChild(h("div", { class: "subhead" }, tr("Commands (run while the battle pauses)")));
        pageBody.appendChild(cmdListWidget(() => pg.commands, { snapshot() {} }).el);
      }
      p.appendChild(pageBar);
      p.appendChild(pageBody);
      redrawPages();
      return p;
    }
  },
});

export const commonEventsTab = () => listFormTab({
  kind: "commonEvents",
  list: () => S.proj.commonEvents,
  allowEmpty: true,
  blank: () => RA.defaultCommonEvent(),
  form(e: any, box: any, redrawList: any) {
    e.commands = Array.isArray(e.commands) ? e.commands : [];
    e.trigger = ["none", "auto", "parallel"].includes(e.trigger) ? e.trigger : "none";
    e.switchId = Math.max(0, Number(e.switchId) || 0);
    box.appendChild(h("div", { class: "subhead" }, tr("Common event settings")));
    box.appendChild(row(
      field("Name", nameRefresher(e, redrawList)),
      field("Trigger", sel(e, "trigger", [
        { v: "none", l: tr("None") },
        { v: "auto", l: tr("Autorun") },
        { v: "parallel", l: tr("Parallel") },
      ])),
      field("Activation switch", sel(e, "switchId", switchOpts())),
    ));
    box.appendChild(h("div", { class: "dim" },
      tr("Autorun and Parallel run while the selected switch is ON. Choose (none) to keep the trigger always active. Direct calls run regardless of this switch.")));
    box.appendChild(h("div", { class: "subhead" }, tr("Contents")));
    box.appendChild(cmdListWidget(() => e.commands, { snapshot() {} }).el);
  },
});
