/* RPGAtlas — src/editor/database/system-tab.ts
   The Database "System" and "Controls" tabs: game/system settings, screen &
   window options, system sounds/music, and the default key/gamepad bindings.
   Verbatim move from the editor monolith (Phase 1 Stage C, Package 3):
   logic unchanged, closure vars routed through editor-state.ts.
   Copyright (C) 2026 RPGAtlas contributors — GPL-3.0-or-later (see LICENSE). */
/* eslint-disable @typescript-eslint/no-explicit-any */

import { Assets, RA, Sfx, editorState as S } from "../editor-state";
import { characterSel, pictureSel } from "../art-picker";
import { h, tIn, nIn, sel, chk, rangeIn, field, row, tick, ticks, tickStrip, dbOpts, hourOpts, DIR_OPTS, SE_OPTS, MUSIC_OPTS, ME_OPTS } from "../dom";
import { modal, confirmBox } from "../modals";
import { touch } from "../persistence";
import { subTabs } from "./shared";
import { characterArt, treeArt, wayPicker } from "../billboard-choice";
import { characterBillboard, playerBillboard, propBillboard } from "../../shared/billboard";
import { battleCutSettings } from "./battle-cut-preview";
import { openHudDesigner } from "./hud-designer";

export function systemTab() {
  // Dynamic form editor over the system blob: indexes s.input[device][action]
  // and s[key] with runtime-string keys and writes s.party[i] = undefined
  // before filtering. Kept locally `any` — tightening these dynamic-index sites
  // is tracked in the Stage D any-debt list, not chased here (behavior-frozen).
  // Post-1.0 UX: the tab's five sections now live on sub-tabs (subTabs) so
  // each screen stays digestible; the fields themselves are unchanged.
  const s: any = S.proj.system;
  const box = h("div", { class: "dbform single" });
  box.appendChild(subTabs("system", [
    { label: "General", build: buildGeneral },
    { label: "Map systems", build: buildMapSystems },
    { label: "Screen", build: buildScreen },
    { label: "Visual UI / HUD", build: buildVisualHud },
    { label: "Windows & fonts", build: buildWindowsFonts },
    { label: "Audio", build: buildAudio },
  ]));
  return box;

  function buildGeneral() {
    const p = h("div");
    p.appendChild(field("Game title", tIn(s, "title")));
    p.appendChild(row(field("Start map", sel(s, "startMapId", dbOpts(S.proj.maps))),
      field("X", nIn(s, "startX", 0, 200)), field("Y", nIn(s, "startY", 0, 200)),
      field("Facing", sel(s, "startDir", DIR_OPTS))));
    p.appendChild(h("div", { class: "dim" }, "Tip: use the “Start” mode button and click the map to set this visually."));
    p.appendChild(ticks(tick("Start transparent", chk(s, "startTransparent"), "The player is invisible until an event runs “Change Transparency” — handy for intro cutscenes.")));
    // The four visible slots ARE the model; the saved (compacted) party is
    // derived from all four every time one changes. Writing `s.party[i]` and
    // then compacting used to leave the on-screen slot index and the array
    // index out of step, so after the first "(empty)" every later edit
    // replaced the wrong hero.
    const partyRow = h("div");
    const partySlots = Array.from({ length: 4 }, (_, i) => ({ v: s.party[i] || 0 }));
    const partyTail = s.party.slice(4); // ids past slot 4 aren't editable here — don't drop them
    for (let i = 0; i < 4; i++) {
      partyRow.appendChild(field("Member " + (i + 1), sel(partySlots[i], "v", dbOpts(S.proj.actors, "(empty)"), () => {
        s.party = partySlots.map((slot) => slot.v).filter(Boolean).concat(partyTail);
        touch();
      })));
    }
    p.appendChild(h("div", { class: "subhead" }, "Starting party"));
    p.appendChild(h("div", { class: "frow" }, partyRow));
    p.appendChild(row(field("Starting gold", nIn(s, "startGold", 0)), field("Currency name", tIn(s, "currency"))));
    p.appendChild(h("div", { class: "subhead" }, "Battles"));
    p.appendChild(row(field("Battle view", sel(s, "battleView", [{ v: "side", l: "Side view (party sprites)" }, { v: "front", l: "Front view (classic)" }])),
      battleSystemField()));
    // Battle scheduling mode (Phase 5): classic rounds, ATB gauges, or CTB order
    function battleSystemField() {
      if (!s.battleSystem) s.battleSystem = "turn";
      return field("Battle system", sel(s, "battleSystem", [
        { v: "turn", l: "Turn-based (classic rounds)" },
        { v: "atb", l: "ATB (active-time gauges)" },
        { v: "ctb", l: "CTB (turn-order timeline)" },
      ]));
    }
    p.appendChild(h("div", { class: "dim" }, "ATB: gauges fill with agility; a battler acts when full (gauges pause during command input). CTB: one battler acts at a time in an agility-driven order shown at the top of the battle."));
    // TP (Project Compass M3·B): the gauge flag; skills with a TP cost also
    // switch the mechanics on even while the gauge stays hidden.
    p.appendChild(ticks(
      tick("Show TP in battle", chk(s, "displayTp"), "TP starts each battle low, charges as a battler takes damage, and pays for skills with a TP cost (set on the Skills tab). Leave this off for classic HP/MP battles."),
      // M3·C: RPG Maker battle pacing (set automatically on imported games).
      tick("RPG Maker battle pacing", chk(s, "mzBattleFlow"), "Random encounters can open with a first strike (your side acts alone on turn 1) or a surprise round (the enemies do), and escaping uses RPG Maker's agility-ratio odds, which improve after each failed try. Imported RPG Maker games turn this on automatically.")));
    // Absent = the built-in choice, so only a change is written down.
    const seen = {
      get bars() { return s.enemyHp || "always"; }, set bars(v: string) { if (v === "always") delete s.enemyHp; else s.enemyHp = v; },
      get words() { return s.hitWords !== false; }, set words(v: boolean) { if (v) delete s.hitWords; else s.hitWords = false; },
    };
    p.appendChild(row(field("Enemy health bars", sel(seen, "bars", [
      { v: "always", l: "Always shown" }, { v: "hurt", l: "After the first hit" }, { v: "never", l: "Never (health stays a secret)" }]))));
    p.appendChild(ticks(
      tick("Call out weak and resisted hits", chk(seen, "words"), "WEAK! or RESISTED appears over a hit whose element an enemy or a hero takes badly or well (their Traits decide). Turn it off if players should find out by themselves.")));
    p.appendChild(battleCutSettings());
    // ---- post-1.1: autosave, pause-menu commands, item-menu categories ----
    p.appendChild(h("div", { class: "subhead" }, "Saving"));
    p.appendChild(ticks(tick("Autosave", chk(s, "autosave"), "The game saves itself after map moves and won battles. Players load it from the Load menu's “Autosave” slot. The three manual save slots are untouched.")));
    p.appendChild(h("div", { class: "subhead" }, "Pause-menu commands"));
    const mc: any = (s.menuCommands = s.menuCommands || {});
    for (const k of ["item", "skill", "equip", "status", "formation", "save"]) if (mc[k] == null) mc[k] = true;
    p.appendChild(tickStrip(tick("Items", chk(mc, "item")), tick("Skills", chk(mc, "skill")), tick("Equip", chk(mc, "equip")),
      tick("Status", chk(mc, "status")), tick("Formation", chk(mc, "formation")), tick("Save", chk(mc, "save"))));
    p.appendChild(h("div", { class: "dim" }, "Untick a command to hide it from the pause menu. Journal, Options, Load, and To Title always show."));
    p.appendChild(h("div", { class: "subhead" }, "Item menu"));
    const catRow = h("div");
    const masterChk = h("input", {
      type: "checkbox",
      ...(s.itemCategories ? { checked: "" } : {}),
      onchange(e: any) {
        if (e.target.checked) s.itemCategories = s.itemCategories || { item: true, weapon: true, armor: true, keyItem: true };
        else delete s.itemCategories;
        touch();
        redrawCats();
      },
    });
    p.appendChild(ticks(tick("Category tabs", masterChk, "Split the item menu into Items, Weapons, Armor and Key Items. Off: one simple list (the classic Atlas way).")));
    p.appendChild(catRow);
    redrawCats();
    function redrawCats() {
      catRow.innerHTML = "";
      const ic: any = s.itemCategories;
      if (!ic) return;
      for (const k of ["item", "weapon", "armor", "keyItem"]) if (ic[k] == null) ic[k] = true;
      catRow.appendChild(tickStrip(tick("Items", chk(ic, "item")), tick("Weapons", chk(ic, "weapon")),
        tick("Armor", chk(ic, "armor")), tick("Key Items", chk(ic, "keyItem"))));
      catRow.appendChild(h("div", { class: "dim" }, "Mark story items as key items on the Items tab — they get their own tab and can't be used up."));
    }
    p.appendChild(h("div", { class: "dim", style: "margin-top:8px" }, "Default key & gamepad bindings have their own “Controls” tab."));
    return p;
  }

  function buildMapSystems() {
    // ---- map systems (Phase 5 Stage C) ----
    const p = h("div");
    if (s.followers == null) s.followers = false;
    if (s.minimap == null) s.minimap = false;
    if (s.eightDirectionMovement == null) s.eightDirectionMovement = false;
    p.appendChild(ticks(
      tick("Party followers", chk(s, "followers"), "Party members trail behind the player."),
      tick("Minimap", chk(s, "minimap"), "A corner map with the quest tracker. The M key shows or hides it."),
      tick("Eight-direction movement", chk(s, "eightDirectionMovement"), "Hold two directions to step diagonally. Both neighboring tiles must be open, so players cannot cut through blocked corners.")));
    p.appendChild(h("div", { class: "subhead" }, "Day and night"));
    if (s.dayLength == null) s.dayLength = 0;
    if (s.startHour == null) s.startHour = 12;
    p.appendChild(row(field("A full day lasts (real minutes)", nIn(s, "dayLength", 0, 1440)),
      field("A new game starts at", sel(s, "startHour", hourOpts()))));
    p.appendChild(h("div", { class: "dim" }, "0 minutes: the clock stands still. Try 10 for a day that passes while you play. To see the sun move, tick “Sunlight follows the clock” on the Light tab of each outdoor map. A map with its own hour keeps it, and time waits while people talk."));
    p.appendChild(h("div", { class: "subhead" }, "Vehicles"));
    s.vehicles = s.vehicles && typeof s.vehicles === "object" ? s.vehicles : {};
    const vehicleRows = h("div");
    for (const [type, label] of [["boat", "Boat (shallow water)"], ["ship", "Ship (all water)"], ["airship", "Airship (flies anywhere)"]] as any[]) {
      const v = (s.vehicles[type] = s.vehicles[type] || { charset: "", mapId: 0, x: 0, y: 0, music: "none" });
      if (!v.music) v.music = "none";
      vehicleRows.appendChild(row(
        field(label + " — sprite", characterSel(v, "charset")),
        field("Map", sel(v, "mapId", dbOpts(S.proj.maps, "(unused)"))),
        field("X", nIn(v, "x", 0, 200)), field("Y", nIn(v, "y", 0, 200)),
        field("Music while riding", sel(v, "music", MUSIC_OPTS()))));
    }
    p.appendChild(vehicleRows);
    p.appendChild(h("div", { class: "dim" }, "A vehicle needs a sprite AND a map to appear (the boat/ship/airship object sprites ship built in). Players board by facing it and pressing the action key; boats sail shallow water, ships any water, airships fly over everything and land on open ground."));
    return p;
  }

  /** How flat pictures are shown on 3D maps, for everything without a choice of
   *  its own (event pages and props can have one). */
  function buildPictures3d(p: any) {
    p.appendChild(h("div", { class: "subhead" }, "Characters and props on 3D maps"));
    p.appendChild(h("div", { class: "dim" }, "Characters, trees and other props are flat pictures. A 3D map looks down on them, so they can look squashed near the camera. Choose how to show them."));
    // An empty box is taken away again: a game without one looks as it always did.
    const ways: any = { ...(s.billboard || {}) };
    const keep = () => { if (Object.keys(ways).length) s.billboard = { ...ways }; else delete s.billboard; pickers.forEach((w) => w.refresh()); };
    const lead = S.proj.actors.find((a: any) => a.id === (s.party || [])[0]) || S.proj.actors[0];
    const hero = () => characterArt(lead && lead.charset);
    const pickers = [
      wayPicker(ways, "characters", null, () => characterBillboard({ billboard: ways }), hero, keep),
      wayPicker(ways, "player", "Same as characters", () => playerBillboard({ billboard: ways }), hero, keep),
      wayPicker(ways, "props", null, () => propBillboard({ billboard: ways }), treeArt, keep),
    ];
    const names = ["Characters", "The player and followers", "Props"];
    p.appendChild(h("div", { class: "way-grid" }, ...pickers.map((w, i) => h("div", { class: "way-card", "data-way": ["characters", "player", "props"][i] },
      field(names[i], w.control), w.pic, w.about))));
    p.appendChild(h("div", { class: "dim" }, "One character can differ: open its event and see Appearance. One prop can differ: right-click it on the map and choose Properties."));
  }

  function buildScreen() {
    const p = h("div");
    // The shape is not saved: it only fills in the two numbers beside it.
    const SHAPES = [
      { v: "816x624", l: "Classic (816 × 624)" },
      { v: "1152x648", l: "Widescreen (1152 × 648)" },
      { v: "1280x720", l: "Large widescreen (1280 × 720)" },
      { v: "own", l: "My own size" },
    ];
    const sizeRow = h("div");
    const drawSize = () => {
      const now = s.screenWidth + "x" + s.screenHeight;
      const pick = { v: SHAPES.some((o) => o.v === now) ? now : "own" };
      const shape = sel(pick, "v", SHAPES, () => {
        if (pick.v === "own") return;
        [s.screenWidth, s.screenHeight] = pick.v.split("x").map(Number);
        touch();
        drawSize();
      });
      const retell = () => { shape.value = SHAPES.some((o) => o.v === s.screenWidth + "x" + s.screenHeight) ? s.screenWidth + "x" + s.screenHeight : "own"; };
      const wide = nIn(s, "screenWidth", 384, 3840), tall = nIn(s, "screenHeight", 288, 2160);
      wide.addEventListener("input", retell);
      tall.addEventListener("input", retell);
      sizeRow.replaceChildren(row(field("Screen shape", shape), field("Game width (px)", wide), field("Game height (px)", tall)));
    };
    drawSize();
    p.appendChild(sizeRow);
    p.appendChild(h("div", { class: "dim" }, "Most monitors are widescreen. A wider game shows more of the map and leaves smaller bars at the sides."));
    p.appendChild(h("div", { class: "subhead" }, "Bigger windows and full screen"));
    const HINTS: Record<string, string> = {
      fit: "The picture grows with the window and is never stretched. Where the shapes differ, there are dark bars.",
      wide: "No bars at the sides: a wider window shows more of the map there. Players may see things you placed just off the screen. Pictures from events stay in the middle.",
      whole: "The picture grows in whole steps (2×, 3×), so every pixel is a perfect square. Expect bars between the steps.",
      limit: "The picture stops growing at the size you set here, with bars around it.",
    };
    const fitRow = h("div");
    const drawFit = () => {
      const f = HINTS[s.screenFit] ? s.screenFit : (s.screenFit = "fit");
      const how = field("In a bigger window", sel(s, "screenFit", [
        { v: "fit", l: "Fill the window" },
        { v: "wide", l: "Fill it and show more at the sides" },
        { v: "whole", l: "Whole steps (sharpest pixels)" },
        { v: "limit", l: "Stop at a set size" },
      ], drawFit));
      fitRow.replaceChildren(
        f === "limit" ? row(how, field("Biggest size (×)", nIn(s, "screenScale", 0.5, 8, 0.1))) : row(how),
        h("div", { class: "dim" }, HINTS[f]));
    };
    drawFit();
    p.appendChild(fitRow);
    p.appendChild(ticks(tick("Start in full screen", chk(s, "startFullscreen"),
      "Exported games fill the screen from the player's first key press or click. F11 or Alt+Enter switches at any time, also in a playtest.")));
    buildPictures3d(p);
    p.appendChild(h("div", { class: "subhead" }, "Room for windows and menus"));
    p.appendChild(row(field("UI area width (0 = full)", nIn(s, "uiWidth", 0, 3840)),
      field("UI area height (0 = full)", nIn(s, "uiHeight", 0, 2160))));
    p.appendChild(h("div", { class: "dim" }, "The UI area centres message windows and menus inside the game screen — useful on very wide screens. Changes apply on the next playtest."));
    p.appendChild(h("div", { class: "subhead" }, "Pictures"));
    const pics = { title: s.titlePicture || "", back1: (s.battleback && s.battleback.back1) || "", back2: (s.battleback && s.battleback.back2) || "" };
    const keep = () => {
      if (pics.title) s.titlePicture = pics.title; else delete s.titlePicture;
      if (pics.back1 || pics.back2) s.battleback = { back1: pics.back1, back2: pics.back2 }; else delete s.battleback;
    };
    p.appendChild(row(field("Title screen", pictureSel(pics, "title", "Built-in title picture", {}, keep))));
    p.appendChild(row(
      field("Battle background", pictureSel(pics, "back1", "Automatic (matches the ground)", { none: "See-through (the map shows)", battle: true }, keep)),
      field("Second layer on top (optional)", pictureSel(pics, "back2", "(none)", { battle: true }, keep))));
    p.appendChild(h("div", { class: "dim" }, "Automatic looks at the ground the party stands on: a forest in the forest, a cave in a cave. A map can have its own background in Map Properties."));
    return p;
  }

  function buildVisualHud() {
    const p = h("div");
    s.hudDesign = RA.normalizeHudDesign(s.hudDesign);
    const design: any = s.hudDesign;
    const visible = design.widgets.filter((widget: any) => widget.visible !== false);
    p.appendChild(h("div", { class: "subhead", style: "margin-top:0" }, "Visual UI / HUD Designer"));
    p.appendChild(h("div", { class: "dim" }, "Arrange on-map widgets on a live screen preview, bind gauges and labels to game values, create clickable common-event menus, place the dialogue window, and apply coordinated theme presets."));
    p.appendChild(h("div", { class: "hud-design-summary" },
      h("div", null, h("strong", null, String(visible.length)), h("span", null, " visible widgets")),
      h("div", null, h("strong", null, design.theme.preset || "custom"), h("span", null, " theme")),
      h("div", null, h("strong", null, design.messageWindow.enabled ? "Custom" : "Classic"), h("span", null, " message layout")),
    ));
    p.appendChild(row(
      tick("Show authored HUD", chk(design, "enabled")),
      h("button", { class: "primary hud-open-designer", onclick: openHudDesigner }, "Open Visual UI / HUD Designer…"),
    ));
    p.appendChild(h("div", { class: "dim" }, "The player's HUD toggle still hides or restores the entire authored layout. Minimap widgets also respect each map's Show on the minimap setting."));
    return p;
  }

  function buildWindowsFonts() {
    const p = h("div");
    const fontOpts: any = RA.FONTS.slice();
    fontOpts.stringValues = true;
    p.appendChild(row(field("Message font", sel(s, "fontText", fontOpts)),
      field("Menu font", sel(s, "fontMenu", fontOpts))));
    const windowColor = h("input", {
      type: "color",
      value: RA.normalizeWindowColor(s.windowColor),
      oninput(e: any) { s.windowColor = RA.normalizeWindowColor(e.target.value); touch(); },
    });
    p.appendChild(row(field("Font size (px)", nIn(s, "fontSize", 8, 48)),
      field("Window opacity", rangeIn(s, "windowOpacity", 0, 100, "%")),
      field("Window color", windowColor)));
    return p;
  }

  function buildAudio() {
    const p = h("div");
    p.appendChild(h("div", { class: "subhead", style: "margin-top:0" }, "System sounds"));
    const seOpts: any = SE_OPTS(); // procedural + imported (Phase 6)
    const sgrid = h("div", { class: "sysgrid" });
    for (const def of RA.SYSTEM_SOUNDS) {
      sgrid.appendChild(field(def.label, h("span", { class: "frow", style: "gap:4px; flex-wrap:nowrap" },
        sel(s.sounds, def.key, seOpts),
        h("button", { class: "mini", onclick() { Sfx.play(s.sounds[def.key] || def.def); } }, "▶"))));
    }
    p.appendChild(sgrid);
    p.appendChild(h("div", { class: "subhead" }, "System music"));
    p.appendChild(row(field("Title theme", sel(s.music, "title", MUSIC_OPTS())),
      field("Battle theme", sel(s.music, "battle", MUSIC_OPTS()))));
    // A jingle here replaces the matching system sound above; blank keeps that sound.
    const ends: any = [{ v: "", l: "(use the system sound)" }].concat(ME_OPTS());
    ends.stringValues = true;
    p.appendChild(row(...[["victory", "Victory jingle"], ["defeat", "Defeat jingle"], ["gameover", "Game over jingle"]].map(([key, label]) =>
      field(label, sel(s.music, key, ends, (v: any) => { if (!v) delete s.music[key]; })))));
    p.appendChild(h("div", { class: "subhead" }, "Weather"));
    const weather = { on: s.weatherSound !== false };
    p.appendChild(ticks(tick("Hear the weather",
      h("input", { type: "checkbox", ...(weather.on ? { checked: "" } : {}), onchange(e: any) { if (e.target.checked) delete s.weatherSound; else s.weatherSound = false; touch(); } }),
      "Rain, thunder and wind on maps with no background sound of their own.")));
    return p;
  }
}

