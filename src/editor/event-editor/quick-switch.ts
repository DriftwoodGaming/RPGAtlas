/* RPGAtlas — src/editor/event-editor/quick-switch.ts
   The windows of two ready-made events: Switch (a lever, a floor plate) and Gate (in the
   way until something opens it). What they build is in shared/switch-events.ts.
   Copyright (C) 2026 RPGAtlas contributors — GPL-3.0-or-later (see LICENSE). */
/* eslint-disable @typescript-eslint/no-explicit-any */

import { t } from "../i18n";
import { Assets, Sfx, curMap, editorState as S } from "../editor-state";
import { characterSel } from "../art-picker";
import { SE_OPTS, chk, dbOpts, field, group, h, hint, nIn, row, sel, switchOpts, tick, ticks, tIn, varOpts } from "../dom";
import { modal } from "../modals";
import { fitPicture } from "../picture-fit";
import { eventAt } from "../map-editor/painting";
import { flashStatus } from "../map-editor/status";
import { mkPage, placeQuickEvent } from "./quick-events";
import { NEW_TEXT } from "../../shared/show-text";
import { PLAY_SPEEDS } from "../../shared/picture-play";
import { shownPose } from "../../shared/event-page";
import { gatePages, newGatePlan, newSwitchPlan, switchPages, type ReadyPage } from "../../shared/switch-events";

const say = (text: string): any => ({ ...NEW_TEXT, name: "", text });
const pagesOf = (list: ReadyPage[]): any[] => list.map(({ commands, ...rest }) => mkPage(rest, commands));

/** Choose a picture, and see it shut and open side by side. */
function lookField(w: any, changed: () => void): any {
  const shown = h("span", { class: "quick-looks" });
  const redraw = (): void => {
    const at = Assets.charsetIndex(w.charset);
    shown.replaceChildren(...(at < 0 ? [] : [shownPose({ pose: 0 }), 2].map((f) => fitPicture(Assets.charFrameCanvas(at, 0, f), 72, 72, { most: 2 }))));
  };
  const pick = characterSel(w, "charset", () => { redraw(); changed(); });
  redraw();
  return row(field("Looks like", pick), shown);
}
const soundField = (w: any): any => field("Sound", h("span", { class: "with-button" },
  sel(w, "sound", Object.assign([{ v: "", l: t("(none)") }, ...SE_OPTS()], { stringValues: true })),
  h("button", { type: "button", class: "mini", title: t("Listen"), onclick(e: any) { e.preventDefault(); if (w.sound) Sfx.play(w.sound); } }, "▶")));

function show(title: string, content: any, create: () => boolean | void): void {
  modal({
    title, class: "roomy cmd-modal", content, dialogKeys: true,
    buttons: [{ label: "Create", primary: true, onClick(close: any) { if (create() !== false) close(); } }, { label: "Cancel" }],
  });
}
const free = (cell: any): boolean => { if (!eventAt(cell.x, cell.y)) return true; flashStatus(t("That cell already has an event")); return false; };
/** The first switch without a name, so that a new lever doesn't start on one in use. */
const unnamed = (names: any[]): number => Math.max(0, names.findIndex((n) => !n)) + 1;

export function quickSwitch(cell: any): void {
  if (!free(cell)) return;
  const w: any = { ...newSwitchPlan(), needText: t("It won't move. Something is missing."), to: 1 }, sys = S.proj.system;
  w.switchId = unnamed(sys.switches); w.varId = unnamed(sys.variables); w.name = "";
  const on = h("div"), more = h("div"), what = h("div");
  /** Only the settings that count for what is chosen. */
  function redraw(): void {
    const variable = w.controls === "variable", spring = w.use === "spring";
    what.replaceChildren(row(
      field("It controls", sel(w, "controls", [{ v: "switch", l: t("A switch") }, { v: "variable", l: t("A variable") }], redraw)),
      ...(variable
        ? [field("Variable", sel(w, "varId", varOpts().slice(1))), field("What it does", sel(w, "op", [{ v: "add", l: t("Adds") }, { v: "sub", l: t("Takes away") }, { v: "set", l: t("Sets it to") }], redraw)), field("Number", nIn(w, "val", -999999, 999999)),
          ...(w.op === "set" && !spring ? [field("Turned back, it sets", nIn(w, "offVal", -999999, 999999))] : [])]
        : [field("Switch", sel(w, "switchId", switchOpts().slice(1))), field("What it does", sel(w, "to", [{ v: 1, l: t("Turns it ON") }, { v: 0, l: t("Turns it OFF") }]))]),
      field("New name for it (optional)", tIn(w, "name"))));
    on.replaceChildren(ticks(
      ...(spring ? [] : [tick("Already on at the start", chk(w, "startOn"), "It counts as pulled when the player first comes to this map.")])),
    ...(spring ? [] : [row(field("Turns itself back after (seconds, 0 = never)", nIn(w, "back", 0, 600)))]));
    more.replaceChildren(row(
      field("Needs an item", sel(w, "itemId", dbOpts(S.proj.items, "(nothing)"), redraw)),
      ...(w.itemId ? [field("Without it, it says", tIn(w, "needText"))] : [])),
    ...(w.itemId ? [ticks(tick("The item is used up", chk(w, "itemUsed")))] : []));
  }
  const worked = sel(w, "worked", [{ v: "press", l: t("Pressing the action button") }, { v: "step", l: t("Stepping on it") }]);
  redraw();
  show(t("New Switch"), h("div", null,
    lookField(w, () => { if (w.charset === "switch_plate" || w.charset === "lever") { w.worked = w.charset === "lever" ? "press" : "step"; worked.value = w.worked; } }),
    what,
    group("How it works",
      row(field("Worked by", worked), field("How often", sel(w, "use", [
        { v: "toggle", l: t("On and off, as often as the player likes") }, { v: "once", l: t("Only once, then it stays") }, { v: "spring", l: t("Every time, and it springs back at once") }], redraw))),
      on, more),
    group("What the player hears and reads", row(soundField(w), field("When it is turned on (optional)", tIn(w, "onText")), field("When it is turned off (optional)", tIn(w, "offText")))),
    hint("A door or a gate that this switch opens: place the ready-made Gate and choose the same switch. For three levers that open one door together, let each add 1 to the same variable, and let the gate wait for 3.")),
  () => {
    const plan = { ...w, to: !!Number(w.to) };
    if (w.name.trim()) (w.controls === "variable" ? sys.variables : sys.switches)[(w.controls === "variable" ? w.varId : w.switchId) - 1] = w.name.trim();
    if (w.use === "spring") Object.assign(plan, { startOn: false, back: 0 });
    placeQuickEvent(cell, w.worked === "step" ? t("Floor Switch") : t("Switch"), pagesOf(switchPages(plan, say)));
  });
}

