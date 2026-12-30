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
  block: "Block", slope: "Slope", stairs: "Stairs", roof: "Roof", column: "Pillar", fence: "Fence", ladder: "Ladder", prop: "Prop", light: "Lamp",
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
    btn("Duplicate", "copy", () => runAct("build-duplicate")), btn("Delete", "trash", () => runAct("build-delete"), "danger"),
    list.every((q) => q.kind === "light") ? null : btn("Turn", "turn", () => runAct("build-turn")), btn(locked ? "Unlock" : "Lock", locked ? "unlock" : "lock", () => editPieces("Lock pieces", () => { for (const q of selected()) if (locked) delete q.locked; else q.locked = true; })),
    one ? null : btn("Group", "group", () => runAct("build-group")), list.some((q) => q.group) ? btn("Ungroup", "ungroup", () => runAct("build-ungroup")) : null,
    btn("Properties…", "settings", openProperties, "wide"),
    btn("Save to My Pieces…", "star", () => runAct("build-save"), "wide")));
  if (locked) { root.appendChild(note("Locked: it cannot be moved or changed by accident.")); return; }
  if (one) {
    root.appendChild(line("Name", h("input", { type: "text", value: p.name || "", placeholder: t(KIND_NAME[p.kind]), spellcheck: "false", onchange(e: any) { all("Rename piece", (q) => { if (e.target.value.trim()) q.name = e.target.value.trim(); else delete q.name; }); } })));
    if (p.kind !== "light") {
      const size = (k: "w" | "d" | "h", v: number) => all("Resize piece", (q) => { q[k] = v; trimPaint(q); });
      const flat = p.kind === "prop" || p.kind === "fence" || p.kind === "ladder";
      const alongX = p.kind === "fence" && (p.dir === 1 || p.dir === 2);
      root.appendChild(h("div", { class: "set-three" },
        alongX ? null : num("Width", p.w, 1, 100, 1, (v) => size("w", v)),
        flat && !alongX ? null : num("Depth", p.d, 1, 100, 1, (v) => size("d", v)), num("Height", p.h, 0.5, 30, 0.5, (v) => size("h", v))));
    }
  }
  const b = boundsOf(list);
  root.appendChild(h("div", { class: "set-three" },
    num("Across", b.x, -99, 999, 1, (v) => editPieces("Move pieces", (_b, m) => nudge(m, selected(), v - b.x, 0, 0))),
    num("Down", b.y, -99, 999, 1, (v) => editPieces("Move pieces", (_b, m) => nudge(m, selected(), 0, v - b.y, 0))),
    num("Lifted", b.z, 0, 30, 0.5, (v) => editPieces("Lift pieces", (_b, m) => nudge(m, selected(), 0, 0, v - b.z)))));
  if (one && p.kind !== "light") {
    root.appendChild(head("Pictures"));
    root.appendChild(h("div", { class: "swatches" }, ...(solid
      ? [swatch(p, "t", "top", p.kind === "roof" ? "Roof" : "Top"), swatch(p, "s", "front", "Front"), swatch(p, "e", "side", "Sides")]
      : [swatch(p, "s", "front", "Picture")])));
    if (p.kind === "prop") root.appendChild(tick("One big picture", !!p.stretch, (v) => all("Change picture", (q) => { if (v) q.stretch = true; else delete q.stretch; })));
    if (p.kind === "prop") root.appendChild(pick("How it is shown", p.billboard || "", [["", followGame(propBillboard(S.proj.system))], ...BILLBOARDS.map((b): [string, string] => [b, WAY_NAME[b]])],
      (v) => all("Change how it is shown", (q) => { if (v) q.billboard = v as "turn"; else delete q.billboard; })));
    if (p.paint) root.appendChild(btn("Clear painted squares", "", () => all("Clear paint", (q) => { delete q.paint; })));
  }
  if (list.some((q) => q.kind === "light" || q.light)) {
    const L = (list.find((q) => q.light) || p).light || { color: "#ffcc88", radius: 180 };
    const set = (fn: (l: { color: string; radius: number }) => void) => { for (const q of selected()) if (q.kind === "light" || q.light) fn(q.light || (q.light = { color: "#ffcc88", radius: 180 })); touch(); studioChanged(); };
    root.appendChild(head("Lamplight"));
    root.appendChild(line("Color", live({ type: "color", value: L.color }, "Color", false, (v) => set((l) => { l.color = v; }))));
    root.appendChild(slide("Reach", L.radius / TILE, 1, 15, 0.5, false, (v) => set((l) => { l.radius = Math.round(v * TILE); }), (v) => v + ""));
  }
  root.appendChild(head("Day and night"));
  root.appendChild(pick("Shown", p.when || "", [["", "Always"], ["day", "Only by day"], ["night", "Only at night"]], (v) => all("Day and night", (q) => { if (v) q.when = v as "day"; else delete q.when; })));
  if (p.kind !== "light") root.appendChild(tick("Glows in the dark", !!p.glow, (v) => all("Glow", (q) => { if (v) q.glow = true; else delete q.glow; })));
  if (p.when) root.appendChild(note("Night is from 18:00 to 6:00. Walking stays the same day and night."));
  if (p.kind !== "light" && !isRampKind(p.kind) && p.kind !== "ladder") {
    root.appendChild(head("Walking"));
    root.appendChild(pick("Heroes", p.walk || "", [["", "Automatic"], ["over", "Walk on top"], ["block", "Are blocked"], ["through", "Walk through"]], (v) => all("Walking", (q) => { if (v) q.walk = v as "over"; else delete q.walk; })));
  }
}

