/* RPGAtlas — src/editor/studio/settings.ts
   The Settings panel of Atlas Studio: whatever is selected, or the tool in hand,
   or — with nothing selected — what this task is about (moods and light in the
   Light tab, ready-made events in the Events tab, and so on).

   Every control looks its subject up when used, never when built, because undo
   replaces the objects underneath. Copyright (C) 2026 RPGAtlas contributors —
   GPL-3.0-or-later (see LICENSE). */
/* eslint-disable @typescript-eslint/no-explicit-any */

import { Assets, TILE, curMap, editorState as S, t } from "../editor-state";
import { h } from "../dom";
import { touch } from "../persistence";
import { runAct, setMode } from "../workspace";
import { pushUndo } from "../map-editor/history";
import { openMapProps } from "../map-editor/map-list";
import { heightsOf } from "../map-editor/painting";
import { foeOfEvent } from "../foe-picture";
import { strengthWords } from "../foe-form";
import { foeSentence } from "../../shared/map-foe";
import { openEventEditor } from "../event-editor/event-editor";
import {
  quickBoss, quickChest, quickDoor, quickGift, quickHealingCrystal, quickInnkeeper, quickLockedDoor, quickMapEnemy, quickMonster, quickQuestGiver,
  quickSavePoint, quickShopkeeper, quickSign, quickTransfer, quickVillager,
} from "../event-editor/quick-events";
import { quickGate, quickSwitch } from "../event-editor/quick-switch";
import { renderObjectsPanel } from "../advanced/adv-objects";
import { renderLayerProps } from "../advanced/adv-layers";
import { advState } from "../advanced/adv-state";
import { setStampProbability, stampProbability } from "../advanced/adv-stamps";
import { drawLayerCell } from "../../shared/autotile-draw";
import { isRampKind, isSolidKind } from "../../shared/blocks";
import { boundsOf, nudge, trimPaint } from "../../shared/build-edit";
import { faceTile, type Face } from "../../shared/build-mesh";
import { MOODS, currentMood, withMood } from "../../shared/moods";
import type { Hd2dConfig, MapPiece, PieceKind } from "../../shared/schema";
import { BILLBOARDS, propBillboard } from "../../shared/billboard";
import { followGame, WAY_NAME } from "../billboard-choice";
import { chooseTile } from "./choose-tile";
import { openHeightPicture } from "./height-image";
import { editPieces, ensurePieces, pickLamp, selected } from "./pieces";
import { openProperties } from "./piece-props";
import { STUDIO_ICONS } from "./studio-icons";
import { onStudio, ST, studioChanged, taskOf } from "./studio-state";

let root: HTMLElement;

// ============================ small form parts ============================
const head = (text: string, dim = "") => h("div", { class: "set-head" }, h("span", null, t(text)), dim ? h("span", { class: "dim" }, dim) : null);
const line = (label: string, control: any) => h("label", { class: "set-row" }, h("span", null, t(label)), control);
const note = (text: string) => h("p", { class: "set-note dim" }, t(text));
const btn = (label: string, icon: string, run: () => void, cls = "") => {
  const b = h("button", { class: "set-btn " + cls, onclick: run });
  if (icon) b.innerHTML = STUDIO_ICONS[icon] || "";
  b.appendChild(h("span", null, t(label)));
  return b;
};
function num(label: string, value: number, min: number, max: number, step: number, set: (v: number) => void) {
  return line(label, h("input", { type: "number", value, min, max, step, onchange(e: any) {
    const v = Number(e.target.value);
    if (!Number.isFinite(v)) return;
    set(Math.max(min, Math.min(max, Math.round(v / step) * step)));
  } }));
}
function pick(label: string, value: string, options: [string, string][], set: (v: string) => void) {
  const s = h("select", { onchange(e: any) { set(e.target.value); } }, ...options.map(([v, l]) => h("option", { value: v }, t(l))));
  s.value = value;
  return line(label, s);
}
function tick(label: string, on: boolean, set: (v: boolean) => void) {
  return h("label", { class: "set-row tick" }, h("input", { type: "checkbox", ...(on ? { checked: "" } : {}), onchange(e: any) { set(e.target.checked); } }), h("span", null, t(label)));
}
/** A slider or colour: one undo step per drag, however many values it passes. */
function live(attrs: any, label: string, look: boolean, set: (v: string) => void) {
  let open = false;
  return h("input", { ...attrs, "aria-label": t(label),
    oninput(e: any) { if (!open) { pushUndo(label, look); open = true; } set(e.target.value); },
    onchange() { open = false; studioChanged(); } });
}
function slide(label: string, value: number, min: number, max: number, step: number, look: boolean, set: (v: number) => void, show = (v: number) => String(Math.round(v * 100)) + "%") {
  const out = h("span", { class: "range-val" }, show(value));
  return line(label, h("span", { class: "rangewrap" }, live({ type: "range", min, max, step, value }, label, look, (v) => { out.textContent = show(Number(v)); set(Number(v)); }), out));
}

