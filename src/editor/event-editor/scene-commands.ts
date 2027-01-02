/* RPGAtlas — src/editor/event-editor/scene-commands.ts
   The windows of the commands that stage a scene (fades, cinema bars, banners, the
   camera), of their small helpers (Wait for OK, Note, Exit Event) and of Get Game
   Data, and how each reads in the command list. What they do in a game is in
   engine/interpreter/commands/staging.ts and its neighbors.
   Copyright (C) 2026 RPGAtlas contributors — GPL-3.0-or-later (see LICENSE). */
/* eslint-disable @typescript-eslint/no-explicit-any */

import { t as tr } from "../i18n";
import { RA, curMap, editorState as S } from "../editor-state";
import { DIR_OPTS, MUSIC_OPTS, chk, dbOpts, field, h, hint, nIn, row, sel, tIn, tick, ticks, varOpts } from "../dom";
import {
  PARAM_LABEL, PARAM_OPTS, actorLabel, actorOnlyOpts, actorPartyOpts, currencyLabel, currencyOpts, eventOpts, moveTargetName, setCurrency, varName, whoName, whoOpts,
} from "./command-options";
import { openLocationPicker } from "./location-picker";

const LENGTH = "Frames (60 = 1 second)";
const thisOrEvent = () => [{ v: 0, l: tr("This Event") }, ...eventOpts().slice(1)];
const waitTick = (w: any) => ticks(tick("Wait until it is done", chk(w, "wait"), "The next command starts after that."));
/** A command that has nothing to set. */
const plain = (t: string, label: string) => ({ t, label, make: () => ({ t }), form: () => () => {} });

/** X and Y of a tile, with a button that shows the map. */
function spotFields(w: any, keyX: string, keyY: string): any {
  const x = nIn(w, keyX, 0, 999), y = nIn(w, keyY, 0, 999);
  const el = row(field("X", x), field("Y", y), h("button", { type: "button", class: "mini", onclick() {
    const map: any = curMap();
    openLocationPicker(map && map.id, w[keyX], w[keyY], (at: any) => {
      w[keyX] = at.x; w[keyY] = at.y;
      x.value = at.x; y.value = at.y;
    });
  } }, tr("📍 Pick on the map…")));
  return el;
}

const COLORS = [{ v: "#000000", l: tr("Black") }, { v: "#ffffff", l: tr("White") }, { v: "#8c1010", l: tr("Red") }, { v: "own", l: tr("Another color…") }];

/** The numbers Get Game Data can read, in the order they are offered. */
const DATA: { v: string; l: string; group: string }[] = [
  { v: "gold", l: tr("Money"), group: tr("Party") }, { v: "item", l: tr("How many of an item"), group: tr("Party") },
  { v: "hero", l: tr("A hero's level or stat"), group: tr("Party") }, { v: "partySize", l: tr("Number of heroes"), group: tr("Party") },
  { v: "steps", l: tr("Steps walked"), group: tr("Party") },
  { v: "playerX", l: tr("Player's X"), group: tr("Places") }, { v: "playerY", l: tr("Player's Y"), group: tr("Places") },
  { v: "playerDir", l: tr("Where the player looks (0 down, 1 left, 2 right, 3 up)"), group: tr("Places") },
  { v: "eventX", l: tr("An event's X"), group: tr("Places") }, { v: "eventY", l: tr("An event's Y"), group: tr("Places") },
  { v: "mapId", l: tr("Number of the map"), group: tr("Places") },
  { v: "playTime", l: tr("Seconds played"), group: tr("Time") }, { v: "timer", l: tr("Seconds left on the timer"), group: tr("Time") },
  { v: "hour", l: tr("Hour of the day"), group: tr("Time") },
];
const statOpts = () => [{ v: "level", l: tr("Level") }, { v: "exp", l: tr("EXP") }, { v: "hp", l: tr("HP") }, { v: "mp", l: tr("MP") }, { v: "tp", l: tr("TP") }, ...PARAM_OPTS];
const statName = (stat: any = "level") => PARAM_LABEL[stat] || (statOpts().find((o) => o.v === stat) || { l: String(stat || "") }).l;
const itemsOf = (kind: any): any[] => (kind === "weapon" ? S.proj.weapons : kind === "armor" ? S.proj.armors : S.proj.items);
const nameIn = (list: any[], id: any) => (RA.byId(list, id) || { name: "#" + id }).name;