// ============================ lamps and light ============================
function forLamp(m: any) {
  const L = m.lights[ST.lamp];
  const set = (fn: (l: any) => void) => { const l = curMap().lights[ST.lamp]; if (l) { fn(l); touch(); } };
  root.appendChild(head("Lamp"));
  root.appendChild(line("Color", live({ type: "color", value: L.color || "#ffcc88" }, "Color", true, (v) => set((l) => { l.color = v; }))));
  root.appendChild(slide("Reach", (L.radius || 180) / TILE, 1, 15, 0.5, true, (v) => set((l) => { l.radius = Math.round(v * TILE); }), (v) => v + ""));
  root.appendChild(h("div", { class: "set-btns" }, btn("Delete", "trash", () => runAct("build-delete"), "danger")));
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
  root.appendChild(head("Moods"));
  root.appendChild(note("One click sets light, fog, weather and color. Fine-tune below."));
  const now = currentMood(m);
  root.appendChild(h("div", { class: "moods" }, ...MOODS.map((mood) => h("button", {
    class: "mood" + (now === mood.id && hd.enabled ? " sel" : ""), "data-mood": mood.id,
    style: `--sky:${mood.swatch[0]};--land:${mood.swatch[1]}`,
    onclick() { editLook("Mood: " + mood.name, (_hd, map) => { map.hd2d = withMood(map.hd2d, mood); }); ST.hour = null; },
  }, h("i"), h("span", null, t(mood.name))))));
  root.appendChild(head("Time of day"));
  const mapTime = hd.timeOfDay != null && hd.timeOfDay !== "" ? Number(hd.timeOfDay) : null;
  const clock = (v: number) => Math.floor(v) + ":" + String(Math.round((v % 1) * 60)).padStart(2, "0");
  const out = h("span", { class: "range-val" }, clock(ST.hour ?? mapTime ?? 12));
  root.appendChild(line("Look at", h("span", { class: "rangewrap" },
    h("input", { type: "range", min: "0", max: "24", step: "0.5", value: String(ST.hour ?? mapTime ?? 12), "aria-label": t("Look at"),
      oninput(e: any) { ST.hour = Number(e.target.value); out.textContent = clock(ST.hour!); }, onchange() { studioChanged(); } }), out)));
  root.appendChild(note("Only for looking: see your night pieces and lamps without changing the game."));
  root.appendChild(pick("In the game", mapTime == null ? "" : String(mapTime),
    [["", "Keep the clock running"], ...([6, 8, 9, 10, 11, 12, 14, 15, 17.5, 18, 19, 20, 22, 23, 0] as number[]).concat(mapTime == null ? [] : [mapTime]).filter((v, i, a) => a.indexOf(v) === i).sort((a, b) => a - b).map((v): [string, string] => [String(v), clock(v)])],
    (v) => { ST.hour = null; editLook("Time of day", (x) => { x.timeOfDay = v === "" ? null : Number(v); }); }));
  if (mapTime == null && !(Number(S.proj.system.dayLength) > 0)) root.appendChild(note("The clock stands still for now. Choose how long a day lasts in Database, System, Map systems."));
  root.appendChild(tick("Sunlight follows the clock", !!hd.dayNight, (v) => editLook("Sunlight", (x) => { x.dayNight = v; })));
  root.appendChild(head("Light"));
  root.appendChild(slide("Brightness", hd.ambient == null ? 0.45 : Number(hd.ambient), 0.05, 1.5, 0.05, true, (v) => tweak((x) => { x.ambient = v; })));
  root.appendChild(slide("Sun shadows", strength(hd.shadows, 0.5), 0, 1, 0.05, true, (v) => tweak((x) => { x.shadows = v; })));
  const sun = hd.sun || {};
  root.appendChild(slide("Sun direction", Number(sun.azimuth ?? 35), 0, 355, 5, true, (v) => tweak((x) => { x.sun = { ...(x.sun || {}), azimuth: v }; }), (v) => v + "°"));
  root.appendChild(slide("Sun height", Number(sun.elevation ?? 55), 15, 85, 5, true, (v) => tweak((x) => { x.sun = { ...(x.sun || {}), elevation: v }; }), (v) => v + "°"));
  root.appendChild(slide("Glow", strength(hd.bloom, 0.45), 0, 1, 0.05, true, (v) => tweak((x) => { x.bloom = v; })));
  root.appendChild(head("Air"));
  root.appendChild(pick("Weather", hd.weather || "", [["", "None"], ["rain", "Rain"], ["snow", "Snow"], ["motes", "Floating motes"]], (v) => editLook("Weather", (x) => { x.weather = v; })));
  const fog = hd.fog && typeof hd.fog === "object" ? hd.fog : hd.fog ? {} : null;
  root.appendChild(tick("Fog", !!fog, (v) => editLook("Fog", (x) => { x.fog = v ? { color: "#a9bcae", near: 640, far: 1900 } : false; })));
  if (fog) {
    root.appendChild(line("Fog color", live({ type: "color", value: fog.color || "#101018" }, "Fog color", true, (v) => tweak((x) => { x.fog = { ...(x.fog as object), color: v }; }))));
    // Thick fog starts near and closes fast; both ends move together.
    const thick = Math.max(0, Math.min(1, 1 - ((Number(fog.far) || 1900) - 900) / 1700));
    root.appendChild(slide("Fog thickness", thick, 0, 1, 0.05, true, (v) => tweak((x) => { x.fog = { ...(x.fog as object), near: Math.round(760 - v * 320), far: Math.round(2600 - v * 1700) }; })));
  }
  root.appendChild(pick("Color filter", hd.lut || "", [["", "None"], ["warm", "Warm"], ["cool", "Cool"], ["night", "Night"], ["sepia", "Sepia"], ["noir", "Noir"]], (v) => editLook("Color filter", (x) => { x.lut = v; })));
  root.appendChild(slide("Dark corners", strength(hd.vignette, 0.5), 0, 1, 0.05, true, (v) => tweak((x) => { x.vignette = v; })));
  root.appendChild(head("Camera in the game"));
  root.appendChild(slide("Tilt", Number(hd.tilt) || 50, 25, 89, 1, true, (v) => tweak((x) => { x.tilt = v; }), (v) => v + "°"));
  root.appendChild(pick("Past the edge of the map", hd.edge || "", [["", "Show the sky"], ["black", "Plain black"], ["fill", "Never show it"]], (v) => editLook("Past the edge of the map", (x) => { if (v) x.edge = v as "fill"; else delete x.edge; })));
  if (hd.edge === "fill") root.appendChild(note("The camera looks from far away and stops at the edges, like RPG Maker. Rooms smaller than the screen sit in the middle, on black. Press Play to see it."));
  root.appendChild(slide("Blur far away", strength(hd.dof, 0.6), 0, 1, 0.05, true, (v) => tweak((x) => { x.dof = v; })));
  const more = h("details", { class: "set-more", ...(moreLight ? { open: "" } : {}), ontoggle(e: any) { moreLight = e.target.open; } }, h("summary", null, t("More effects")));
  const on = (label: string, key: string) => more.appendChild(tick(label, !!hd[key], (v) => editLook(label, (x) => { (x as any)[key] = v; })));
  on("Moving water", "water"); on("Rocky cliff sides", "cliffs"); on("Lamps cast shadows", "pointShadows"); on("Soft shadows under characters", "dropShadows");
  on("Surface shine and relief", "materials"); on("Shaded corners", "ssao"); on("Film colors", "aces"); on("Smooth edges", "fxaa");
  root.appendChild(more);
  root.appendChild(btn("Turn 3D off for this map", "", () => { pushUndo("Turn off 3D", true); if (m.hd2d) m.hd2d.enabled = false; touch(); studioChanged(); }));
}

