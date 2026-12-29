/* RPGAtlas — src/engine/scenes/menus.ts
   The in-game menus, extracted verbatim from the js/engine.js monolith
   (Phase 1 Stage B): the pause menu, the options menu with its slider/cycler
   rows, the controls rebinding flow (capture, conflict resolution,
   critical-action guard), what an item does (useItemOn), and the journal-view
   wiring. Items, Skills, Equip and Status are screens of their own in
   menu-*.ts, built on menu-frame.ts. Mutable engine state goes through
   the shared context, toTitle is reached through fns (the title scene is
   extracted in a later step), and the journal view is created by
   initJournalView() at the exact point the monolith created it (after the
   quest runtime exists). This module self-installs fns.openMenu for the map
   scene's cancel-press. GPL-3.0-or-later (see LICENSE). */

/* eslint-disable @typescript-eslint/no-explicit-any */

import { Assets, RA, RPGAtlasJournalView } from "../../shared/deps.js";
import { el, esc, clamp, rnd, rndf, sysSe } from "../util.js";
import { getFormula, mzApplyVariance } from "../../shared/formula.js";
import { applyBuffOp } from "./battle-logic.js";
import { remembersChoices } from "./battle-memory.js";
import { takesStates } from "../../shared/state-rules.js";
import { useItemStates } from "../state/item-states.js";
import { showList, pushUI, removeUI } from "../ui-stack.js";
import { ctx, fns } from "../state/engine-context.js";
import {
  G,
  actorClass,
  actorEffCarrier,
  actorFormulaFacade,
  param,
  addInv,
  Quests,
  questState,
  currencyBalance,
} from "../state/game-state.js";
import { saveLoadMenu } from "../state/save.js";
import { playTime, playTimeText } from "../state/play-time.js";
import { atTop, bar, classLine, expGauge, expProgress, faceHtml, hpMp, iconEntryHtml, placeFaces, stateChips } from "./menu-frame.js";
import { fightStats, statsOf } from "./party-info.js";
import { statName } from "./trait-text.js";
import { itemsScene } from "./menu-items.js";
import { skillsScene } from "./menu-skills.js";
import { equipScene } from "./menu-equip.js";
import { quickScene } from "./menu-quick.js";
import { absHas, usesActionCombat } from "./fight-state.js";
import { statusScene } from "./menu-status.js";
import { actionLabel } from "../input.js";
import { refreshTouchControls } from "../touch-controls.js";
import { canFullscreen, fitStage, isFullscreen, setFullscreen } from "../screen.js";
import {
  audioVol,
  setOptAudio,
  setOpt,
  setOptTextSpeed,
  saveOptions,
  applyColorAssist,
  applyMotionClass,
  applyTextScale,
  textScale,
} from "../state/player-options.js";
import { applyWindowLook, toHex, windowColor, windowOpacity } from "../state/window-tone.js";
import { TEXT_SCALE_STEPS } from "../../shared/a11y.js";
import { hasTextSounds } from "../../shared/text-sound.js";

// The battle and shop scenes read these from here.
export { bar, iconEntryHtml };

let journalView: any = null;
/** Create the in-game journal view (js/journal-view.js) — called by the
 *  engine body at the exact point the monolith created it, after the quest
 *  runtime exists. */
export function initJournalView(): void {
  journalView = RPGAtlasJournalView.create({
    el,
    esc,
    pushUI,
    removeUI,
    sysSe,
    appendUI: (node: any) => ctx.uiLayer.appendChild(node),
    showMessage: (...args: any[]) => ctx.showMessage(...args),
    getProj: () => ctx.proj,
    questState,
    Quests,
  });
}
async function menuJournal(): Promise<any> {
  return journalView.open();
}