/** Change HP and Change MP: a hero, more or less, a number or a variable. */
function pointsForm(c: any, box: any, ko: boolean): () => void {
  const w = { actorId: Number(c.actorId) || 0, op: c.op || "sub", value: c.value == null ? 10 : c.value, src: Number(c.valVarId) >= 1 ? "var" : "const", varId: Number(c.valVarId) || 1, allowKo: !!c.allowKo };
  const amount = field("Amount", nIn(w, "value", 0)), other = field("Variable", sel(w, "varId", varOpts().slice(1)));
  const show = () => { amount.hidden = w.src === "var"; other.hidden = !amount.hidden; };
  box.appendChild(row(field("Hero", sel(w, "actorId", actorPartyOpts())),
    field("Op", sel(w, "op", [{ v: "add", l: tr("Increase") }, { v: "sub", l: tr("Decrease") }])),
    field("Amount from", sel(w, "src", [{ v: "const", l: tr("Constant") }, { v: "var", l: tr("Variable") }], show)), amount, other));
  show();
  if (ko) box.appendChild(ticks(tick("Can knock out", chk(w, "allowKo"), "A hero may fall to 0 HP. If all of them do, the game is over. Without it, 1 HP is left.")));
  return () => {
    c.actorId = Number(w.actorId); c.op = w.op; c.value = Number(w.value) || 0;
    if (w.src === "var") c.valVarId = Number(w.varId); else delete c.valVarId;
    if (ko) c.allowKo = w.allowKo;
  };
}

