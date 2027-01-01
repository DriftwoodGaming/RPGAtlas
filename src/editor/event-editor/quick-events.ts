/* RPGAtlas — src/editor/event-editor/quick-events.ts
   Quick-event builders: place a ready-made event (Sign / Transfer / Chest /
   Villager / Shopkeeper / Innkeeper / Locked Door / Door / Save Point /
   Healing Crystal / Monster / Boss / Map Enemy / Gift NPC / Quest Giver) from a single small
   dialog without opening the full event editor. Each template generates
   ordinary pages and commands, so beginners can open the result afterwards and
   see exactly how it works.
   Sign/Transfer/Chest are a verbatim move from the editor monolith (Phase 1
   Stage C, Package 2): logic unchanged, closure vars routed through
   editor-state.ts; the toolbar refresh is imported directly from workspace.ts
   (Package 3 owns actions/toolbar; one-way edge — workspace does not import
   quick-events).
   Copyright (C) 2026 RPGAtlas contributors — GPL-3.0-or-later (see LICENSE). */
/* eslint-disable @typescript-eslint/no-explicit-any */

import { t } from "../i18n";
import { Assets, DataDefaults, RA, editorState as S, curMap } from "../editor-state";
import { characterSel } from "../art-picker";
import { h, sel, tIn, nIn, chk, field, row, tick, ticks, dbOpts, DIR_OPTS } from "../dom";
import { modal } from "../modals";
import { touch } from "../persistence";
import { renderMap } from "../map-editor/map-render";
import { refreshToolbar } from "../workspace";
import { pushUndo } from "../map-editor/history";
import { eventAt } from "../map-editor/painting";
import { flashStatus } from "../map-editor/status";
import { editCommand, shopSpecials } from "./command-defs";
import { partChoice } from "../database/part-choice";
import { openLocationPicker } from "./location-picker";
import { isBossTroop, monsterDefaults, monsterForm, monsterPages } from "./quick-monster";
import { becomeEnemy, enemyFields, pickEnemy } from "./map-enemy";
import { NEW_TEXT } from "../../shared/show-text";

  // ---- quick-event builders ----
  // Build a page from the defaults, merging cond onto (not over) the default cond.
  export function mkPage(opts: any, commands: any) {
    const p = DataDefaults.newPage();
    opts = opts || {};
    if (opts.cond) Object.assign(p.cond, opts.cond);
    for (const k in opts) if (k !== "cond") p[k] = opts[k];
    p.commands = commands || [];
    return p;
  }
  /** `same` = part of the event placed just before: one undo takes both away. */
  export function placeQuickEvent(cell: any, name: any, pages: any, same = false) {
    if (eventAt(cell.x, cell.y)) { flashStatus(t("That cell already has an event")); return null; }
    if (!same) pushUndo("Quick event");
    const ev = DataDefaults.newEvent(RA.nextId(curMap().events), cell.x, cell.y, name);
    ev.pages = pages;
    curMap().events.push(ev);
    S.selectedEvent = ev;
    touch(); renderMap(); refreshToolbar();
    return ev;
  }
  export function quickSign(cell: any) {
    if (eventAt(cell.x, cell.y)) { flashStatus(t("That cell already has an event")); return; }
    // Like Transfer/Chest: collect the content in a small dialog (here, the Show Text editor),
    // then build & place the event — no detour through the full event editor.
    const c = { ...NEW_TEXT, name: "", face: "", text: "" };
    // editCommand(cmd, onOK, skipSnapshot, snapFn, onCancel): skip the editor's own undo snapshot
    // (placeQuickEvent pushes one) and, on Cancel, do nothing so no empty event is left behind.
    editCommand(c, () => {
      placeQuickEvent(cell, t("Sign"), [
        mkPage({ charset: "sign", trigger: "action" }, [c]),
      ]);
    }, true, null, () => {});
  }
  export function quickTransfer(cell: any) {
    if (eventAt(cell.x, cell.y)) { flashStatus(t("That cell already has an event")); return; }
    const w = { mapId: S.proj.maps[0] ? S.proj.maps[0].id : 0, x: 0, y: 0, dir: 0 };
    // Keep refs to the Map/X/Y inputs so the visual picker can write back into them
    // (mirrors the full Transfer Player command form's "Pick destination" button).
    const mapSel = sel(w, "mapId", dbOpts(S.proj.maps));
    const xIn = nIn(w, "x", 0);
    const yIn = nIn(w, "y", 0);
    const content = h("div", null,
      row(field("Map", mapSel), field("X", xIn), field("Y", yIn),
        field("Facing", sel(w, "dir", DIR_OPTS))),
      h("button", { class: "mini", onclick() {
        openLocationPicker(w.mapId, w.x, w.y, (res: any) => {
          w.mapId = res.mapId; w.x = res.x; w.y = res.y;
          mapSel.value = String(res.mapId); xIn.value = res.x; yIn.value = res.y;
        });
      } }, t("📍 Pick destination on map…")));
    modal({
      title: "New Transfer Event",
      class: "roomy cmd-modal",
      content,
      buttons: [
        { label: "Create", primary: true, onClick(close: any) {
          close();
          placeQuickEvent(cell, t("Transfer"), [
            mkPage({ charset: "", trigger: "touch", priority: "below", through: true },
              [{ t: "transfer", mapId: w.mapId, x: w.x, y: w.y, dir: w.dir }]),
          ]);
        } },
        { label: "Cancel" },
      ],
      dialogKeys: true,
    });
  }
  /** A prize the way messages show it: its icon, its name and how many. */
  const prizeCode = (w: { kind: string; id: number; val: number }): string =>
    w.kind === "gold" ? "\\gold[" + w.val + "]" : "\\" + w.kind + "[" + w.id + "]" + (w.val > 1 ? " ×" + w.val : "");
  export function quickChest(cell: any) {
    if (eventAt(cell.x, cell.y)) { flashStatus(t("That cell already has an event")); return; }
    const w = { kind: "item", id: S.proj.items[0] ? S.proj.items[0].id : 0, val: 1 };
    const entryWrap = h("span");
    function redrawEntry() {
      const isGold = w.kind === "gold";
      const arr = w.kind === "weapon" ? S.proj.weapons : w.kind === "armor" ? S.proj.armors : S.proj.items;
      if (!isGold) w.id = arr[0] ? arr[0].id : 0; // keep id valid when kind changes
      entryWrap.innerHTML = "";
      entryWrap.appendChild(isGold ? h("span", null, "—") : sel(w, "id", dbOpts(arr), redrawParts));
      redrawParts();
    }
    const own: any = {}, parts = partChoice(own, () => w), partsRow = row(field("Prefix or suffix", parts.el));
    function redrawParts() { parts.redraw(); partsRow.hidden = parts.el.hidden; }
    const content = h("div", null,
      row(field("Kind", sel(w, "kind",
          [{ v: "item", l: t("Item") }, { v: "weapon", l: t("Weapon") }, { v: "armor", l: t("Armor") }, { v: "gold", l: t("Gold") }],
          redrawEntry)),
        field("Entry", entryWrap),
        field("Amount", nIn(w, "val", 1, 9999))), partsRow);
    redrawEntry();
    modal({
      title: "New Chest",
      class: "roomy cmd-modal",
      content,
      buttons: [
        { label: "Create", primary: true, onClick(close: any) {
          close();
          const give = w.kind === "gold"
            ? { t: "gold", op: "add", val: w.val }
            : { t: "item", kind: w.kind, id: w.id, op: "add", val: w.val, ...(own.parts ? { parts: own.parts } : {}) };
          const db = w.kind === "weapon" ? S.proj.weapons : w.kind === "armor" ? S.proj.armors : S.proj.items;
          const label = w.kind === "gold" || RA.byId(db, w.id) ? prizeCode(w) : "nothing";
          placeQuickEvent(cell, t("Chest"), [
            mkPage({ charset: "chest", trigger: "action" }, [
              { t: "se", name: "chest" },
              give,
              { ...NEW_TEXT, name: "", text: t("Found {label}!", { label }) },
              { t: "selfsw", key: "A", val: true },
            ]),
            mkPage({ cond: { selfSw: "A" }, charset: "chest_open", trigger: "action" }, []),
          ]);
        } },
        { label: "Cancel" },
      ],
      dialogKeys: true,
    });
  }

  // ---- NPC-flavored templates (Villager / Shopkeeper / Innkeeper / Locked Door) ----
  // Charset picker with the same live face preview the Show Text form has.
  function charsetField(w: any, key: string, label: string) {
    const preview = h("span", { class: "char-preview" });
    function redraw() {
      preview.innerHTML = "";
      const ci = Assets.charsetIndex(w[key]);
      if (ci >= 0) preview.appendChild(Assets.faceCanvas(ci));
    }
    const s = characterSel(w, key, redraw, true);
    redraw();
    return row(field(label, s), preview);
  }
  export function quickVillager(cell: any) {
    if (eventAt(cell.x, cell.y)) { flashStatus(t("That cell already has an event")); return; }
    const w = { charset: "villager_m", name: "", text: t("Nice weather today, isn't it?"), wander: true };
    const ta = h("textarea", { rows: 3, oninput(e: any) { w.text = e.target.value; } }, w.text);
    const content = h("div", null,
      charsetField(w, "charset", t("Looks like")),
      field("Name shown over the text (optional)", tIn(w, "name")),
      field("What they say", ta),
      ticks(tick("Wanders around", chk(w, "wander"), "Walks about at random instead of standing still.")));
    modal({
      title: "New Villager",
      class: "roomy cmd-modal",
      content,
      buttons: [
        { label: "Create", primary: true, onClick(close: any) {
          close();
          placeQuickEvent(cell, t("Villager"), [
            mkPage({ charset: w.charset, trigger: "action", moveType: w.wander ? "random" : "fixed" },
              [{ ...NEW_TEXT, name: w.name, face: w.charset, text: w.text }]),
          ]);
        } },
        { label: "Cancel" },
      ],
      dialogKeys: true,
    });
  }
  export function quickShopkeeper(cell: any) {
    if (eventAt(cell.x, cell.y)) { flashStatus(t("That cell already has an event")); return; }
    const w = { charset: "merchant", greeting: t("Welcome! Take a look.") };
    const goods: any[] = [];
    // Same goods list the Open Shop command form uses: rows with a ✕, plus a
    // kind/entry picker and "+ add" at the bottom.
    const list = h("div", { class: "minilist" });
    function redrawGoods() {
      list.innerHTML = "";
      goods.forEach((gd: any, i: any) => {
        const arr = gd.kind === "weapon" ? S.proj.weapons : gd.kind === "armor" ? S.proj.armors : S.proj.items;
        const e = RA.byId(arr, gd.id);
        list.appendChild(h("div", { class: "minirow" },
          h("span", null, (({ weapon: t("Weapon"), armor: t("Armor") } as any)[gd.kind] || t("Item")) + ": " + (e ? e.name : "?")),
          partChoice(gd, () => gd, t("Plain")).el,
          h("button", { class: "mini", onclick() { goods.splice(i, 1); redrawGoods(); } }, "✕")));
      });
      const pick = { kind: "item", id: S.proj.items.length ? S.proj.items[0].id : 0 };
      const entry = h("span");
      function redrawEntry() {
        const arr = pick.kind === "weapon" ? S.proj.weapons : pick.kind === "armor" ? S.proj.armors : S.proj.items;
        pick.id = arr.length ? arr[0].id : 0;
        entry.innerHTML = "";
        entry.appendChild(sel(pick, "id", dbOpts(arr)));
      }
      redrawEntry();
      list.appendChild(h("div", { class: "minirow" },
        sel(pick, "kind", [{ v: "item", l: t("Item") }, { v: "weapon", l: t("Weapon") }, { v: "armor", l: t("Armor") }], redrawEntry),
        entry,
        h("button", { class: "mini", onclick() { if (pick.id) { goods.push({ kind: pick.kind, id: pick.id }); redrawGoods(); } } }, t("+ add"))));
    }
    redrawGoods();
    const extra = shopSpecials(null);
    const content = h("div", null,
      charsetField(w, "charset", t("Looks like")),
      field("Greeting", tIn(w, "greeting")),
      h("div", { class: "fld" }, h("span", null, t("Goods for sale")), list), extra.el);
    modal({
      title: "New Shopkeeper",
      class: "roomy cmd-modal",
      content,
      buttons: [
        { label: "Create", primary: true, onClick(close: any) {
          close();
          const cmds: any[] = [];
          if (w.greeting) cmds.push({ ...NEW_TEXT, name: "", face: w.charset, text: w.greeting });
          const shop: any = { t: "shop", goods };
          extra.commit(shop);
          cmds.push(shop);
          placeQuickEvent(cell, t("Shopkeeper"), [
            mkPage({ charset: w.charset, trigger: "action" }, cmds),
          ]);
        } },
        { label: "Cancel" },
      ],
      dialogKeys: true,
    });
  }
  export function quickInnkeeper(cell: any) {
    if (eventAt(cell.x, cell.y)) { flashStatus(t("That cell already has an event")); return; }
    const w = { charset: "villager_f", price: 20 };
    const content = h("div", null,
      charsetField(w, "charset", t("Looks like")),
      row(field(t("Price per night ({currency})", { currency: S.proj.system.currency }), nIn(w, "price", 0, 99999))));
    modal({
      title: "New Innkeeper",
      class: "roomy cmd-modal",
      content,
      buttons: [
        { label: "Create", primary: true, onClick(close: any) {
          close();
          const cur = S.proj.system.currency;
          placeQuickEvent(cell, t("Innkeeper"), [
            mkPage({ charset: w.charset, trigger: "action" }, [
              { ...NEW_TEXT, name: "", face: w.charset,
                text: t("Welcome, traveler! A cozy bed is {price} {cur} a night. Care to rest?", { price: w.price, cur }) },
              { t: "choices", options: [t("Rest ({price} {cur})", { price: w.price, cur }), t("Not now")], branches: [
                [
                  { t: "if", cond: { kind: "gold", cmp: ">=", val: w.price }, then: [
                    { t: "gold", op: "sub", val: w.price },
                    // lights out: a long black flash reads as falling asleep
                    { t: "flash", color: "#000000", opacity: 1, duration: 90, wait: true },
                    { t: "heal", full: true },
                    { t: "se", name: "heal" },
                    { ...NEW_TEXT, name: "", face: w.charset,
                      text: t("Rise and shine! You feel completely refreshed.") },
                  ], else: [
                    { ...NEW_TEXT, name: "", face: w.charset,
                      text: t("Oh dear — you're a little short on {cur}. Come back when you have {price}.", { cur, price: w.price }) },
                  ] },
                ],
                [
                  { ...NEW_TEXT, name: "", face: w.charset, text: t("Safe travels! Come back anytime.") },
                ],
              ] },
            ]),
          ]);
        } },
        { label: "Cancel" },
      ],
      dialogKeys: true,
    });
  }

  // ---- more staples (Door / Save Point / Healing Crystal / Monster / Gift / Quest Giver) ----
  // A press-to-open door: like Transfer, but action-triggered with a door sound —
  // the player walks up and presses it rather than stepping straight through.
  /** A door of its own picture swings open first; without one the doorway is on the map. */
  const throughDoor = (w: any): any[] => [
    { t: "se", name: "door" },
    ...(w.charset ? [{ t: "openEvent", way: "open", ticks: 24 }] : []),
    { t: "transfer", mapId: w.mapId, x: w.x, y: w.y, dir: w.dir },
  ];
  const doorLook = (w: any): any => field("Picture", characterSel(w, "charset"));
  export function quickDoor(cell: any) {
    if (eventAt(cell.x, cell.y)) { flashStatus(t("That cell already has an event")); return; }
    const w = { charset: "", mapId: S.proj.maps[0] ? S.proj.maps[0].id : 0, x: 0, y: 0, dir: 0 };
    const mapSel = sel(w, "mapId", dbOpts(S.proj.maps));
    const xIn = nIn(w, "x", 0);
    const yIn = nIn(w, "y", 0);
    const content = h("div", null,
      row(field("Leads to — Map", mapSel), field("X", xIn), field("Y", yIn),
        field("Facing", sel(w, "dir", DIR_OPTS)), doorLook(w)),
      h("button", { class: "mini", onclick() {
        openLocationPicker(w.mapId, w.x, w.y, (res: any) => {
          w.mapId = res.mapId; w.x = res.x; w.y = res.y;
          mapSel.value = String(res.mapId); xIn.value = res.x; yIn.value = res.y;
        });
      } }, t("📍 Pick destination on map…")),
      h("div", { class: "dim" },
        t("Place it on the doorway tile. The player presses it to open: it plays the door sound, then takes them across. Choose a picture (such as Door) if the map has no door painted there; it opens once and shuts again behind the player.")));
    modal({
      title: "New Door",
      class: "roomy cmd-modal",
      content,
      buttons: [
        { label: "Create", primary: true, onClick(close: any) {
          close();
          placeQuickEvent(cell, t("Door"), [
            mkPage({ charset: w.charset, trigger: "action" }, throughDoor(w)),
          ]);
        } },
        { label: "Cancel" },
      ],
      dialogKeys: true,
    });
  }
  export function quickSavePoint(cell: any) {
    if (eventAt(cell.x, cell.y)) { flashStatus(t("That cell already has an event")); return; }
    const w = { heal: true };
    const content = h("div", null,
      ticks(tick("Also fully heal the party", chk(w, "heal"))),
      h("div", { class: "dim" },
        t("A glowing save point. The player presses it to open the Save screen — and, if you like, wakes up fully restored first.")));
    modal({
      title: "New Save Point",
      class: "roomy cmd-modal",
      content,
      buttons: [
        { label: "Create", primary: true, onClick(close: any) {
          close();
          const cmds: any[] = [{ t: "se", name: "save" }];
          if (w.heal) cmds.push({ t: "heal", full: true });
          cmds.push({ t: "save" });
          placeQuickEvent(cell, t("Save Point"), [
            mkPage({ charset: "savepoint", trigger: "action" }, cmds),
          ]);
        } },
        { label: "Cancel" },
      ],
      dialogKeys: true,
    });
  }
  export function quickHealingCrystal(cell: any) {
    if (eventAt(cell.x, cell.y)) { flashStatus(t("That cell already has an event")); return; }
    const w = { text: t("The crystal's warm light washes over you. You feel completely restored!") };
    const ta = h("textarea", { rows: 3, oninput(e: any) { w.text = e.target.value; } }, w.text);
    const content = h("div", null,
      field("Message when touched", ta),
      h("div", { class: "dim" },
        t("A glowing crystal that fully restores the party's HP and MP every time it's touched.")));
    modal({
      title: "New Healing Crystal",
      class: "roomy cmd-modal",
      content,
      buttons: [
        { label: "Create", primary: true, onClick(close: any) {
          close();
          placeQuickEvent(cell, t("Healing Crystal"), [
            mkPage({ charset: "crystal", trigger: "action" }, [
              { t: "se", name: "heal" },
              { t: "heal", full: true },
              { ...NEW_TEXT, name: "", text: w.text },
            ]),
          ]);
        } },
        { label: "Cancel" },
      ],
      dialogKeys: true,
    });
  }
  /** A monster to meet on the map, or (`boss`) one that guards something. */
  export function quickMonster(cell: any, boss = false) {
    if (eventAt(cell.x, cell.y)) { flashStatus(t("That cell already has an event")); return; }
    const troops = S.proj.troops, w = monsterDefaults((boss && troops.find(isBossTroop)) || troops[0]);
    modal({
      title: boss ? "New Boss" : "New Monster",
      class: "roomy cmd-modal quick-monster",
      content: monsterForm(w),
      buttons: [
        { label: "Create", primary: true, onClick(close: any) {
          close();
          placeQuickEvent(cell, boss ? t("Boss") : t("Monster"), monsterPages(w, mkPage));
        } },
        { label: "Cancel" },
      ],
      dialogKeys: true,
    });
  }
  export const quickBoss = (cell: any) => quickMonster(cell, true);
  /** An enemy that is fought right on the map (Action Combat). */
  export function quickMapEnemy(cell: any) {
    if (eventAt(cell.x, cell.y)) { flashStatus(t("That cell already has an event")); return; }
    pickEnemy(0, (enemy) => {
      const page = mkPage({}, []), body = h("div", { class: "foe-quick" });
      becomeEnemy(page, enemy);
      const draw = () => body.replaceChildren(...enemyFields(page, draw, true), h("div", { class: "dim" }, t("Double-click the finished event to change anything, or to add commands for when it is beaten.")));
      draw();
      modal({
        title: "New Map Enemy",
        class: "roomy cmd-modal",
        draft: true,
        content: body,
        buttons: [
          { label: "Create", primary: true, onClick(close: any) {
            close();
            placeQuickEvent(cell, (RA.byId(S.proj.enemies, page.combat.enemyId) || enemy).name, [page]);
          } },
          { label: "Cancel" },
        ],
        dialogKeys: true,
      });
    });
  }
  export function quickGift(cell: any) {
    if (eventAt(cell.x, cell.y)) { flashStatus(t("That cell already has an event")); return; }
    const w: any = { charset: "villager_m", kind: "item",
      id: S.proj.items[0] ? S.proj.items[0].id : 0, val: 1,
      text: t("Here, take this — you've earned it!"), after: t("Take care out there!") };
    const entryWrap = h("span");
    function redrawEntry() {
      const isGold = w.kind === "gold";
      const arr = w.kind === "weapon" ? S.proj.weapons : w.kind === "armor" ? S.proj.armors : S.proj.items;
      if (!isGold) w.id = arr[0] ? arr[0].id : 0; // keep id valid when kind changes
      entryWrap.innerHTML = "";
      entryWrap.appendChild(isGold ? h("span", null, "—") : sel(w, "id", dbOpts(arr)));
    }
    const content = h("div", null,
      charsetField(w, "charset", t("Looks like")),
      row(field("Kind", sel(w, "kind",
          [{ v: "item", l: t("Item") }, { v: "weapon", l: t("Weapon") }, { v: "armor", l: t("Armor") }, { v: "gold", l: t("Gold") }],
          redrawEntry)),
        field("Gift", entryWrap),
        field("Amount", nIn(w, "val", 1, 9999))),
      field("What they say when giving it", tIn(w, "text")),
      field("What they say afterward", tIn(w, "after")),
      h("div", { class: "dim" },
        t("Gives the gift once, then only repeats the afterward line (self-switch A).")));
    redrawEntry();
    modal({
      title: "New Gift NPC",
      class: "roomy cmd-modal",
      content,
      buttons: [
        { label: "Create", primary: true, onClick(close: any) {
          close();
          const give = w.kind === "gold"
            ? { t: "gold", op: "add", val: w.val }
            : { t: "item", kind: w.kind, id: w.id, op: "add", val: w.val };
          placeQuickEvent(cell, t("Gift NPC"), [
            mkPage({ charset: w.charset, trigger: "action" }, [
              { ...NEW_TEXT, name: w.name || "", face: w.charset, text: w.text },
              { t: "se", name: "item" },
              give,
              ...(w.kind === "gold" || w.id ? [{ ...NEW_TEXT, name: "", text: t("You got {prizeCode}!", { prizeCode: prizeCode(w) }) }] : []),
              { t: "selfsw", key: "A", val: true },
            ]),
            mkPage({ cond: { selfSw: "A" }, charset: w.charset, trigger: "action" },
              [{ ...NEW_TEXT, name: "", face: w.charset, text: w.after }]),
          ]);
        } },
        { label: "Cancel" },
      ],
      dialogKeys: true,
    });
  }
  export function quickQuestGiver(cell: any) {
    if (eventAt(cell.x, cell.y)) { flashStatus(t("That cell already has an event")); return; }
    const quests = S.proj.quests || [];
    const w: any = { charset: "elder",
      questId: quests[0] ? quests[0].id : 0,
      text: t("Please, I need your help. Will you take on this task?"),
      after: t("Thank you — I'm counting on you!"),
      done: t("You did it! Thank you so much!") };
    const content = h("div", null,
      charsetField(w, "charset", t("Looks like")),
      field("Quest to start", sel(w, "questId", dbOpts(quests, "(none)"))),
      field("What they say when giving the quest", tIn(w, "text")),
      field("What they say while it isn't done yet", tIn(w, "after")),
      field("What they say when it's done", tIn(w, "done")),
      h("div", { class: "dim" },
        t("Starts the quest. When the player comes back with every objective done, the quest is completed and its rewards are handed over. Add quests in Database ▸ Quests first.")));
    modal({
      title: "New Quest Giver",
      class: "roomy cmd-modal",
      content,
      buttons: [
        { label: "Create", primary: true, onClick(close: any) {
          close();
          const cmds: any[] = [{ ...NEW_TEXT, name: "", face: w.charset, text: w.text }];
          if (w.questId) cmds.push({ t: "questStart", questId: w.questId });
          cmds.push({ t: "selfsw", key: "A", val: true });
          const waiting = { ...NEW_TEXT, name: "", face: w.charset, text: w.after };
          // Complete Quest does nothing until every objective is met, so it is
          // safe to try on each visit; the branch then picks the right line.
          const back: any[] = w.questId ? [
            { t: "questComplete", questId: w.questId },
            { t: "if", cond: { kind: "quest", questId: w.questId, status: "completed" },
              then: [{ ...NEW_TEXT, name: "", face: w.charset, text: w.done }], else: [waiting] },
          ] : [waiting];
          placeQuickEvent(cell, t("Quest Giver"), [
            mkPage({ charset: w.charset, trigger: "action" }, cmds),
            mkPage({ cond: { selfSw: "A" }, charset: w.charset, trigger: "action" },
              back),
          ]);
        } },
        { label: "Cancel" },
      ],
      dialogKeys: true,
    });
  }
  export function quickLockedDoor(cell: any) {
    if (eventAt(cell.x, cell.y)) { flashStatus(t("That cell already has an event")); return; }
    const w = { charset: "", keyId: S.proj.items[0] ? S.proj.items[0].id : 0, consume: false,
      mapId: S.proj.maps[0] ? S.proj.maps[0].id : 0, x: 0, y: 0, dir: 0 };
    const mapSel = sel(w, "mapId", dbOpts(S.proj.maps));
    const xIn = nIn(w, "x", 0);
    const yIn = nIn(w, "y", 0);
    const content = h("div", null,
      row(field("Key item", sel(w, "keyId", dbOpts(S.proj.items))),
        tick("Key is used up", chk(w, "consume"))),
      row(field("Leads to — Map", mapSel), field("X", xIn), field("Y", yIn),
        field("Facing", sel(w, "dir", DIR_OPTS)), doorLook(w)),
      h("button", { class: "mini", onclick() {
        openLocationPicker(w.mapId, w.x, w.y, (res: any) => {
          w.mapId = res.mapId; w.x = res.x; w.y = res.y;
          mapSel.value = String(res.mapId); xIn.value = res.x; yIn.value = res.y;
        });
      } }, t("📍 Pick destination on map…")),
      h("div", { class: "dim" },
        t("Place it on the doorway tile: it blocks the way and says it's locked until the player has the key — after that it works like a normal door.")));
    modal({
      title: "New Locked Door",
      class: "roomy cmd-modal",
      content,
      buttons: [
        { label: "Create", primary: true, onClick(close: any) {
          close();
          const key = RA.byId(S.proj.items, w.keyId);
          const keyName = key ? key.name : "key";
          const unlock: any[] = [{ t: "se", name: "door" }];
          if (w.consume) unlock.push({ t: "item", kind: "item", id: w.keyId, op: "sub", val: 1 });
          unlock.push({ ...NEW_TEXT, name: "", text: t("You unlock the door with the {keyName}!", { keyName }) });
          unlock.push({ t: "selfsw", key: "A", val: true });
          placeQuickEvent(cell, t("Locked Door"), [
            // Page 1 blocks (default priority "same") until the key turns.
            mkPage({ charset: w.charset, trigger: "action" }, [
              { t: "if", cond: { kind: "item", itemKind: "item", id: w.keyId }, then: unlock, else: [
                { t: "se", name: "buzzer" },
                { ...NEW_TEXT, name: "", text: t("It's locked. You need the {keyName}.", { keyName }) },
              ] },
            ]),
            // Page 2 (after self-switch A): an ordinary walk-through door.
            w.charset
              ? mkPage({ cond: { selfSw: "A" }, charset: w.charset, trigger: "touch" }, throughDoor(w))
              : mkPage({ cond: { selfSw: "A" }, charset: "", trigger: "touch", priority: "below", through: true },
                [{ t: "transfer", mapId: w.mapId, x: w.x, y: w.y, dir: w.dir }]),
          ]);
        } },
        { label: "Cancel" },
      ],
      dialogKeys: true,
    });
  }