// Formation (Phase 5): toggle each member's battle row. Back row deals and
// takes 25% less physical damage and is targeted less often. The window shows
// the party as it stands in battle: front row on the left, back row behind it.
async function menuFormation(): Promise<void> {
  let at = 0;
  while (true) {
    const list = showList(
      G.party.map((a: any) => {
        const back = a.row === "back";
        return {
          html:
            '<span class="form-spot' + (back ? "" : " on") + '">' + (back ? "" : faceHtml(a)) + "</span>" +
            '<span class="form-spot' + (back ? " on" : "") + '">' + (back ? faceHtml(a) : "") + "</span>" +
            '<span class="form-name"><b>' + esc(a.name) + "</b><br>" + (back ? "Back row" : "Front row") + "</span>",
          help: back
            ? "Back row: attacks hit 25% softer, but so do attacks on them, and enemies aim here less."
            : "Front row: attacks hit at full strength, but enemies aim here more. Magic works the same in both rows.",
        };
      }),
      { title: "Formation: choose someone to change their row", className: "formationwin", start: at },
    );
    placeFaces(ctx.uiLayer.querySelector(".formationwin"));
    const i = await list;
    if (i < 0) return;
    at = i;
    const a = G.party[i];
    a.row = a.row === "back" ? "front" : "back";
  }
}

/** One hero in the main menu; a click opens their Status. A wide screen has
 *  room for their stats too (css/play.css, .menupanel). */
function heroCard(a: any, i: number): string {
  const left = expProgress(a).left;
  const stats = statsOf(a);
  return (
    '<div class="arow" data-hero="' + i + '">' + faceHtml(a) + '<div class="ainfo"><div class="mn-cardtop"><b>' + esc(a.name) + '</b><span class="lv">' +
    classLine(a) + "</span>" + stateChips(a) + '<span class="browrow' + (a.row === "back" ? " back" : "") + '">' + (a.row === "back" ? "Back" : "Front") + "</span></div>" +
    '<div class="mn-cardbars">' + hpMp(a) + "</div>" +
    '<div class="mn-cardexp" title="' + (atTop(a) ? "At the highest level" : left + " EXP to the next level") + '">' + expGauge(a) + "</div></div>" +
    '<div class="mn-cardstats">' + fightStats().map((s) => "<span>" + esc(statName(s)) + "<b>" + stats[s] + "</b></span>").join("") + "</div></div>"
  );
}

/** Status, with a way through to the same hero's gear and back. */
async function showStatus(hero: number, canEquip: boolean): Promise<void> {
  while (true) {
    const next = await statusScene(hero, canEquip);
    if (next < 0) return;
    hero = await equipScene(next);
  }
}