export const SCENE_COMMANDS: any[] = [
  { t: "fadeOut", label: tr("Fade-Out Screen"), make: () => ({ t: "fadeOut", color: "#000000", frames: 30, wait: true }),
    form(c: any, box: any) {
      const now = c.color || "#000000";
      const w = { pick: COLORS.some((x) => x.v === now) ? now : "own", own: now, frames: c.frames == null ? 30 : c.frames, wait: c.wait !== false };
      const own = field("Your color", h("input", { type: "color", value: w.own, oninput(e: any) { w.own = e.target.value; } }));
      const show = () => { own.hidden = w.pick !== "own"; };
      box.appendChild(row(field("Color", sel(w, "pick", COLORS, show)), own, field(LENGTH, nIn(w, "frames", 0, 3600))));
      show();
      box.appendChild(waitTick(w));
      box.appendChild(hint("Covers the whole picture, the HUD too. It stays covered, even when the player goes to another map, until a Fade-In Screen. Messages can still be read."));
      return () => { c.color = w.pick === "own" ? w.own : w.pick; c.frames = Number(w.frames); c.wait = w.wait; };
    } },
  { t: "fadeIn", label: tr("Fade-In Screen"), make: () => ({ t: "fadeIn", frames: 30, wait: true }),
    form(c: any, box: any) {
      const w = { frames: c.frames == null ? 30 : c.frames, wait: c.wait !== false };
      box.appendChild(field(LENGTH, nIn(w, "frames", 0, 3600)));
      box.appendChild(waitTick(w));
      box.appendChild(hint("Shows the picture again after a Fade-Out Screen."));
      return () => { c.frames = Number(w.frames); c.wait = w.wait; };
    } },
  { t: "bars", label: tr("Cinema Bars"), make: () => ({ t: "bars", show: true, frames: 30, wait: false }),
    form(c: any, box: any) {
      const w = { show: String(c.show !== false), frames: c.frames == null ? 30 : c.frames, wait: !!c.wait };
      box.appendChild(row(field("Bars", sel(w, "show", [{ v: "true", l: tr("Show") }, { v: "false", l: tr("Hide") }])), field(LENGTH, nIn(w, "frames", 0, 3600))));
      box.appendChild(waitTick(w));
      box.appendChild(hint("Black bars at the top and the bottom, as in a film. The HUD makes way for them."));
      return () => { c.show = w.show === "true"; c.frames = Number(w.frames); c.wait = w.wait; };
    } },
  { t: "banner", label: tr("Show Banner"), make: () => ({ t: "banner", title: "", sub: "", at: "top", frames: 180, wait: false }),
    form(c: any, box: any) {
      const w = { title: c.title || "", sub: c.sub || "", at: c.at || "top", frames: c.frames == null ? 180 : c.frames, wait: !!c.wait };
      const title = tIn(w, "title");
      title.placeholder = tr("(the name of the map)");
      box.appendChild(row(field("Title", title), field("Small line under it", tIn(w, "sub"))));
      box.appendChild(row(field("Where", sel(w, "at", [{ v: "top", l: tr("Top") }, { v: "middle", l: tr("Middle") }, { v: "bottom", l: tr("Bottom") }])), field(LENGTH, nIn(w, "frames", 30, 3600))));
      box.appendChild(waitTick(w));
      box.appendChild(hint("A big title over the map that goes away by itself: the name of a place, a chapter, a day. Leave the title empty to show the name of the map."));
      return () => { c.title = w.title; c.sub = w.sub; c.at = w.at; c.frames = Number(w.frames); c.wait = w.wait; };
    } },
  { t: "camera", label: tr("Move Camera To"), make: () => ({ t: "camera", to: "player", frames: 60, wait: true }),
    form(c: any, box: any) {
      const w = { to: c.to == null ? "player" : c.to, x: c.x || 0, y: c.y || 0, frames: c.frames == null ? 60 : c.frames, wait: c.wait !== false };
      const spot = spotFields(w, "x", "y"), show = () => { spot.hidden = w.to !== "spot"; };
      box.appendChild(row(field("Look at", sel(w, "to", whoOpts({ v: "spot", l: tr("A place on the map") }), show)), field(LENGTH, nIn(w, "frames", 0, 3600))));
      box.appendChild(spot);
      show();
      box.appendChild(waitTick(w));
      box.appendChild(hint("The camera glides there and stays, and goes along with an event that walks. Choose “Player” to bring it back."));
      return () => {
        c.to = w.to; c.frames = Number(w.frames); c.wait = w.wait;
        if (w.to === "spot") { c.x = Number(w.x); c.y = Number(w.y); } else { delete c.x; delete c.y; }
      };
    } },
  { t: "hud", label: tr("Show or Hide the HUD"), make: () => ({ t: "hud", show: false }),
    form(c: any, box: any) {
      const w = { show: String(c.show !== false) };
      box.appendChild(field("HUD", sel(w, "show", [{ v: "true", l: tr("Show") }, { v: "false", l: tr("Hide") }])));
      box.appendChild(hint("The HUD is what lies over the map: hearts, quests, the clock. It stays hidden until you show it again, in saved games too."));
      return () => { c.show = w.show === "true"; };
    } },
  plain("waitKey", tr("Wait for OK Button")),
  { t: "waitMove", label: tr("Wait for Movement"), make: () => ({ t: "waitMove", target: "all" }),
    form(c: any, box: any) {
      const w = { target: c.target == null ? "all" : c.target };
      box.appendChild(field("Who", sel(w, "target", whoOpts({ v: "all", l: tr("Everybody") }))));
      box.appendChild(hint("Goes on when they have walked the route you gave them with Set Move Route. Lets several people walk at the same time. A route that repeats is not waited for."));
      return () => { c.target = w.target; };
    } },
  { t: "face", label: tr("Turn to Face"), make: () => ({ t: "face", target: "this", toward: "player" }),
    form(c: any, box: any) {
      const w = { target: c.target == null ? "this" : c.target, toward: c.toward == null ? "player" : c.toward };
      box.appendChild(row(field("Who turns", sel(w, "target", whoOpts())), field("Looks at", sel(w, "toward", whoOpts()))));
      return () => { c.target = w.target; c.toward = w.toward; };
    } },
  { t: "eventPlace", label: tr("Set Event Location"), make: () => ({ t: "eventPlace", eventId: 0, x: 0, y: 0 }),
    form(c: any, box: any) {
      const how = Number(c.swapId) ? "swap" : c.byVar ? "var" : "spot";
      const w = { eventId: Number(c.eventId) || 0, how, x: how === "spot" ? c.x || 0 : 0, y: how === "spot" ? c.y || 0 : 0, vx: how === "var" ? c.x || 1 : 1, vy: how === "var" ? c.y || 1 : 1, swapId: Number(c.swapId) || 0, dir: c.dir == null ? -1 : c.dir };
      const spot = spotFields(w, "x", "y");
      const vars = row(field("X from variable", sel(w, "vx", varOpts().slice(1))), field("Y from variable", sel(w, "vy", varOpts().slice(1))));
      const swap = field("Changes places with", sel(w, "swapId", eventOpts()));
      const show = () => { spot.hidden = w.how !== "spot"; vars.hidden = w.how !== "var"; swap.hidden = w.how !== "swap"; };
      box.appendChild(row(field("Event", sel(w, "eventId", thisOrEvent())),
        field("Where to", sel(w, "how", [{ v: "spot", l: tr("A place on the map") }, { v: "var", l: tr("A place from two variables") }, { v: "swap", l: tr("Where another event is") }], show)),
        field("Facing", sel(w, "dir", [{ v: -1, l: tr("As it is") }, ...DIR_OPTS]))));
      box.append(spot, vars, swap);
      show();
      box.appendChild(hint("The event is there at once, without walking. It is back at its own place when the player returns to this map."));
      return () => {
        for (const key of ["x", "y", "byVar", "swapId", "dir"]) delete c[key];
        c.eventId = Number(w.eventId);
        if (w.how === "swap") c.swapId = Number(w.swapId);
        else if (w.how === "var") { c.x = Number(w.vx); c.y = Number(w.vy); c.byVar = true; }
        else { c.x = Number(w.x); c.y = Number(w.y); }
        if (Number(w.dir) >= 0) c.dir = Number(w.dir);
      };
    } },
  { t: "unerase", label: tr("Bring Back Event"), make: () => ({ t: "unerase", eventId: 0 }),
    form(c: any, box: any) {
      const w = { eventId: Number(c.eventId) || 0 };
      box.appendChild(field("Event", sel(w, "eventId", eventOpts())));
      box.appendChild(hint("Shows an event again that an Erase Event took away."));
      return () => { c.eventId = Number(w.eventId); };
    } },
  plain("exitEvent", tr("Exit Event")),
  { t: "note", label: tr("Note"), make: () => ({ t: "note", text: "" }),
    form(c: any, box: any) {
      const text = h("textarea", { rows: 4 }, c.text || "");
      box.appendChild(field("Your note", text));
      box.appendChild(hint("Only you see it. In the game it does nothing."));
      return () => { c.text = text.value; };
    } },
  { t: "changeHp", label: tr("Change HP"), make: () => ({ t: "changeHp", actorId: 0, op: "sub", value: 10, allowKo: false }), form: (c: any, box: any) => pointsForm(c, box, true) },
  { t: "changeMp", label: tr("Change MP"), make: () => ({ t: "changeMp", actorId: 0, op: "sub", value: 10 }), form: (c: any, box: any) => pointsForm(c, box, false) },
  { t: "partyLead", label: tr("Change Leader"), make: () => ({ t: "partyLead", actorId: S.proj.actors[0] ? S.proj.actors[0].id : 1 }),
    form(c: any, box: any) {
      const w = { actorId: Number(c.actorId) || 1 };
      box.appendChild(field("Walks in front", sel(w, "actorId", actorOnlyOpts())));
      box.appendChild(hint("Somebody who is not in the party changes nothing."));
      return () => { c.actorId = Number(w.actorId); };
    } },
  { t: "getData", label: tr("Get Game Data"), make: () => ({ t: "getData", varId: 1, what: "gold" }),
    form(c: any, box: any) {
      const w = { varId: c.varId || 1, what: c.what || "gold", currencyId: c.currencyId || 1, kind: c.kind || "item", id: c.id || 1, actorId: c.actorId || (S.proj.actors[0] ? S.proj.actors[0].id : 1), stat: c.stat || "level", eventId: Number(c.eventId) || 0 };
      const more = h("div", { class: "frow" });
      const show = () => {
        more.replaceChildren();
        if (w.what === "gold") more.append(field("Currency", sel(w, "currencyId", currencyOpts())));
        else if (w.what === "hero") more.append(field("Hero", sel(w, "actorId", actorOnlyOpts())), field("Read", sel(w, "stat", statOpts())));
        else if (w.what === "eventX" || w.what === "eventY") more.append(field("Event", sel(w, "eventId", thisOrEvent())));
        else if (w.what === "item") {
          const list = itemsOf(w.kind);
          if (!RA.byId(list, w.id) && list[0]) w.id = list[0].id;
          more.append(field("Kind", sel(w, "kind", [{ v: "item", l: tr("Item") }, { v: "weapon", l: tr("Weapon") }, { v: "armor", l: tr("Armor") }], show)), field("Entry", sel(w, "id", dbOpts(list))));
        }
      };
      box.appendChild(row(field("What", sel(w, "what", DATA, show)), field("Store in Variable", sel(w, "varId", varOpts().slice(1)))));
      box.appendChild(more);
      show();
      box.appendChild(hint("Writes the number into the variable once, when the command runs. Then a Conditional Branch can look at it, or a message can show it with \\V[1]."));
      return () => {
        for (const key of ["currencyId", "kind", "id", "actorId", "stat", "eventId"]) delete c[key];
        c.varId = Number(w.varId); c.what = w.what;
        if (w.what === "gold") setCurrency(c, w.currencyId);
        else if (w.what === "item") { c.kind = w.kind; c.id = Number(w.id); }
        else if (w.what === "hero") { c.actorId = Number(w.actorId); c.stat = w.stat; }
        else if ((w.what === "eventX" || w.what === "eventY") && Number(w.eventId)) c.eventId = Number(w.eventId);
      };
    } },
  plain("openMenu", tr("Open Menu")),
  plain("openLoad", tr("Open Load Screen")),
  plain("autosave", tr("Autosave")),
  { t: "fadeAudio", label: tr("Fade-Out Music"), make: () => ({ t: "fadeAudio", what: "music", ms: 2000 }),
    form(c: any, box: any) {
      const w = { what: c.what || "music", ms: c.ms == null ? 2000 : c.ms };
      box.appendChild(row(field("What goes quiet", sel(w, "what", [{ v: "music", l: tr("The music") }, { v: "bgs", l: tr("Background sounds") }, { v: "all", l: tr("Both") }])), field("Fade ms", nIn(w, "ms", 0, 60000))));
      box.appendChild(hint("1000 ms = 1 second. It stays quiet until a Change Music, a Background Sound or another map."));
      return () => { c.what = w.what; c.ms = Number(w.ms); };
    } },
  { t: "battleMusic", label: tr("Change Battle Music"), make: () => ({ t: "battleMusic", theme: "battle" }),
    form(c: any, box: any) {
      const w = { theme: c.theme || "" };
      const songs: any = [{ v: "", l: tr("(the game's battle music)") }, ...MUSIC_OPTS()];
      songs.stringValues = true;
      box.appendChild(field("Theme", sel(w, "theme", songs)));
      box.appendChild(hint("Plays in every battle from now on, in saved games too. A troop with its own music keeps it."));
      return () => { c.theme = w.theme; };
    } },
];