// ============================ events ============================
const QUICK: [string, (c: any) => void][] = [
  ["Transfer", quickTransfer], ["Door", quickDoor], ["Locked Door", quickLockedDoor], ["Gate", quickGate], ["Switch", quickSwitch], ["Sign", quickSign], ["Chest", quickChest],
  ["Villager", quickVillager], ["Shopkeeper", quickShopkeeper], ["Innkeeper", quickInnkeeper], ["Gift NPC", quickGift], ["Quest Giver", quickQuestGiver],
  ["Monster", quickMonster], ["Boss", quickBoss], ["Map Enemy", quickMapEnemy], ["Save Point", quickSavePoint], ["Healing Crystal", quickHealingCrystal],
];
function forEvents() {
  const ev = S.selectedEvent;
  if (ev) {
    root.appendChild(head("Event", "#" + ev.id));
    root.appendChild(line("Name", h("input", { type: "text", value: ev.name || "", spellcheck: "false", onchange(e: any) {
      pushUndo("Rename event");
      const live = curMap().events.find((x: any) => x.id === ev.id);
      if (live) { live.name = e.target.value; touch(); studioChanged(); }
    } })));
    root.appendChild(h("div", { class: "set-btns" }, btn("Edit Event…", "events", () => openEventEditor(S.selectedEvent), "wide primary"),
      btn("Copy", "copy", () => runAct("copy")), btn("Delete", "trash", () => runAct("event-delete"), "danger")));
    const enemy = foeOfEvent(S.proj, ev);
    if (enemy) root.appendChild(note(foeSentence(enemy.enemy.name, enemy.foe) + " " + strengthWords(enemy.enemy, enemy.foe)));
    root.appendChild(note("Drag it on the map to move it. Double-click to open it."));
  }
  root.appendChild(head("Ready-made events"));
  root.appendChild(note("Choose one, then click the map. Double-click the map for an empty event."));
  root.appendChild(h("div", { class: "quick" }, ...QUICK.map(([name, run]) => h("button", {
    class: ST.quick && ST.quick.name === name ? "sel" : "", onclick() {
      if (S.mode !== "event") setMode("event");
      ST.quick = ST.quick && ST.quick.name === name ? null : { name, run };
      studioChanged();
    },
  }, t(name)))));
  root.appendChild(head("Start"));
  root.appendChild(h("div", { class: "set-btns" }, btn("Set Start Position…", "start", () => runAct("mode-start"), "wide" + (S.mode === "start" ? " sel" : ""))));
}