export async function openMenu(): Promise<void> {
  if (ctx.menuOpen || ctx.blockingRun) return;
  // Change Menu Access (M2·C) locks the pause menu entirely.
  if (G.menuDisabled) return;
  ctx.menuOpen = true;
  sysSe("menu");
  const shade = el("div", "menu-shade");
  const panel = el("div", "win menupanel");
  const partyBox = el("div", "menu-party");
  const infoBox = el("div", "menu-info");
  const hintBox = el("div", "win-help");
  panel.append(partyBox, infoBox, hintBox);
  // The party fills the screen up to the command window, whose width depends on
  // its words, the font and the player's Text Size.
  const beside = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(() => makeRoom());
  function makeRoom(): void {
    const menu = ctx.uiLayer.querySelector(".mainmenu");
    if (menu && menu.offsetWidth) panel.style.setProperty("--menu-w", menu.offsetWidth + "px");
  }
  ctx.uiLayer.append(shade, panel);
  function refreshPanel() {
    partyBox.innerHTML = G.party.map(heroCard).join("");
    placeFaces(partyBox);
    // Extra Currency Types balances (ids ≥ 2) join the classic gold line only
    // while non-zero, so games that never touch the wallet look unchanged.
    const extras = RA.typeList(ctx.proj, "currencyTypes")
      .filter((c: any) => c.id > 1 && currencyBalance(c.id) > 0)
      .map((c: any) => currencyBalance(c.id) + " " + c.name);
    infoBox.innerHTML =
      '<span class="menu-place">' + esc(ctx.map ? ctx.map.name : "") + "</span>" +
      '<span title="Time played">Played ' + playTimeText(playTime()) + "</span>" +
      '<span class="menu-gold">' + esc([G.gold + " " + ctx.proj.system.currency, ...extras].join(" · ")) + "</span>";
  }
  /** Open a sub menu with the party panel out of the way. */
  async function open(scene: () => Promise<unknown>): Promise<unknown> {
    panel.style.display = "none";
    try {
      return await scene();
    } finally {
      panel.style.display = "";
    }
  }
  try {
    let idx = 0;
    while (true) {
      refreshPanel();
      // Custom menu commands (post-1.1, MZ System menuCommands): a key set to
      // false hides that entry. Absent object = every entry shows, in the
      // exact classic order — untouched projects see the identical menu.
      const mc: any = ctx.proj.system.menuCommands || {};
      const show = (k: string) => mc[k] !== false;
      const entries: any[] = [];
      const add = (act: string, icon: number, label: string, about: string, disabled = false) =>
        entries.push({ html: Assets.iconHtml(icon, "menu-icon") + label, act, about, disabled });
      if (show("item")) add("items", 24, "Items", "Look in your bag and use what you carry.");
      if (show("skill")) add("skills", 8, "Skills", "See what everyone can do, and heal the party.");
      if (show("equip")) add("equip", 48, "Equip", "Change weapons and armor, and see what each one does.");
      if (show("status")) add("status", (actorClass(G.party[0]) || {}).icon, "Status", "Get to know each hero. You can click a hero here too.");
      if (usesActionCombat() && absHas("slots")) add("quick", 8, "Quick Slots", "Choose the skills and items at hand in a fight on the map.");
      // Change Formation / Save Access (M2·C) grey these out when locked.
      if (show("formation")) add("formation", 20, "Formation", "Choose who fights in front and who stays back.", !!G.formationDisabled);
      add("journal", 16, "Journal", "Read about your quests.");
      add("options", 46, "Options", "Sound, text and controls.");
      if (show("save")) add("save", 44, "Save", "Keep your progress.", !!G.saveDisabled || !!(ctx.map && ctx.map.noSaving));
      add("load", 45, "Load", "Go back to an earlier point.");
      add("title", 47, "To Title", "Leave this game.");
      const statusAt = entries.findIndex((e) => e.act === "status");
      let clicked = 0; // whose card was clicked
      const i = await showList(entries, {
        className: "mainmenu",
        start: idx,
        onSelect: (at: number) => { hintBox.textContent = entries[at].about; },
        bind(list: any) {
          makeRoom();
          if (beside) {
            beside.disconnect();
            beside.observe(ctx.uiLayer.querySelector(".mainmenu"));
          }
          partyBox.onclick = (e: any) => {
            const card = e.target.closest(".arow");
            if (!card || statusAt < 0) return;
            clicked = Number(card.dataset.hero);
            list.pick(statusAt);
          };
        },
      });
      partyBox.onclick = null;
      if (i < 0) break;
      idx = i;

      const act = entries[i].act;
      if (act === "items") await open(() => itemsScene(useItemOn));
      else if (act === "skills") await open(skillsScene);
      else if (act === "quick") await open(quickScene);
      else if (act === "equip") await open(() => equipScene());
      else if (act === "status") await open(() => showStatus(clicked, show("equip")));
      else if (act === "formation") await open(menuFormation);
      else if (act === "journal") {
        if (await open(menuJournal) === "close") return;
      } else if (act === "options") {
        await open(optionsMenu);
      } else if (act === "save") {
        await open(() => saveLoadMenu("save"));
      } else if (act === "load") {
        if (await open(() => saveLoadMenu("load"))) break;
      } else if (act === "title") {
        const c = await showList(
          [{ label: "Return to title" }, { label: "Cancel" }],
          { className: "choicewin" },
        );
        if (c === 0) {
          panel.remove();
          shade.remove();
          ctx.menuOpen = false;
          await fns.toTitle();
          return;
        }
      }
    }
  } finally {
    if (beside) beside.disconnect();
    panel.remove();
    shade.remove();
    ctx.menuOpen = false;
  }
}
// The map scene's cancel-press opens the pause menu through fns.
fns.openMenu = openMenu;