// ============================ pieces ============================
const KIND_NAME: Record<PieceKind, string> = {
  block: t("Block"), slope: t("Slope"), stairs: t("Stairs"), roof: t("Roof"), column: t("Pillar"), fence: t("Fence"), ladder: t("Ladder"), prop: t("Prop"), light: t("Lamp"),
};
function swatch(p: MapPiece, face: Face, key: "top" | "front" | "side", label: string) {
  const c = h("canvas", { width: String(TILE), height: String(TILE) }) as HTMLCanvasElement;
  const id = faceTile(p, face);
  if (id) drawLayerCell(c.getContext("2d")!, [id], 1, 1, 0, 0, 0, 0, TILE, Assets.drawTile);
  return h("button", { class: "swatch", title: t("Change the picture"), onclick() {
    chooseTile(id, (tile) => editPieces("Change picture", () => { for (const q of selected()) if (q.kind === p.kind || isSolidKind(q.kind)) q[key] = tile; }));
  } }, c, h("span", null, t(label)));
}
function forPieces(list: MapPiece[]) {
  const p = list[0], one = list.length === 1, solid = isSolidKind(p.kind);
  const all = (label: string, fn: (q: MapPiece) => void) => editPieces(label, () => { for (const q of selected()) if (!q.locked) fn(q); });
  const locked = list.every((q) => q.locked);
  root.appendChild(head(one ? KIND_NAME[p.kind] : t("{count} pieces", { count: list.length }), one && p.group ? t("in a group") : ""));
  root.appendChild(h("div", { class: "set-btns" },
    btn(t("Duplicate"), "copy", () => runAct("build-duplicate")), btn(t("Delete"), "trash", () => runAct("build-delete"), "danger"),
    list.every((q) => q.kind === "light") ? null : btn(t("Turn"), "turn", () => runAct("build-turn")), btn(locked ? t("Unlock") : t("Lock"), locked ? "unlock" : "lock", () => editPieces("Lock pieces", () => { for (const q of selected()) if (locked) delete q.locked; else q.locked = true; })),
    one ? null : btn(t("Group"), "group", () => runAct("build-group")), list.some((q) => q.group) ? btn(t("Ungroup"), "ungroup", () => runAct("build-ungroup")) : null,
    btn(t("Properties…"), "settings", openProperties, "wide"),
    btn(t("Save to My Pieces…"), "star", () => runAct("build-save"), "wide")));
  if (locked) { root.appendChild(note(t("Locked: it cannot be moved or changed by accident."))); return; }
  if (one) {
    root.appendChild(line(t("Name"), h("input", { type: "text", value: p.name || "", placeholder: t(KIND_NAME[p.kind]), spellcheck: "false", onchange(e: any) { all(t("Rename piece"), (q) => { if (e.target.value.trim()) q.name = e.target.value.trim(); else delete q.name; }); } })));
    if (p.kind !== "light") {
      const size = (k: "w" | "d" | "h", v: number) => all(t("Resize piece"), (q) => { q[k] = v; trimPaint(q); });
      const flat = p.kind === "prop" || p.kind === "fence" || p.kind === "ladder";
      const alongX = p.kind === "fence" && (p.dir === 1 || p.dir === 2);
      root.appendChild(h("div", { class: "set-three" },
        alongX ? null : num(t("Width"), p.w, 1, 100, 1, (v) => size("w", v)),
        flat && !alongX ? null : num(t("Depth"), p.d, 1, 100, 1, (v) => size("d", v)), num(t("Height"), p.h, 0.5, 30, 0.5, (v) => size("h", v))));
    }
  }
  const b = boundsOf(list);
  root.appendChild(h("div", { class: "set-three" },
    num(t("Across"), b.x, -99, 999, 1, (v) => editPieces("Move pieces", (_b, m) => nudge(m, selected(), v - b.x, 0, 0))),
    num(t("Down"), b.y, -99, 999, 1, (v) => editPieces("Move pieces", (_b, m) => nudge(m, selected(), 0, v - b.y, 0))),
    num(t("Lifted"), b.z, 0, 30, 0.5, (v) => editPieces("Lift pieces", (_b, m) => nudge(m, selected(), 0, 0, v - b.z)))));
  if (one && p.kind !== "light") {
    root.appendChild(head(t("Pictures")));
    root.appendChild(h("div", { class: "swatches" }, ...(solid
      ? [swatch(p, "t", "top", p.kind === "roof" ? t("Roof") : t("Top")), swatch(p, "s", "front", t("Front")), swatch(p, "e", "side", t("Sides"))]
      : [swatch(p, "s", "front", t("Picture"))])));
    if (p.kind === "prop") root.appendChild(tick("One big picture", !!p.stretch, (v) => all(t("Change picture"), (q) => { if (v) q.stretch = true; else delete q.stretch; })));
    if (p.kind === "prop") root.appendChild(pick(t("How it is shown"), p.billboard || "", [["", followGame(propBillboard(S.proj.system))], ...BILLBOARDS.map((b): [string, string] => [b, WAY_NAME[b]])],
      (v) => all(t("Change how it is shown"), (q) => { if (v) q.billboard = v as "turn"; else delete q.billboard; })));
    if (p.paint) root.appendChild(btn(t("Clear painted squares"), "", () => all(t("Clear paint"), (q) => { delete q.paint; })));
  }
  if (list.some((q) => q.kind === "light" || q.light)) {
    const L = (list.find((q) => q.light) || p).light || { color: "#ffcc88", radius: 180 };
    const set = (fn: (l: { color: string; radius: number }) => void) => { for (const q of selected()) if (q.kind === "light" || q.light) fn(q.light || (q.light = { color: "#ffcc88", radius: 180 })); touch(); studioChanged(); };
    root.appendChild(head(t("Lamplight")));
    root.appendChild(line(t("Color"), live({ type: "color", value: L.color }, t("Color"), false, (v) => set((l) => { l.color = v; }))));
    root.appendChild(slide(t("Reach"), L.radius / TILE, 1, 15, 0.5, false, (v) => set((l) => { l.radius = Math.round(v * TILE); }), (v) => v + ""));
  }
  root.appendChild(head(t("Day and night")));
  root.appendChild(pick(t("Shown"), p.when || "", [["", t("Always")], ["day", t("Only by day")], ["night", t("Only at night")]], (v) => all(t("Day and night"), (q) => { if (v) q.when = v as "day"; else delete q.when; })));
  if (p.kind !== "light") root.appendChild(tick("Glows in the dark", !!p.glow, (v) => all(t("Glow"), (q) => { if (v) q.glow = true; else delete q.glow; })));
  if (p.when) root.appendChild(note(t("Night is from 18:00 to 6:00. Walking stays the same day and night.")));
  if (p.kind !== "light" && !isRampKind(p.kind) && p.kind !== "ladder") {
    root.appendChild(head(t("Walking")));
    root.appendChild(pick(t("Heroes"), p.walk || "", [["", t("Automatic")], ["over", t("Walk on top")], ["block", t("Are blocked")], ["through", t("Walk through")]], (v) => all(t("Walking"), (q) => { if (v) q.walk = v as "over"; else delete q.walk; })));
  }
}