const seconds = (frames: any, usual: number) => Math.round((frames == null ? usual : Number(frames) || 0) / 6) / 10;

/** The line of one of these in the command list; null = not one of them. */
export function sceneSummary(c: any): string | null {
  switch (c.t) {
    case "fadeOut": return tr("Fade-Out Screen ({n}s)", { n: seconds(c.frames, 30) });
    case "fadeIn": return tr("Fade-In Screen ({n}s)", { n: seconds(c.frames, 30) });
    case "bars": return c.show === false ? tr("Cinema Bars: hide") : tr("Cinema Bars: show");
    case "banner": return tr("Show Banner: {text}", { text: c.title || tr("(the name of the map)") }) + (c.sub ? " / " + c.sub : "");
    case "camera": return tr("Camera → {who} ({n}s)", { who: c.to === "spot" ? (c.x || 0) + "," + (c.y || 0) : whoName(c.to), n: seconds(c.frames, 60) });
    case "hud": return c.show === false ? tr("Hide the HUD") : tr("Show the HUD");
    case "waitKey": return tr("Wait for OK Button");
    case "waitMove": return tr("Wait for Movement: {who}", { who: c.target === "all" ? tr("Everybody") : whoName(c.target) });
    case "face": return tr("{who} turns to {other}", { who: whoName(c.target), other: whoName(c.toward) });
    case "eventPlace": {
      const who = c.eventId ? moveTargetName(c.eventId) : tr("This Event");
      return Number(c.swapId) ? tr("Set Event Location: {who} ↔ {other}", { who, other: moveTargetName(c.swapId) })
        : tr("Set Event Location: {who} → {place}", { who, place: c.byVar ? tr("Var") + " " + varName(c.x) + ", " + varName(c.y) : (c.x || 0) + "," + (c.y || 0) });
    }
    case "unerase": return tr("Bring Back Event: {name}", { name: moveTargetName(c.eventId) });
    case "exitEvent": return tr("Exit Event");
    case "note": return "✎ " + String(c.text || "").split("\n")[0].slice(0, 90);
    case "changeHp": case "changeMp": {
      const amount = (c.op === "add" ? "+" : "−") + (Number(c.valVarId) >= 1 ? tr("Var") + " " + varName(c.valVarId) : c.value || 0);
      return (c.t === "changeHp" ? tr("Change HP") : tr("Change MP")) + ": " + actorLabel(c.actorId || 0) + " " + amount + (c.allowKo ? " " + tr("(can KO)") : "");
    }
    case "partyLead": return tr("Change Leader: {name}", { name: actorLabel(c.actorId) });
    case "getData": {
      const what = c.what === "gold" ? currencyLabel(c.currencyId || 1)
        : c.what === "item" ? nameIn(itemsOf(c.kind), c.id)
        : c.what === "hero" ? actorLabel(c.actorId) + ", " + statName(c.stat)
        : (DATA.find((d) => d.v === c.what) || { l: String(c.what) }).l.replace(/ \(.*\)$/, "") + (c.eventId ? " (" + moveTargetName(c.eventId) + ")" : "");
      return tr("Get Game Data → Variable {varName}: {what}", { varName: varName(c.varId), what });
    }
    case "openMenu": return tr("Open Menu");
    case "openLoad": return tr("Open Load Screen");
    case "autosave": return tr("Autosave");
    case "fadeAudio": return tr("Fade-Out Music: {what} ({n}s)", { what: c.what === "bgs" ? tr("Background sounds") : c.what === "all" ? tr("Both") : tr("The music"), n: Math.round((c.ms == null ? 2000 : Number(c.ms) || 0) / 100) / 10 });
    case "battleMusic": return tr("Change Battle Music: {theme}", { theme: c.theme ? String(c.theme).replace(/^asset:[^/]*\//, "") : tr("(the game's battle music)") });
    default: return null;
  }
}