// In-game Options: rebind keyboard / gamepad per action (editable list — add / replace
// / remove), audio mixer + game settings, reset. Built on showList/UIStack; capture uses
// Input.beginCapture (ignore-held-until-release + conflict prompt). Player overrides
// persist to the options store and apply live via Input.setBindings.
// Build a 10-segment volume bar like "▰▰▰▰▰▱▱▱▱▱".
function volBar(v: any): string {
  const n = Math.max(0, Math.min(10, Math.round(v * 10)));
  return "▰".repeat(n) + "▱".repeat(10 - n);
}
const OPT_TEXT_SPEED: any[] = [["Slow", 1], ["Normal", 2], ["Fast", 4], ["Instant", 9999]];
const OPT_DASH: any[] = [["Hold", "hold"], ["Toggle", "toggle"], ["Always On", "always"]];
const OPT_BATTLE_SPEED: any[] = [["Normal", 1], ["Fast", 1.6], ["Fastest", 2.5]];
const OPT_SHAKE: any[] = [["Off", 0], ["Reduced", 0.5], ["Full", 1]];
// Registry-row builders: a slider (continuous 0..1) and a cycler (fixed [label,value] list).
// sliderRow exposes bar()/pct() for the split display and seek(frac) for click-to-seek.
function sliderRow(label: any, getVal: any, setVal: any): any {
  const set = (v: any) => setVal(Math.max(0, Math.min(1, v)));
  return {
    label,
    slider: true,
    get() {
      return volBar(getVal()) + " " + Math.round(getVal() * 100) + "%";
    },
    bar() {
      return volBar(getVal());
    },
    pct() {
      return Math.round(getVal() * 100) + "%";
    },
    adjust(dir: any) {
      set(getVal() + dir * 0.1);
    },
    seek(frac: any) {
      set(Math.ceil(frac * 10) / 10); // fill up to the segment the cursor is over (click anywhere in it)
    },
  };
}
function choiceRow(label: any, list: any, getVal: any, setVal: any): any {
  return {
    label,
    get() {
      const v = getVal();
      const m = list.find((x: any) => x[1] === v);
      return (m || list[0])[0];
    },
    adjust(dir: any) {
      let i = list.findIndex((x: any) => x[1] === getVal());
      if (i < 0) i = 0;
      i = (i + dir + list.length) % list.length;
      setVal(list[i][1]);
    },
  };
}
// Window colors a player can pick from. All are dark enough for light words.
const WINDOW_COLORS: [string, string][] = [
  ["Midnight", "#12182e"], ["Ocean", "#0c3148"], ["Teal", "#0b3b3a"], ["Forest", "#16381f"], ["Moss", "#33391a"],
  ["Bronze", "#43341a"], ["Ember", "#4a2412"], ["Wine", "#451521"], ["Rose", "#4a1f3c"], ["Royal", "#2c1a4c"],
  ["Slate", "#2b323e"], ["Charcoal", "#17181c"],
];
const BRIGHTEST = 160; // the end of a color slider: any brighter and the words get lost
const channel = (i: number): number => parseInt(windowColor().slice(1 + i * 2, 3 + i * 2), 16);
function setLook(key: "windowColor" | "windowOpacity", value: any): void {
  if (value == null) {
    delete ctx.playerOptions[key];
    saveOptions();
  } else setOpt(key, value);
  applyWindowLook();
}
function windowColorRow(): any {
  const list: [string, string | null][] = [["Game's Own", null], ...WINDOW_COLORS];
  const at = () => {
    const own = ctx.playerOptions.windowColor;
    return own ? list.findIndex((c) => c[1] === own) : 0;
  };
  return {
    label: "Window Color", group: "Windows", column: true, live: true,
    get: () => (at() < 0 ? "My Own" : list[at()][0]),
    adjust(dir: any) { setLook("windowColor", list[(Math.max(at(), 0) + dir + list.length) % list.length][1]); },
  };
}
const colorRow = (label: string, i: number): any => ({
  ...sliderRow(label, () => Math.min(1, channel(i) / BRIGHTEST), (v: any) => {
    const rgb = [channel(0), channel(1), channel(2)];
    rgb[i] = Math.round(Math.round(v * 10) / 10 * BRIGHTEST);
    setLook("windowColor", toHex(rgb));
  }),
  live: true,
});
/** Fully see-through would leave words on the bare map, so it stops before. */
const seeThroughRow = (): any =>
  sliderRow("Window Transparency", () => 1 - windowOpacity(), (v: any) => setLook("windowOpacity", 100 - Math.min(80, Math.round(v * 10) * 10)));

