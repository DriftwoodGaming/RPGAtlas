/* RPGAtlas — src/editor/event-editor/map-enemy.ts
   The first section of the event window, "Enemy on the map": one button turns an event
   into an enemy that is fought right where it stands (Action Combat). Also the ready-made
   event "Map Enemy", which asks the same few questions.
   Copyright (C) 2026 RPGAtlas contributors — GPL-3.0-or-later (see LICENSE). */
/* eslint-disable @typescript-eslint/no-explicit-any */

import { t } from "../i18n";
import { Assets, RA, editorState as S } from "../editor-state";
import { chk, field, h, nIn, sel, switchOpts, tick } from "../dom";
import { fitPicture } from "../picture-fit";
import { openMonsterGallery } from "../database/monster-gallery";
import { walkerOf } from "../database/monster-words";
import { eventStore, openFoeDialog, strengthWords } from "../foe-form";
import { FOE_KINDS, foeKind, foeOf, foeSentence } from "../../shared/map-foe";

const strings = (opts: any): any => { opts.stringValues = true; return opts; };
const enemyOf = (page: any): any => RA.byId(S.proj.enemies, Number(page.combat.enemyId));

/** The page becomes this enemy, with its picture and its way to move. */
export function becomeEnemy(page: any, enemy: any): void {
  const fresh = !page.combat || !page.combat.enabled, before = !fresh && enemyOf(page);
  const look = walkerOf(enemy);
  // Somebody who chose another picture for it keeps that.
  if (look && (!page.charset || fresh || (before && page.charset === walkerOf(before)))) page.charset = look;
  page.combat = fresh ? { enabled: true, enemyId: enemy.id, rewards: true, ...(page.commands.length ? {} : { runs: true }) } : { ...page.combat, enemyId: enemy.id };
  // What was set up for one kind of enemy rarely suits another.
  if (before && before !== enemy) delete page.combat.own;
  if (!fresh) return;
  page.moveType = "fixed";
  page.priority = "same";
  if (page.trigger === "auto" || page.trigger === "parallel") page.trigger = "action";
}
export function pickEnemy(current: number, onPick: (enemy: any) => void): void {
  openMonsterGallery({ what: "enemy", mode: "pick", current, onPick: (id) => { const e = RA.byId(S.proj.enemies, id); if (e) onPick(e); } });
}

const AFTER: any = strings([
  { v: "", l: t("Gone until the next visit") }, { v: "ever", l: t("Gone for good") }, { v: "back", l: t("Comes back after a while") },
  { v: "A", l: t("Self-Switch A goes ON") }, { v: "B", l: t("Self-Switch B goes ON") }, { v: "C", l: t("Self-Switch C goes ON") }, { v: "D", l: t("Self-Switch D goes ON") },
]);
/** What is left of the settings once an enemy is chosen. `redraw` runs when the picture or
 *  the rows change. */
export function enemyFields(page: any, redraw: () => void, wide = false): any[] {
  const c = page.combat, enemy = enemyOf(page);
  const line = (label: string, control: any) => (wide ? field(label, control) : h("div", { class: "prop-row" }, h("span", { class: "prop-label" }, label), h("div", { class: "prop-ctrl" }, control)));
  const store = enemy && eventStore(enemy, page), foe = enemy && foeOf(enemy, c);
  const kind: any = store && { get v() { return store.now().kind; }, set v(v: string) { store.write({ kind: v }); } };
  const after: any = {
    get v() { return c.defeatSelfSwitch || c.gone || ""; },
    set v(v: string) {
      delete c.gone; delete c.defeatSelfSwitch;
      if (v.length === 1) c.defeatSelfSwitch = v; else if (v) c.gone = v;
    },
  };
  const says = h("div", { class: "foe-says" }), hard = h("div", { class: "foe-hard" });
  if (foe) {
    says.textContent = foeSentence(enemy.name, foe);
    hard.textContent = strengthWords(enemy, foe);
  }
  return [
    h("div", { class: "foe-card" },
      h("span", { class: "char-preview" }, ...(Assets.charsetIndex(page.charset) >= 0 ? [fitPicture(Assets.charFrameCanvas(Assets.charsetIndex(page.charset), 0, 1), 72, 72, { most: 2 })] : [])),
      h("div", null, h("b", null, enemy ? enemy.name : t("Nobody yet")),
        h("button", { type: "button", class: "mini", onclick(e: any) { e.preventDefault(); pickEnemy(c.enemyId, (x) => { becomeEnemy(page, x); redraw(); }); } }, enemy ? t("Another enemy…") : t("Choose an enemy…")))),
    ...(enemy ? [
      line(t("Character"), sel(kind, "v", strings(FOE_KINDS.map((k) => ({ v: k.id, l: k.name }))), redraw)),
      h("div", { class: "dim" }, foeKind(foe!.kind).hint),
      says, hard,
      h("button", { type: "button", class: "mini wide", onclick(e: any) { e.preventDefault(); openFoeDialog(enemy, page, redraw); } }, t("Change what it does…")),
      line(t("When beaten"), sel(after, "v", AFTER, redraw)),
      c.gone === "back" ? line(t("Back after (seconds)"), nIn({ get v() { return c.back || 30; }, set v(v: number) { c.back = v; } }, "v", 1, 9999)) : null,
      line(t("Also turns ON"), sel({ get v() { return c.defeatSwitch || 0; }, set v(v: number) { if (Number(v)) c.defeatSwitch = Number(v); else delete c.defeatSwitch; } }, "v", switchOpts())),
      tick("Pays EXP, gold and drops", chk(c, "rewards"), "Just as after a won battle."),
      tick("The commands of this page run when it is beaten", chk(c, "runs"), "Open a gate, say something, give a key. Without the tick they start as the Trigger says."),
    ] : []),
  ].filter(Boolean);
}
/** The body of the section. */
export function mapEnemyBody(page: any, redraw: () => void): any[] {
  if (!page.combat.enabled) return [
    h("button", { type: "button", class: "foe-make", onclick(e: any) { e.preventDefault(); pickEnemy(0, (x) => { becomeEnemy(page, x); redraw(); }); } }, t("Make this an enemy…")),
    h("div", { class: "dim" }, t("The player fights it right here on the map, with sword strokes, arrows, guarding and dodging.")),
  ];
  return [...enemyFields(page, redraw),
    h("button", { type: "button", class: "mini", onclick(e: any) { e.preventDefault(); page.combat.enabled = false; redraw(); } }, t("Not an enemy any more"))];
}