export function quickGate(cell: any): void {
  if (!free(cell)) return;
  const w: any = { ...newGatePlan(), shutText: t("It won't open. There must be a switch somewhere.") }, sys = S.proj.system;
  Object.assign(w, { itemId: S.proj.items[0] ? S.proj.items[0].id : 0, wide: false, remember: unnamed(sys.switches) });
  const how = h("div"), memory = h("div"), shutWords = tIn(w, "shutText");
  const LINES: Record<string, string> = {
    switch: t("It won't open. There must be a switch somewhere."), variable: t("It won't open. Something is still missing."), key: t("It's locked. You need a key."), press: "",
  };
  const redraw = (): void => {
    how.replaceChildren(row(
      field("What opens it", sel(w, "opens", [{ v: "switch", l: t("A switch that is ON") }, { v: "variable", l: t("A variable that is high enough") }, { v: "key", l: t("An item the player has") }, { v: "press", l: t("Just pressing the action button") }], () => {
        if (Object.values(LINES).includes(w.shutText)) shutWords.value = w.shutText = LINES[w.opens];
        redraw();
      })),
      ...(w.opens === "switch" ? [field("Switch", sel(w, "switchId", switchOpts().slice(1)))]
        : w.opens === "variable" ? [field("Variable", sel(w, "varId", varOpts().slice(1))), field("Is at least", nIn(w, "val", -999999, 999999))]
          : w.opens === "key" ? [field("Item", sel(w, "itemId", dbOpts(S.proj.items)))] : [])),
    ...(w.opens === "key" ? [ticks(tick("The item is used up", chk(w, "itemUsed")))] : []));
    // Two events that open together have to look at the same switch.
    memory.replaceChildren(...(w.wide && (w.opens === "key" || w.opens === "press")
      ? [row(field("A free switch, so that both halves know they are open", sel(w, "remember", switchOpts().slice(1))))] : []));
  };
  redraw();
  const wide = chk(w, "wide");
  wide.addEventListener("change", redraw);
  show(t("New Gate"), h("div", null,
    lookField(w, () => {}),
    ticks(tick("Two tiles wide", wide, "Places a second one on the tile to the right. The two sides of the Yard Gate go together.")),
    how, memory,
    row(field("When it has opened", sel(w, "after", [{ v: "gone", l: t("It disappears and the way is free") }, { v: "stay", l: t("It stays there, open, and lets people through") }, { v: "fade", l: t("It fades away (flames, ghosts)") }])),
      field("Speed", sel(w, "ticks", PLAY_SPEEDS.slice())), soundField(w)),
    field("What it says while it is shut (optional)", shutWords),
    hint("It opens once, slowly, and stays open. If its switch goes off again, it closes again.")),
  () => {
    const cells = [cell, ...(w.wide ? [{ x: cell.x + 1, y: cell.y }] : [])];
    if (w.wide && (cells[1].x >= curMap().width || eventAt(cells[1].x, cells[1].y))) { flashStatus(t("The tile to the right is not free")); return false; }
    const sides = w.wide && /^gate_(left|right)$/.test(w.charset);
    const remember = w.wide && (w.opens === "key" || w.opens === "press") ? Number(w.remember) : 0;
    if (remember && !sys.switches[remember - 1]) sys.switches[remember - 1] = t("Gate is open");
    cells.forEach((c, i) => placeQuickEvent(c, t("Gate"), pagesOf(gatePages({ ...w, charset: sides ? ["gate_left", "gate_right"][i] : w.charset }, remember, say)), i > 0));
  });
}