export async function optionsMenu(): Promise<void> {
  let idx = 0;
  /** Two columns where they fit: 62em across, measured in this text size. */
  const arrange = () => {
    const win = ctx.uiLayer.querySelector(".optionswin-wide");
    if (win) win.classList.toggle("two", ctx.uiLayer.clientWidth >= 62 * parseFloat(getComputedStyle(win).fontSize));
  };
  const grouped = (group: string, ...rows: any[]) => {
    rows[0].group = group;
    return rows;
  };
  while (true) {
    const rows: any[] = [
      ...grouped("Sound",
        sliderRow("Master Volume", () => audioVol("master"), (v: any) => setOptAudio("master", v)),
        sliderRow("Music Volume", () => audioVol("bgm"), (v: any) => setOptAudio("bgm", v)),
        sliderRow("Ambience Volume", () => audioVol("bgs"), (v: any) => setOptAudio("bgs", v)),
        sliderRow("SFX Volume", () => audioVol("se"), (v: any) => setOptAudio("se", v)),
        ...(hasTextSounds(ctx.proj) ? [choiceRow("Text Sounds", [["Off", false], ["On", true]], () => ctx.playerOptions.textSound !== false, (v: any) => setOpt("textSound", v))] : [])),
      ...grouped("Playing",
        choiceRow("Text Speed", OPT_TEXT_SPEED, () => ctx.playerOptions.textSpeed || 2, (v: any) => setOptTextSpeed(v)),
        choiceRow("Dash", OPT_DASH, () => ctx.playerOptions.dashMode || "hold", (v: any) => setOpt("dashMode", v))),
      ...grouped("Combat",
        choiceRow("Remember Last Choice", [["Off", false], ["On", true]], remembersChoices, (v: any) => setOpt("rememberChoice", v)),
        choiceRow("Battle Speed", OPT_BATTLE_SPEED, () => ctx.playerOptions.battleSpeed || 1, (v: any) => setOpt("battleSpeed", v))),
      // Accessibility (Phase 7 Stage B)
      ...grouped("Easy to read and see",
        choiceRow("Text Size", TEXT_SCALE_STEPS.map((s) => [s[0], s[1]]),
          () => textScale(),
          (v: any) => { setOpt("textScale", v); applyTextScale(); arrange(); }),
        choiceRow("Colorblind Assist", [["Off", false], ["On", true]],
          () => !!ctx.playerOptions.colorAssist,
          (v: any) => { setOpt("colorAssist", v); applyColorAssist(); }),
        choiceRow("Reduced Motion", [["Auto", "auto"], ["On", "on"], ["Off", "off"]],
          () => ctx.playerOptions.reducedMotion || "auto",
          (v: any) => { setOpt("reducedMotion", v); applyMotionClass(); }),
        choiceRow("Screen Shake", OPT_SHAKE, () => (ctx.playerOptions.shakeScale == null ? 1 : ctx.playerOptions.shakeScale), (v: any) => setOpt("shakeScale", v))),
      ...grouped("Windows", windowColorRow(), colorRow("Red", 0), colorRow("Green", 1), colorRow("Blue", 2), seeThroughRow(),
        { label: "Back to the Game's Own Look", nav: true, act: "look" }),
      ...grouped("Screen",
        choiceRow("Picture Size", [["Automatic", "auto"], ["Fill Screen", "fit"], ["Sharp Pixels", "whole"], ["Original", "original"]],
          () => ctx.playerOptions.pictureSize || "auto",
          (v: any) => { setOpt("pictureSize", v); fitStage(); }),
        ...(canFullscreen() ? [choiceRow("Fullscreen", [["Off", false], ["On", true]], isFullscreen, setFullscreen)] : []),
        choiceRow("3D Detail", [["Automatic", "auto"], ["High", "high"], ["Low", "low"]],
          () => ctx.playerOptions.pictureDetail || "auto",
          (v: any) => setOpt("pictureDetail", v)),
        choiceRow("Touch Buttons", [["Auto", "auto"], ["On", "on"], ["Off", "off"]],
          () => ctx.playerOptions.touchControls || "auto",
          (v: any) => { setOpt("touchControls", v); refreshTouchControls(); })),
      { label: "Controls", nav: true, end: true },
      { label: "Back", nav: true, end: true },
    ];
    const i = await showList(rows, { title: "Options", className: "optionswin optionswin-wide", start: idx, bind: arrange });
    if (i < 0 || i === rows.length - 1) return; // Back / cancel
    idx = i;
    if (rows[i].act === "look") {
      setLook("windowColor", null);
      setLook("windowOpacity", null);
    } else if (rows[i].label === "Controls") await controlsMenu();
  }
}
// Controls submenu (Options ▸ Controls): per-device rebinders + reset to author defaults.
async function controlsMenu(): Promise<void> {
  let idx = 0;
  while (true) {
    const items = [
      { label: "Keyboard", nav: true },
      { label: "Gamepad", nav: true },
      { label: "Reset to Defaults", nav: true },
      { label: "Back", nav: true },
    ];
    const i = await showList(items, {
      title: "Controls",
      start: idx,
    });
    if (i < 0 || i === items.length - 1) return;
    idx = i;
    if (i === 0) await controlsDevice("keyboard");
    else if (i === 1) await controlsDevice("gamepad");
    else if (i === 2) {
      const c = await showList(
        [{ label: "Yes", nav: true }, { label: "Cancel", nav: true }],
        { title: "Reset controls to defaults?" },
      );
      if (c === 0) {
        delete ctx.playerOptions.input;
        ctx.Input.setBindings(RA.mergeInputBindings(ctx.proj.system.input, null));
        saveOptions();
      }
    }
  }
}
// Render a binding array as the same procedural glyphs the editor draws, skinned to the
// player's live controller family for gamepad. Dim em-dash when an action is unbound.
function bindGlyphsHtml(device: any, action: any): string {
  const arr = (ctx.Input.getBindings()[device] || {})[action] || [];
  if (!arr.length) return "<span class='bind-none'>—</span>";
  const fam = device === "gamepad" && ctx.Input.padFamily ? ctx.Input.padFamily() : "xbox";
  return arr.map((code: any) => Assets.inputGlyphHtml(device, code, fam, "bind-icon")).join("");
}
/** The keys for fighting on the map only matter in games that have such fights. */
const shownActions = (): any[] => RA.INPUT_ACTIONS.filter((a: any) => !a.combat || usesActionCombat());
// Per-device action list: each row shows the action and its bindings (as glyphs).
async function controlsDevice(device: any): Promise<void> {
  let idx = 0;
  while (true) {
    const actions = shownActions();
    const rows: any[] = actions.map((a: any) => ({
      html:
        "<span>" + esc(a.label) + "</span>" +
        "<span class='bind'>" + bindGlyphsHtml(device, a.key) + "</span>",
    }));
    rows.push({ label: "Back", nav: true });
    const i = await showList(rows, {
      title: (device === "keyboard" ? "Keyboard" : "Gamepad") + " — pick an action",
      className: "optionswin",
      start: idx,
    });
    if (i < 0 || i === rows.length - 1) return; // cancel or Back
    idx = i;
    await actionBindings(device, actions[i].key);
  }
}
// Editable binding list for one action: existing bindings + Add + Back. Selecting a
// binding offers Replace / Remove; Add captures a new one. First entry = primary.
async function actionBindings(device: any, action: any): Promise<void> {
  let idx = 0;
  while (true) {
    const arr = (ctx.Input.getBindings()[device] || {})[action] || [];
    const fam = device === "gamepad" && ctx.Input.padFamily ? ctx.Input.padFamily() : "xbox";
    const items: any[] = arr.map((code: any) => ({
      html:
        Assets.inputGlyphHtml(device, code, fam, "bind-icon") +
        "<span class='bind-name'>" + esc(ctx.Input.codeLabel(device, code)) + "</span>",
    }));
    items.push({ label: "+ Add binding" });
    items.push({ label: "Back", nav: true });
    const i = await showList(items, {
      title: actionLabel(action),
      start: idx,
    });
    if (i < 0 || i === items.length - 1) return; // cancel or Back
    idx = i;
    if (i === arr.length) {
      const code = await rebindCapture(device);
      if (code) await applyCapturedCode(device, action, code, -1);
    } else {
      const c = await showList(
        [
          { label: "Replace", nav: true },
          { label: "Remove", nav: true },
          { label: "Back", nav: true },
        ],
        {
          titleHtml:
            Assets.inputGlyphHtml(device, arr[i], fam, "bind-icon") +
            " " + esc(ctx.Input.codeLabel(device, arr[i])),
        },
      );
      if (c === 0) {
        const code = await rebindCapture(device);
        if (code) await applyCapturedCode(device, action, code, i);
      } else if (c === 1) {
        await removeBinding(device, action, i);
      }
    }
  }
}
// Show a centered "press any input" prompt and resolve to the captured code, or null
// if cancelled. The capture itself (ignore-held-until-release) lives in input.js.
async function rebindCapture(device: any): Promise<any> {
  const prompt = el(
    "div",
    "win listwin cap-prompt",
    "<div class='win-title'>Press any " + (device === "keyboard" ? "key" : "button") + "</div>" +
      "<div class='win-help'>Esc or a right-click cancels</div>",
  );
  ctx.uiLayer.appendChild(prompt);
  let cap;
  try {
    cap = await new Promise((res) => ctx.Input.beginCapture(device, res));
  } finally {
    prompt.remove();
  }
  return cap ? (cap as any).code : null;
}
// Apply a captured code to an action (slot -1 = append, otherwise replace that index),
// resolving a cross-action conflict via a Replace/Cancel prompt, then persist + apply.
async function applyCapturedCode(device: any, action: any, code: any, slot: any): Promise<void> {
  const merged = RA.mergeInputBindings(ctx.proj.system.input, ctx.playerOptions.input || null);
  const clash = RA.inputConflict(merged, device, code, action);
  if (clash) {
    // Refuse a Replace that would orphan a menu-driving action (its last binding on this
    // device) — otherwise unbinding Confirm/Cancel this way could lock the player out.
    if (RA.INPUT_CRITICAL.indexOf(clash) !== -1 && merged[device][clash].length <= 1) {
      sysSe("buzzer");
      await ctx.showMessage("", actionLabel(clash) + " needs at least one binding — free it up first.");
      return;
    }
    const c = await showList(
      [{ label: "Replace" }, { label: "Cancel" }],
      { title: ctx.Input.codeLabel(device, code) + " is bound to " + actionLabel(clash) },
    );
    if (c !== 0) return;
    merged[device][clash] = merged[device][clash].filter((x: any) => x !== code);
  }
  const arr = merged[device][action].slice();
  if (slot >= 0) arr[slot] = code;
  else arr.push(code);
  // drop empties and de-duplicate within the action (keep first occurrence)
  merged[device][action] = arr.filter((x: any, j: any) => x && arr.indexOf(x) === j);
  commitBindings(merged);
}
async function removeBinding(device: any, action: any, slot: any): Promise<void> {
  const merged = RA.mergeInputBindings(ctx.proj.system.input, ctx.playerOptions.input || null);
  // Don't let the last Confirm/Cancel binding on this device be removed — they drive every
  // menu, so emptying them could lock the player out (recoverable only via mouse/reload).
  if (RA.INPUT_CRITICAL.indexOf(action) !== -1 && merged[device][action].length <= 1) {
    sysSe("buzzer");
    await ctx.showMessage("", actionLabel(action) + " needs at least one binding.");
    return;
  }
  const arr = merged[device][action].slice();
  arr.splice(slot, 1);
  merged[device][action] = arr;
  commitBindings(merged);
}
function commitBindings(merged: any): void {
  ctx.playerOptions.input = merged;
  ctx.Input.setBindings(merged);
  saveOptions();
}