// ============================ lamps and light ============================
function forLamp(m: any) {
  const L = m.lights[ST.lamp];
  const set = (fn: (l: any) => void) => { const l = curMap().lights[ST.lamp]; if (l) { fn(l); touch(); } };
  root.appendChild(head(t("Lamp")));
  root.appendChild(line(t("Color"), live({ type: "color", value: L.color || "#ffcc88" }, t("Color"), true, (v) => set((l) => { l.color = v; }))));
  root.appendChild(slide(t("Reach"), (L.radius || 180) / TILE, 1, 15, 0.5, true, (v) => set((l) => { l.radius = Math.round(v * TILE); }), (v) => v + ""));
  root.appendChild(h("div", { class: "set-btns" }, btn(t("Delete"), "trash", () => runAct("build-delete"), "danger")));
}
function editLook(label: string, fn: (hd: Hd2dConfig, m: any) => void) {
  pushUndo(label, true);
  tweak(fn);
  studioChanged();
}
function tweak(fn: (hd: Hd2dConfig, m: any) => void) {
  const m = curMap();
  if (!m.hd2d) m.hd2d = { enabled: true, tilt: 50, ambient: 1, lights: true };
  m.hd2d.enabled = true;
  fn(m.hd2d, m);
  touch();
}
const strength = (v: any, full: number) => (v === true ? full : Number(v) || 0);
let moreLight = false;
function forLight(m: any) {
  const hd: any = m.hd2d || {};
  root.appendChild(head(t("Moods")));
  root.appendChild(note(t("One click sets light, fog, weather and color. Fine-tune below.")));
  const now = currentMood(m);
  root.appendChild(h("div", { class: "moods" }, ...MOODS.map((mood) => h("button", {
    class: "mood" + (now === mood.id && hd.enabled ? " sel" : ""), "data-mood": mood.id,
    style: `--sky:${mood.swatch[0]};--land:${mood.swatch[1]}`,
    onclick() { editLook(t("Mood: {name}", { name: mood.name }), (_hd, map) => { map.hd2d = withMood(map.hd2d, mood); }); ST.hour = null; },
  }, h("i"), h("span", null, t(mood.name))))));
  root.appendChild(head(t("Time of day")));
  const mapTime = hd.timeOfDay != null && hd.timeOfDay !== "" ? Number(hd.timeOfDay) : null;
  const clock = (v: number) => Math.floor(v) + ":" + String(Math.round((v % 1) * 60)).padStart(2, "0");
  const out = h("span", { class: "range-val" }, clock(ST.hour ?? mapTime ?? 12));
  root.appendChild(line(t("Look at"), h("span", { class: "rangewrap" },
    h("input", { type: "range", min: "0", max: "24", step: "0.5", value: String(ST.hour ?? mapTime ?? 12), "aria-label": t("Look at"),
      oninput(e: any) { ST.hour = Number(e.target.value); out.textContent = clock(ST.hour!); }, onchange() { studioChanged(); } }), out)));
  root.appendChild(note(t("Only for looking: see your night pieces and lamps without changing the game.")));
  root.appendChild(pick(t("In the game"), mapTime == null ? "" : String(mapTime),
    [["", t("Keep the clock running")], ...([6, 8, 9, 10, 11, 12, 14, 15, 17.5, 18, 19, 20, 22, 23, 0] as number[]).concat(mapTime == null ? [] : [mapTime]).filter((v, i, a) => a.indexOf(v) === i).sort((a, b) => a - b).map((v): [string, string] => [String(v), clock(v)])],
    (v) => { ST.hour = null; editLook("Time of day", (x) => { x.timeOfDay = v === "" ? null : Number(v); }); }));
  if (mapTime == null && !(Number(S.proj.system.dayLength) > 0)) root.appendChild(note(t("The clock stands still for now. Choose how long a day lasts in Database, System, Map systems.")));
  root.appendChild(tick("Sunlight follows the clock", !!hd.dayNight, (v) => editLook("Sunlight", (x) => { x.dayNight = v; })));
  root.appendChild(head(t("Light")));
  root.appendChild(slide(t("Brightness"), hd.ambient == null ? 0.45 : Number(hd.ambient), 0.05, 1.5, 0.05, true, (v) => tweak((x) => { x.ambient = v; })));
  root.appendChild(slide(t("Sun shadows"), strength(hd.shadows, 0.5), 0, 1, 0.05, true, (v) => tweak((x) => { x.shadows = v; })));
  const sun = hd.sun || {};
  root.appendChild(slide(t("Sun direction"), Number(sun.azimuth ?? 35), 0, 355, 5, true, (v) => tweak((x) => { x.sun = { ...(x.sun || {}), azimuth: v }; }), (v) => v + "°"));
  root.appendChild(slide(t("Sun height"), Number(sun.elevation ?? 55), 15, 85, 5, true, (v) => tweak((x) => { x.sun = { ...(x.sun || {}), elevation: v }; }), (v) => v + "°"));
  root.appendChild(slide(t("Glow"), strength(hd.bloom, 0.45), 0, 1, 0.05, true, (v) => tweak((x) => { x.bloom = v; })));
  root.appendChild(head(t("Air")));
  root.appendChild(pick(t("Weather"), hd.weather || "", [["", t("None")], ["rain", t("Rain")], ["snow", t("Snow")], ["motes", t("Floating motes")]], (v) => editLook("Weather", (x) => { x.weather = v; })));
  const fog = hd.fog && typeof hd.fog === "object" ? hd.fog : hd.fog ? {} : null;
  root.appendChild(tick("Fog", !!fog, (v) => editLook("Fog", (x) => { x.fog = v ? { color: "#a9bcae", near: 640, far: 1900 } : false; })));
  if (fog) {
    root.appendChild(line(t("Fog color"), live({ type: "color", value: fog.color || "#101018" }, t("Fog color"), true, (v) => tweak((x) => { x.fog = { ...(x.fog as object), color: v }; }))));
    // Thick fog starts near and closes fast; both ends move together.
    const thick = Math.max(0, Math.min(1, 1 - ((Number(fog.far) || 1900) - 900) / 1700));
    root.appendChild(slide(t("Fog thickness"), thick, 0, 1, 0.05, true, (v) => tweak((x) => { x.fog = { ...(x.fog as object), near: Math.round(760 - v * 320), far: Math.round(2600 - v * 1700) }; })));
  }
  root.appendChild(pick(t("Color filter"), hd.lut || "", [["", t("None")], ["warm", t("Warm")], ["cool", t("Cool")], ["night", t("Night")], ["sepia", t("Sepia")], ["noir", t("Noir")]], (v) => editLook("Color filter", (x) => { x.lut = v; })));
  root.appendChild(slide(t("Dark corners"), strength(hd.vignette, 0.5), 0, 1, 0.05, true, (v) => tweak((x) => { x.vignette = v; })));
  root.appendChild(head(t("Camera in the game")));
  root.appendChild(slide(t("Tilt"), Number(hd.tilt) || 50, 25, 89, 1, true, (v) => tweak((x) => { x.tilt = v; }), (v) => v + "°"));
  root.appendChild(pick(t("Past the edge of the map"), hd.edge || "", [["", t("Show the sky")], ["black", t("Plain black")], ["fill", t("Never show it")]], (v) => editLook("Past the edge of the map", (x) => { if (v) x.edge = v as "fill"; else delete x.edge; })));
  if (hd.edge === "fill") root.appendChild(note(t("The camera looks from far away and stops at the edges, like RPG Maker. Rooms smaller than the screen sit in the middle, on black. Press Play to see it.")));
  root.appendChild(slide(t("Blur far away"), strength(hd.dof, 0.6), 0, 1, 0.05, true, (v) => tweak((x) => { x.dof = v; })));
  const more = h("details", { class: "set-more", ...(moreLight ? { open: "" } : {}), ontoggle(e: any) { moreLight = e.target.open; } }, h("summary", null, t("More effects")));
  const on = (label: string, key: string) => more.appendChild(tick(label, !!hd[key], (v) => editLook(label, (x) => { (x as any)[key] = v; })));
  on(t("Moving water"), "water"); on(t("Rocky cliff sides"), "cliffs"); on(t("Lamps cast shadows"), "pointShadows"); on(t("Soft shadows under characters"), "dropShadows");
  on(t("Surface shine and relief"), "materials"); on(t("Shaded corners"), "ssao"); on(t("Film colors"), "aces"); on(t("Smooth edges"), "fxaa");
  root.appendChild(more);
  root.appendChild(btn(t("Turn 3D off for this map"), "", () => { pushUndo("Turn off 3D", true); if (m.hd2d) m.hd2d.enabled = false; touch(); studioChanged(); }));
}