export function controlsTab() {
  // The project's DEFAULT key/gamepad bindings (proj.system.input) — the controls a NEW
  // player starts with. Mirrors the in-game rebinder; replaces the old localStorage snippet.
  // Kept `any`: setBinding/removeBinding index s.input[device][action] with runtime
  // strings (tracked in the Stage D any-debt list, not chased — behavior-frozen).
  const s: any = S.proj.system;
  const box = h("div", { class: "dbform single" });
  box.appendChild(h("div", { class: "subhead" }, "Default controls"));
  box.appendChild(h("div", { class: "dim" }, "The key/gamepad bindings a NEW player starts with. Players who change their controls in-game keep their own settings — editing these won't override them."));
  s.input = RA.mergeInputBindings(s.input, null); // normalize: guarantees every action/device array exists
  const inActLabel = (k: any) => { const a = RA.INPUT_ACTIONS.find((x: any) => x.key === k); return a ? a.label : k; };
  // Display-only controller-family preview. Bindings are stored by POSITION; switching this
  // only changes how gamepad glyphs/labels are drawn — it is NOT written to proj.system.input.
  let previewFamily = "xbox";
  const famOpts: any = RA.PAD_FAMILIES.map((f: any) => ({ v: f.key, l: f.label }));
  famOpts.stringValues = true;
  const famObj = { v: previewFamily };
  const inputWrap = h("div", { class: "input-grid-wrap" });
  box.appendChild(inputWrap);
  let inputNote: any;
  function flashNote(msg: any) { if (inputNote) inputNote.textContent = msg; }
  function setBinding(device: any, action: any, code: any) {
    // De-conflict: a code drives one action per device, so free it from any other action first.
    for (const other of RA.INPUT_ACTIONS) {
      if (other.key === action) continue;
      const oa = s.input[device][other.key];
      const idx = oa ? oa.indexOf(code) : -1;
      if (idx === -1) continue;
      if (RA.INPUT_CRITICAL.indexOf(other.key) !== -1 && oa.length <= 1) {
        flashNote(other.label + " needs a binding on this device — rebind it before reusing this one.");
        return;
      }
      oa.splice(idx, 1);
    }
    const arr = s.input[device][action];
    if (arr.indexOf(code) === -1) arr.push(code);
    touch();
    renderInputGrid();
  }
  function removeBinding(device: any, action: any, i: any) {
    const arr = s.input[device][action];
    if (RA.INPUT_CRITICAL.indexOf(action) !== -1 && arr.length <= 1) {
      flashNote(inActLabel(action) + " must keep at least one binding on each device.");
      return;
    }
    arr.splice(i, 1);
    touch();
    renderInputGrid();
  }
  function captureKey(action: any) {
    let done = false;
    function cleanup() { if (!done) { done = true; document.removeEventListener("keydown", onKey, true); } }
    function onKey(e: any) {
      e.preventDefault();
      e.stopPropagation();
      const code = e.code;
      cleanup();
      m.close();
      if (code && code !== "Escape") setBinding("keyboard", action, code);
    }
    const m = modal({
      title: "Bind " + inActLabel(action) + " (keyboard)",
      content: h("div", { class: "capture-note" }, "Press any key…  (Esc cancels)"),
      buttons: [{ label: "Cancel" }],
      onClose: cleanup,
    });
    document.addEventListener("keydown", onKey, true);
  }
  function pickGamepad(action: any) {
    const codes = RA.PAD_BUTTONS.concat(["lstick_up", "lstick_down", "lstick_left", "lstick_right"]);
    const list = h("div", { class: "pad-pick" });
    // eslint-disable-next-line prefer-const -- assigned below (after a closure captures it); kept `let` verbatim
    let m: any;
    codes.forEach((code: any) => {
      list.appendChild(h("button", { class: "pad-pick-btn", onclick() { m.close(); setBinding("gamepad", action, code); } },
        h("img", { class: "bind-glyph", src: Assets.inputGlyphDataUrl("gamepad", code, previewFamily), alt: "" }),
        h("span", null, RA.codeLabel("gamepad", code, previewFamily))));
    });
    m = modal({ title: "Bind " + inActLabel(action) + " (gamepad)", content: list, buttons: [{ label: "Cancel" }] });
  }
  function bindCell(device: any, action: any) {
    const cell = h("div", { class: "bind-cell" });
    const arr = s.input[device][action] || [];
    const fam = device === "gamepad" ? previewFamily : undefined;
    arr.forEach((code: any, i: any) => {
      cell.appendChild(h("span", { class: "bind-chip" },
        h("img", { class: "bind-glyph", src: Assets.inputGlyphDataUrl(device, code, fam), alt: RA.codeLabel(device, code, fam), title: RA.codeLabel(device, code, fam) }),
        h("button", { class: "bind-x", title: "Remove", onclick() { removeBinding(device, action, i); } }, "×")));
    });
    // eslint-disable-next-line @typescript-eslint/no-unused-expressions -- verbatim ternary-as-statement dispatch
    cell.appendChild(h("button", { class: "bind-add", title: "Add binding", onclick() { device === "keyboard" ? captureKey(action) : pickGamepad(action); } }, "+"));
    return cell;
  }
  function renderInputGrid() {
    inputWrap.innerHTML = "";
    const grid = h("div", { class: "input-grid" });
    grid.appendChild(h("div", { class: "input-row input-head" },
      h("div", { class: "input-act" }, "Action"),
      h("div", { class: "bind-cell" }, "Keyboard"),
      h("div", { class: "bind-cell gp-head" },
        h("span", { class: "gp-head-label" }, "Gamepad"),
        h("label", { class: "gp-preview" }, h("span", null, "Preview"),
          sel(famObj, "v", famOpts, () => { previewFamily = famObj.v; renderInputGrid(); })))));
    for (const a of RA.INPUT_ACTIONS) {
      grid.appendChild(h("div", { class: "input-row" },
        h("div", { class: "input-act" }, a.label),
        bindCell("keyboard", a.key),
        bindCell("gamepad", a.key)));
    }
    inputWrap.appendChild(grid);
    inputWrap.appendChild(h("div", { class: "dim", style: "margin-top:2px" }, "Gamepad glyphs preview the controller chosen above; in-game they auto-detect the player's. Bindings stay positional — switching the preview doesn't change them."));
    inputNote = h("div", { class: "input-note" });
    inputWrap.appendChild(inputNote);
    inputWrap.appendChild(h("div", { class: "frow", style: "margin-top:6px" },
      h("button", { class: "mini", onclick() {
        confirmBox("Reset all controls to the engine defaults?", () => { s.input = RA.defaultInput(); touch(); renderInputGrid(); });
      } }, "Reset to defaults")));
  }
  renderInputGrid();
  return box;
}