/** What an item did to its target (the battle scene narrates from this). */
export interface ItemUseResult {
  hp: number;
  mp: number;
  stateAdded?: string;
  stateRemoved?: string;
  /** What happened to their states, in words. */
  said?: string;
}

/** Apply an item to a target. Returns false (with a buzzer) when the item
 *  can't act on that target — a revive item on a living ally, or an ordinary
 *  restorative on a fallen one — so callers can skip the "used it" flourish.
 *  M3·B: items can also add/remove states, buff/debuff stats, grow stats
 *  permanently, teach skills, and grant TP — all optional fields, so classic
 *  items behave byte-identically (and roll nothing extra). */
// `deductInv` gates the inventory decrement (default true = every classic
// caller unchanged). Project Beacon MP6·B passes false when the authority
// applies a REMOTE participant's item to a co-op battler: the host never held
// that item, so its bag must not shrink — the owner's client decrements its own
// inventory on the itemUsed event (D-6-7).
export function useItemOn(it: any, target: any, deductInv = true): false | ItemUseResult {
  const fallen = target.hp <= 0;
  // M3·A: %-of-max recovery (hpPct/mpPct) and an imported recovery formula
  // join the flat amounts. The formula evaluates with a = b = target (item
  // use has no "user" battler in Atlas — documented approximation) and takes
  // the item's variance, per MZ; all randomness stays on the seedable stream.
  let hp = Number(it.hp) || 0;
  let mp = Number(it.mp) || 0;
  if (it.hpPct) hp += Math.floor((param(target, "mhp") * it.hpPct) / 100);
  if (it.mpPct) mp += Math.floor((param(target, "mmp") * it.mpPct) / 100);
  const f = it.formula ? getFormula(it.formula) : null;
  if (f) {
    const me = actorFormulaFacade(target);
    const base = f.eval({
      a: me,
      b: me,
      v: (n: any) => Number(G.vars[n]) || 0,
      randomInt: rnd,
    });
    hp += Math.max(0, Math.round(mzApplyVariance(base, Number(it.variance) || 0, rnd)));
  }
  // M3·B: the target's recovery (rec) and item-effect (pha) rates scale item
  // healing — both 1 without the traits (imported/authored battlers only).
  const carrier = actorEffCarrier(target);
  const recRate =
    RA.traitRate(carrier, "special", "recovery", 1) *
    RA.traitRate(carrier, "special", "itemEffect", 1);
  if (recRate !== 1) {
    hp = Math.max(0, Math.floor(hp * recRate));
    mp = Math.max(0, Math.floor(mp * recRate));
  }
  if (it.revive) {
    if (!fallen) {
      sysSe("buzzer");
      return false;
    }
    // Bring the fallen ally back with the healed HP (at least 1); MP tops up.
    hp = Math.max(1, hp);
    target.hp = clamp(hp, 1, param(target, "mhp"));
    if (mp) target.mp = clamp(target.mp + mp, 0, param(target, "mmp"));
  } else {
    if (fallen) {
      sysSe("buzzer");
      return false;
    }
    if (hp) target.hp = clamp(target.hp + hp, 0, param(target, "mhp"));
    if (mp) target.mp = clamp(target.mp + mp, 0, param(target, "mmp"));
  }
  const out: ItemUseResult = { hp, mp };
  // ---- M3·B extras (every block is field-gated — classic items skip all) ----
  // State add/remove (MZ item effects 21/22). States live as {id, turns}
  // entries; outside battle the turn count only matters once a battle starts.
  if (it.stateId || takesStates(it)) Object.assign(out, useItemStates(it, target, rnd));
  // Buffs/debuffs (battle-scoped; a map-side buff simply opens the next battle).
  for (const be of it.buffs || []) {
    if (be.op === "debuff" && RA.traitsOf(carrier, "param", "debuff:" + be.stat).length) {
      if (rndf() >= RA.traitRate(carrier, "param", "debuff:" + be.stat, 1)) continue;
    }
    applyBuffOp(target.buffs || (target.buffs = {}), be.stat, be.op, Number(be.turns) || 1);
  }
  // Permanent growth + learned skills (the M2·C carriers).
  for (const g of it.grow || []) {
    const plus = target.paramPlus || (target.paramPlus = {});
    plus[g.stat] = (plus[g.stat] || 0) + (Number(g.amount) || 0);
  }
  for (const id of it.learn || []) {
    const skills = target.skills || (target.skills = []);
    const forgot = target.forgot;
    if (forgot) { const fi = forgot.indexOf(Number(id)); if (fi >= 0) forgot.splice(fi, 1); }
    if (Number(id) && !skills.includes(Number(id))) skills.push(Number(id));
  }
  if (it.gainTp) target.tp = clamp((Number(target.tp) || 0) + Number(it.gainTp), 0, 100);
  sysSe("heal");
  if (deductInv) addInv("item", it.id, -1);
  return out;
}
fns.useItemOn = useItemOn;