// ============================ events ============================
const QUICK: [string, (c: any) => void][] = [
  [t("Transfer"), quickTransfer], [t("Door"), quickDoor], [t("Locked Door"), quickLockedDoor], [t("Gate"), quickGate], [t("Switch"), quickSwitch], [t("Sign"), quickSign], [t("Chest"), quickChest],
  [t("Villager"), quickVillager], [t("Shopkeeper"), quickShopkeeper], [t("Innkeeper"), quickInnkeeper], [t("Gift NPC"), quickGift], [t("Quest Giver"), quickQuestGiver],
  [t("Monster"), quickMonster], [t("Boss"), quickBoss], [t("Map Enemy"), quickMapEnemy], [t("Save Point"), quickSavePoint], [t("Healing Crystal"), quickHealingCrystal],
];
function forEvents() {
  const ev = S.selectedEvent;
  if (ev) {
    root.appendChild(head(t("Event"), "#" + ev.id));
    root.appendChild(line(t("Name"), h("input", { type: "text", value: ev.name || "", spellcheck: "false", onchange(e: any) {
      pushUndo("Rename event");
      const live = curMap().events.find((x: any) => x.id === ev.id);
      if (live) { live.name = e.target.value; touch(); studioChanged(); }
    } })));
    root.appendChild(h("div", { class: "set-btns" }, btn(t("Edit Event…"), "events", () => openEventEditor(S.selectedEvent), "wide primary"),
      btn(t("Copy"), "copy", () => runAct("copy")), btn(t("Delete"), "trash", () => runAct("event-delete"), "danger")));
    const enemy = foeOfEvent(S.proj, ev);
    if (enemy) root.appendChild(note(foeSentence(enemy.enemy.name, enemy.foe) + " " + strengthWords(enemy.enemy, enemy.foe)));
    root.appendChild(note(t("Drag it on the map to move it. Double-click to open it.")));
  }
  root.appendChild(head(t("Ready-made events")));
  root.appendChild(note(t("Choose one, then click the map. Double-click the map for an empty event.")));
  root.appendChild(h("div", { class: "quick" }, ...QUICK.map(([name, run]) => h("button", {
    class: ST.quick && ST.quick.name === name ? "sel" : "", onclick() {
      if (S.mode !== "event") setMode("event");
      ST.quick = ST.quick && ST.quick.name === name ? null : { name, run };
      studioChanged();
    },
  }, t(name)))));
  root.appendChild(head(t("Start")));
  root.appendChild(h("div", { class: "set-btns" }, btn(t("Set Start Position…"), "start", () => runAct("mode-start"), "wide" + (S.mode === "start" ? " sel" : ""))));
}

