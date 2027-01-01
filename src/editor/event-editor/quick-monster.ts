/* RPGAtlas — src/editor/event-editor/quick-monster.ts
   The ready-made Monster and Boss events: choose who to fight by their picture, how
   they move about, how the fight starts and what is left behind. The result is an
   ordinary event with ordinary pages, so opening it shows how it works.
   Copyright (C) 2026 RPGAtlas contributors — GPL-3.0-or-later (see LICENSE). */
/* eslint-disable @typescript-eslint/no-explicit-any */

import { t } from "../i18n";
import { Assets, RA, editorState as S } from "../editor-state";
import { characterSel } from "../art-picker";
import { dbOpts, field, h, nIn, row, sel, tIn, tick, ticks, chk } from "../dom";
import { fitPicture } from "../picture-fit";
import { openMonsterGallery } from "../database/monster-gallery";
import { membersOf, troopPicture, walkerOf } from "../database/monster-words";
import { fairWords } from "../../shared/fair-level";
import { NEW_TEXT } from "../../shared/show-text";

const strings = (opts: any): any => { opts.stringValues = true; return opts; };
const MOVES: any = strings([
  { v: "still", l: t("Stands still") }, { v: "wander", l: t("Wanders around") }, { v: "chase", l: t("Chases the player") },
]);
const STARTS: any = strings([
  { v: "touch", l: t("The player touches it, or it catches them") }, { v: "action", l: t("The player presses the action button") },
]);
const AFTER: any = strings([
  { v: "gone", l: t("It is gone for good") }, { v: "back", l: t("It is back when the player returns to this map") },
]);

export interface QuickMonster {
  troopId: number;
  charset: string;
  move: "still" | "wander" | "chase";
  starts: "touch" | "action";
  after: "gone" | "back";
  escape: boolean;
  before: string;
  text: string;
  gold: number;
  itemId: number;
}
/** Who of a troop is seen on the map: its boss, or whoever comes first. */
const leaderOf = (troop: any): any => { const m = membersOf(S.proj, troop); return m.find((x: any) => x.boss) || m[0]; };
export const isBossTroop = (troop: any): boolean => membersOf(S.proj, troop).some((m: any) => m.boss);

/** What the dialog starts with. */
export function monsterDefaults(troop: any): QuickMonster {
  const boss = isBossTroop(troop), who = leaderOf(troop);
  return {
    troopId: troop ? troop.id : 1, charset: walkerOf(who) || "guard",
    move: boss ? "still" : "wander", starts: boss ? "action" : "touch", after: "gone", escape: !boss,
    before: boss ? t("So, you made it this far. It ends here!") : "", text: boss ? t("The way is clear at last.") : "", gold: 0, itemId: 0,
  };
}
/** The pages of the event. `mkPage` fills in what every page has. */
export function monsterPages(w: QuickMonster, mkPage: (opts: any, commands: any[]) => any): any[] {
  const item = RA.byId(S.proj.items, w.itemId), won: any[] = [], say = (text: string) => ({ ...NEW_TEXT, name: "", text });
  if (w.gold > 0) won.push({ t: "gold", op: "add", val: w.gold }, say(t("You found \\gold[{gold}]!", { gold: w.gold })));
  if (item) won.push({ t: "item", kind: "item", id: item.id, op: "add", val: 1 }, say(t("You found \\item[{id}]!", { id: item.id })));
  if (w.text) won.push(say(w.text));
  // Self-switch A brings up the empty page below; Erase only lasts until the map is left.
  won.push(w.after === "gone" ? { t: "selfsw", key: "A", val: true } : { t: "erase" });
  const speaker = (leaderOf(RA.byId(S.proj.troops, w.troopId)) || {}).name || "";
  const pages = [mkPage({
    charset: w.charset, trigger: w.starts, moveType: w.move === "chase" ? "chase" : w.move === "wander" ? "random" : "fixed",
    ...(w.move === "still" ? {} : { maxDistance: 6 }), // it stays near its home
  }, [
    ...(w.before ? [{ ...NEW_TEXT, name: speaker, text: w.before }] : []),
    { t: "se", name: "encounter" },
    { t: "battle", troopId: w.troopId, escape: w.escape, lose: false, onWin: won },
  ])];
  if (w.after === "gone") pages.push(mkPage({ cond: { selfSw: "A" }, charset: "", priority: "below", through: true }, []));
  return pages;
}

/** The dialog's fields for `w`. */
export function monsterForm(w: QuickMonster): any {
  const stage = h("div", { class: "troop-stage quick-monster-stage" }), hard = h("div", { class: "troop-fair" });
  const looks = h("span"), walker = h("span", { class: "char-preview" }), troopBox = h("span", { class: "anim-pick" });
  let ownLook = false; // did the author choose a look themselves?
  function redrawLook() {
    looks.replaceChildren(characterSel(w, "charset", () => { ownLook = true; redrawWalker(); }));
    redrawWalker();
  }
  function redrawWalker() {
    const at = Assets.charsetIndex(w.charset);
    walker.replaceChildren(...(at < 0 ? [] : [fitPicture(Assets.charFrameCanvas(at, 0, 1), 96, 96, { most: 2 })]));
  }
  function redrawTroop() {
    const troop = RA.byId(S.proj.troops, w.troopId), members = membersOf(S.proj, troop);
    troopBox.replaceChildren(sel(w, "troopId", dbOpts(S.proj.troops), changed), h("button", { type: "button", title: t("Choose by looking at pictures"), onclick(ev: any) {
      ev.preventDefault();
      openMonsterGallery({ what: "troop", mode: "pick", current: w.troopId, onPick(id) { w.troopId = id; changed(); redrawTroop(); } });
    } }, t("Browse…")));
    stage.replaceChildren(members.length ? troopPicture(members, 560, 150) : h("div", { class: "dim" }, t("Nobody is in this troop yet.")));
    hard.textContent = fairWords(S.proj, members);
  }
  function changed() {
    const troop = RA.byId(S.proj.troops, w.troopId);
    if (!ownLook) { w.charset = walkerOf(leaderOf(troop)) || w.charset; redrawLook(); }
    redrawTroop();
  }
  redrawTroop();
  redrawLook();
  const extra = h("details", null, h("summary", null, t("What it says and leaves behind")),
    field("It says before the fight (optional)", tIn(w, "before")),
    field("Text after you win (optional)", tIn(w, "text")),
    row(field("Extra gold (0 = none)", nIn(w, "gold", 0, 999999)), field("Leaves an item", sel(w, "itemId", dbOpts(S.proj.items, "(nothing)")))));
  if (w.before || w.text) extra.setAttribute("open", "");
  return h("div", null,
    stage, hard,
    field("Fight against", troopBox),
    row(field("Looks like, on the map", looks), walker),
    row(field("Until the fight it", sel(w, "move", MOVES)), field("The fight starts when", sel(w, "starts", STARTS))),
    field("After you win", sel(w, "after", AFTER)),
    ticks(tick("The party can run away", chk(w, "escape"), "It stays where it is, and gives them a moment to get clear.")),
    extra,
    h("div", { class: "dim" }, t("Losing the fight is Game Over, as in every battle. Double-click the finished event to change anything else.")));
}