// ============================ ground and rules ============================
function forGround(m: any) {
  if (S.mode === "height") {
    root.appendChild(head("Ground height"));
    root.appendChild(h("div", { class: "nums" }, ...[0, 0.5, 1, 1.5, 2, 3, 4, 5, 6, 9].map((v) => h("button", { class: S.heightVal === v ? "sel" : "", onclick() { S.heightVal = v; studioChanged(); } }, String(v)))));
    root.appendChild(note("Pick a height, then paint. Half steps can be walked up; bigger steps are cliffs."));
    if (!m.build) {
      if (heightsOf(m).some((v: number) => v)) root.appendChild(btn("Make cliffs stop heroes", "walk", () => { pushUndo("Cliffs", true); ensurePieces(m); touch(); studioChanged(); }, "wide"));
    } else root.appendChild(tick("Cliffs stop heroes", m.build.cliffs !== false, (v) => editPieces("Cliffs", (b) => { if (v) delete b.cliffs; else b.cliffs = false; })));
    root.appendChild(btn("Hills from a Picture…", "picture", openHeightPicture, "wide"));
    return;
  }
  const d = Assets.tiles[S.selectedTile];
  const c = h("canvas", { width: String(TILE), height: String(TILE) }) as HTMLCanvasElement;
  if (S.selectedTile) drawLayerCell(c.getContext("2d")!, [S.selectedTile], 1, 1, 0, 0, 0, 0, TILE, Assets.drawTile);
  root.appendChild(head("Painting with"));
  root.appendChild(h("div", { class: "set-tile" }, c, h("span", null, d ? d.name : S.selectedTile ? t("Autotile") : t("Nothing (clears the layer)"))));
  const s = advState.placingStamp;
  if (s) {
    root.appendChild(head("Stamp", s.name));
    root.appendChild(tick("Scatter at random", advState.stampRandom, (v) => { advState.stampRandom = v; studioChanged(); }));
    if (advState.stampRandom) root.appendChild(slide("Chance", stampProbability(s), 0.05, 1, 0.05, false, (v) => setStampProbability(s, v)));
    root.appendChild(btn("Put the stamp away", "", () => { advState.placingStamp = null; studioChanged(); }));
  }
  if (S.selection) root.appendChild(h("div", { class: "set-btns" }, btn("Copy", "copy", () => runAct("copy")), btn("Save Selection as Stamp…", "star", () => runAct("adv-capture-stamp"), "wide")));
  if (S.layer !== "auto") {
    const box = h("div", { class: "adv-layer-props" });
    renderLayerProps(box);
    if (box.children.length) root.append(head("Layer"), box);
  }
  root.appendChild(head("Helpers"));
  root.appendChild(h("div", { class: "set-btns" }, btn("Automap Rules…", "", () => runAct("adv-automap"), "wide"), btn("Terrain & Autotile Studio…", "", () => runAct("terrain-studio"), "wide")));
  root.appendChild(note("Hold Shift and drag to select tiles. Right-click picks up the tile under the mouse."));
}
function forRules(m: any) {
  if (S.mode === "pass") {
    root.appendChild(head("Walking"));
    root.appendChild(h("ul", { class: "legend" },
      h("li", null, h("i", { class: "ok" }), t("Green: heroes can walk here")), h("li", null, h("i", { class: "no" }), t("Red: blocked")),
      h("li", null, h("i", { class: "jump" }), t("Blue: a ledge heroes hop over"))));
    root.appendChild(note("Click a tile to change it: automatic, blocked, open, ledge. Blocks, stairs and roofs work out by themselves."));
    if (m.build) root.appendChild(tick("Cliffs stop heroes", m.build.cliffs !== false, (v) => editPieces("Cliffs", (b) => { if (v) delete b.cliffs; else b.cliffs = false; })));
  } else if (S.mode === "region") {
    root.appendChild(head("Regions"));
    root.appendChild(num("Number to paint", S.regionVal, 0, 63, 1, (v) => { S.regionVal = v; studioChanged(); }));
    root.appendChild(note("Number parts of the map, then use the numbers for monsters and event conditions. 0 clears."));
  } else {
    const box = h("div", { class: "adv-objects" });
    renderObjectsPanel(box);
    root.appendChild(box);
  }
}
function forMap(m: any) {
  root.appendChild(head("This map"));
  root.appendChild(h("div", { class: "set-map" }, h("b", null, m.name), h("span", { class: "dim" }, m.width + " × " + m.height)));
  root.appendChild(h("div", { class: "set-btns" }, btn("Map Properties…", "", openMapProps, "wide")));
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
      root.appendChild(btn("Add a lamp", "lamp", pickLamp, "wide primary"));
      forLight(m);
    } else forBuild();
    if (task === "light" && (list.length || ST.lamp >= 0)) root.appendChild(btn("Back to moods and light", "", () => { ST.sel.clear(); ST.lamp = -1; studioChanged(); }, "wide"));
  } else if (task === "events") forEvents();
  else if (task === "rules") forRules(m);
  else forGround(m);
  if (task !== "light") forMap(m);
  root.scrollTop = keep;
}
function forBuild() {
  if (ST.tool === "paint") {
    root.appendChild(head("Paint pieces"));
    root.appendChild(note("Choose a tile in the Library, then click a side of a piece. Shift+click takes the paint off. Doors and windows go on top of the wall."));
    return;
  }
  root.appendChild(head(ST.armed ? "Placing" : "Build", ST.armed ? ST.armed.name : ""));
  root.appendChild(h("ul", { class: "tips" }, ...(ST.armed
    ? ["Click to place it, or drag to make it bigger.", "R turns it. Esc puts it away.", "Click on top of a piece to stack."]
    : ["Pick a block, roof or prop in the Library, then click the map.", "Click a piece to select it. Drag it to move it.", "Pull the round handles to change its size.", "Double-click picks one piece out of a group."]).map((x) => h("li", null, t(x)))));
  if (!ST.armed) root.appendChild(btn("Hills from a Picture…", "picture", openHeightPicture, "wide"));
}
export function mountSettings(): HTMLElement {
  if (root) return root;
  root = h("div", { id: "panel-settings", class: "dock-panel-content", "data-scroll": "" });
  onStudio(draw);
  return root;
}
/** Draw again even though the panel was just put on screen. */
export function refreshSettings() { draw(); }