// ============================ ground and rules ============================
function forGround(m: any) {
  if (S.mode === "height") {
    root.appendChild(head(t("Ground height")));
    root.appendChild(h("div", { class: "nums" }, ...[0, 0.5, 1, 1.5, 2, 3, 4, 5, 6, 9].map((v) => h("button", { class: S.heightVal === v ? "sel" : "", onclick() { S.heightVal = v; studioChanged(); } }, String(v)))));
    root.appendChild(note(t("Pick a height, then paint. Half steps can be walked up; bigger steps are cliffs.")));
    if (!m.build) {
      if (heightsOf(m).some((v: number) => v)) root.appendChild(btn(t("Make cliffs stop heroes"), "walk", () => { pushUndo("Cliffs", true); ensurePieces(m); touch(); studioChanged(); }, "wide"));
    } else root.appendChild(tick("Cliffs stop heroes", m.build.cliffs !== false, (v) => editPieces("Cliffs", (b) => { if (v) delete b.cliffs; else b.cliffs = false; })));
    root.appendChild(btn(t("Hills from a Picture…"), "picture", openHeightPicture, "wide"));
    return;
  }
  const d = Assets.tiles[S.selectedTile];
  const c = h("canvas", { width: String(TILE), height: String(TILE) }) as HTMLCanvasElement;
  if (S.selectedTile) drawLayerCell(c.getContext("2d")!, [S.selectedTile], 1, 1, 0, 0, 0, 0, TILE, Assets.drawTile);
  root.appendChild(head(t("Painting with")));
  root.appendChild(h("div", { class: "set-tile" }, c, h("span", null, d ? d.name : S.selectedTile ? t("Autotile") : t("Nothing (clears the layer)"))));
  const s = advState.placingStamp;
  if (s) {
    root.appendChild(head(t("Stamp"), s.name));
    root.appendChild(tick("Scatter at random", advState.stampRandom, (v) => { advState.stampRandom = v; studioChanged(); }));
    if (advState.stampRandom) root.appendChild(slide(t("Chance"), stampProbability(s), 0.05, 1, 0.05, false, (v) => setStampProbability(s, v)));
    root.appendChild(btn(t("Put the stamp away"), "", () => { advState.placingStamp = null; studioChanged(); }));
  }
  if (S.selection) root.appendChild(h("div", { class: "set-btns" }, btn(t("Copy"), "copy", () => runAct("copy")), btn(t("Save Selection as Stamp…"), "star", () => runAct("adv-capture-stamp"), "wide")));
  if (S.layer !== "auto") {
    const box = h("div", { class: "adv-layer-props" });
    renderLayerProps(box);
    if (box.children.length) root.append(head(t("Layer")), box);
  }
  root.appendChild(head(t("Helpers")));
  root.appendChild(h("div", { class: "set-btns" }, btn(t("Automap Rules…"), "", () => runAct("adv-automap"), "wide"), btn(t("Terrain & Autotile Studio…"), "", () => runAct("terrain-studio"), "wide")));
  root.appendChild(note(t("Hold Shift and drag to select tiles. Right-click picks up the tile under the mouse.")));
}
function forRules(m: any) {
  if (S.mode === "pass") {
    root.appendChild(head(t("Walking")));
    root.appendChild(h("ul", { class: "legend" },
      h("li", null, h("i", { class: "ok" }), t("Green: heroes can walk here")), h("li", null, h("i", { class: "no" }), t("Red: blocked")),
      h("li", null, h("i", { class: "jump" }), t("Blue: a ledge heroes hop over"))));
    root.appendChild(note(t("Click a tile to change it: automatic, blocked, open, ledge. Blocks, stairs and roofs work out by themselves.")));
    if (m.build) root.appendChild(tick("Cliffs stop heroes", m.build.cliffs !== false, (v) => editPieces("Cliffs", (b) => { if (v) delete b.cliffs; else b.cliffs = false; })));
  } else if (S.mode === "region") {
    root.appendChild(head(t("Regions")));
    root.appendChild(num(t("Number to paint"), S.regionVal, 0, 63, 1, (v) => { S.regionVal = v; studioChanged(); }));
    root.appendChild(note(t("Number parts of the map, then use the numbers for monsters and event conditions. 0 clears.")));
  } else {
    const box = h("div", { class: "adv-objects" });
    renderObjectsPanel(box);
    root.appendChild(box);
  }
}
function forMap(m: any) {
  root.appendChild(head(t("This map")));
  root.appendChild(h("div", { class: "set-map" }, h("b", null, m.name), h("span", { class: "dim" }, m.width + " × " + m.height)));
  root.appendChild(h("div", { class: "set-btns" }, btn(t("Map Properties…"), "", openMapProps, "wide")));
}

// ============================ the panel ============================
let builtMode = "";
function draw() {
  if (!root || !root.offsetParent) return;
  const m = curMap();
  if (!m) return;
  // Never pull a field out from under someone who is typing in it or dragging it.
  const at = document.activeElement as HTMLInputElement | null;
  if (at && root.contains(at) && builtMode === S.mode && (at.tagName === "TEXTAREA" || (at.tagName === "INPUT" && at.type !== "checkbox"))) return;
  if (at && root.contains(at)) at.blur();
  const keep = builtMode === S.mode ? root.scrollTop : 0;
  builtMode = S.mode;
  root.innerHTML = "";
  const task = taskOf(S.mode), list = selected();
  if (task === "build" || task === "light") {
    if (ST.lamp >= 0 && m.lights && m.lights[ST.lamp]) forLamp(m);
    else if (list.length) forPieces(list);
    else if (task === "light") {
      root.appendChild(btn(t("Add a lamp"), "lamp", pickLamp, "wide primary"));
      forLight(m);
    } else forBuild();
    if (task === "light" && (list.length || ST.lamp >= 0)) root.appendChild(btn(t("Back to moods and light"), "", () => { ST.sel.clear(); ST.lamp = -1; studioChanged(); }, "wide"));
  } else if (task === "events") forEvents();
  else if (task === "rules") forRules(m);
  else forGround(m);
  if (task !== "light") forMap(m);
  root.scrollTop = keep;
}
function forBuild() {
  if (ST.tool === "paint") {
    root.appendChild(head(t("Paint pieces")));
    root.appendChild(note(t("Choose a tile in the Library, then click a side of a piece. Shift+click takes the paint off. Doors and windows go on top of the wall.")));
    return;
  }
  root.appendChild(head(ST.armed ? t("Placing") : t("Build"), ST.armed ? ST.armed.name : ""));
  root.appendChild(h("ul", { class: "tips" }, ...(ST.armed
    ? [t("Click to place it, or drag to make it bigger."), t("R turns it. Esc puts it away."), t("Click on top of a piece to stack.")]
    : [t("Pick a block, roof or prop in the Library, then click the map."), t("Click a piece to select it. Drag it to move it."), t("Pull the round handles to change its size."), t("Double-click picks one piece out of a group.")]).map((x) => h("li", null, t(x)))));
  if (!ST.armed) root.appendChild(btn(t("Hills from a Picture…"), "picture", openHeightPicture, "wide"));
}
export function mountSettings(): HTMLElement {
  if (root) return root;
  root = h("div", { id: "panel-settings", class: "dock-panel-content", "data-scroll": "" });
  onStudio(draw);
  return root;
}
/** Draw again even though the panel was just put on screen. */
export function refreshSettings() { draw(); }

