/* RPGAtlas — src/editor/studio/tools.ts
   The floating tools on the map: a rail of big labelled buttons for the current
   task, and a strip of options for the tool in hand.
   Copyright (C) 2026 RPGAtlas contributors — GPL-3.0-or-later (see LICENSE). */
/* eslint-disable @typescript-eslint/no-explicit-any */

import { LAYER_LABELS, LAYER_ORDER, curMap, editorState as S, t } from "../editor-state";
import { h } from "../dom";
import { ICONS } from "../icons";
import { ACT, runAct, setLayer } from "../workspace";
import { setBrushSize } from "../map-editor/autotile-ui";
import { layerView } from "../../shared/layer-view";
import { STUDIO_ICONS } from "./studio-icons";
import { selected } from "./pieces";
import { onStudio, ST, studioChanged, taskOf, type StudioTask } from "./studio-state";

/** command id, icon, short name for the rail */
type Item = [string, string, string];
const RAIL: Record<StudioTask, Item[]> = {
  ground: [["tool-pen", "pen", t("Pen")], ["tool-erase", "erase", t("Eraser")], ["tool-rect", "rect", t("Rectangle")], ["tool-circle", "circle", t("Circle")], ["tool-fill", "fill", t("Fill")], ["tool-shadow", "shadow", t("Shadow")], ["mode-height", "height", t("Height")]],
  build: [["build-select", "select", t("Select")], ["build-place", "place", t("Place")], ["build-paint", "paint", t("Paint")], ["build-erase", "erase", t("Erase")]],
  events: [["mode-event", "events", t("Events")], ["mode-start", "start", t("Start")]],
  light: [["build-select", "select", t("Select")], ["light-lamp", "lamp", t("Lamp")], ["build-erase", "erase", t("Erase")]],
  rules: [["mode-pass", "walk", t("Walking")], ["mode-region", "region", t("Regions")], ["mode-zone", "zone", t("Zones")]],
};
let rail: HTMLElement, strip: HTMLElement;
const glyph = (name: string) => STUDIO_ICONS[name] || ICONS[name] || "";

function lit(id: string): boolean {
  if ((S.mode === "height" || S.mode === "region") && id.startsWith("tool-")) return false; // the strip shows their tools
  const a = ACT[id];
  return !!(a && a.active && a.active());
}
function small(id: string, icon: string, label: string) {
  const a = ACT[id];
  const b = h("button", { class: "strip-btn" + (lit(id) ? " sel" : ""), title: t(a.label) + (a.key ? "  (" + a.key + ")" : ""), "data-act": id, onclick: () => runAct(id) });
  b.innerHTML = glyph(icon);
  if (label) b.appendChild(h("span", null, t(label)));
  if (a.enabled && !a.enabled()) b.disabled = true;
  return b;
}
const seg = (label: string, title: string, on: boolean, run: () => void) => h("button", { class: "seg" + (on ? " sel" : ""), title: t(title), "aria-pressed": String(on), onclick: run }, label);

const lampOnly = (set: { kind: string }[]) => set.every((p) => p.kind === "light");

function drawStrip() {
  strip.innerHTML = "";
  const m = curMap();
  if (S.mode === "map" && m) {
    const own = layerView(m).filter((e) => !e.role);
    const s = h("select", { title: t("Layer"), "aria-label": t("Layer"), onchange(e: any) { setLayer(e.target.value); e.target.blur(); } },
      ...["auto", ...LAYER_ORDER].map((l) => h("option", { value: l }, t(LAYER_LABELS[l]))), ...own.map((e) => h("option", { value: "adv:" + e.id }, e.name || t("Layer"))));
    s.value = S.layer;
    strip.appendChild(s);
    if (S.tool === "pen" || S.tool === "erase") strip.appendChild(h("div", { class: "stage-seg", role: "group", "aria-label": t("Brush") },
      ...[1, 3, 5].map((n) => seg(n + "×" + n, t("Brush"), S.brushSize === n, () => { setBrushSize(n); studioChanged(); }))));
    if (S.tool !== "erase" && S.tool !== "shadow") strip.append(small("adv-flip-h", "", "↔"), small("adv-flip-v", "", "↕"), small("adv-rotate", "", "⟳"));
  } else if (S.mode === "height" || S.mode === "region") {
    for (const [id, icon] of [["tool-pen", "pen"], ["tool-erase", "erase"], ["tool-rect", "rect"], ["tool-circle", "circle"], ["tool-fill", "fill"]]) {
      const b = small(id, icon, "");
      b.classList.toggle("sel", S.tool === id.slice(5));
      strip.appendChild(b);
    }
    if (S.mode === "height") strip.append(h("div", { class: "stage-seg", role: "group", "aria-label": t("Ground height") },
      ...[0, 0.5, 1, 2, 3, 4].map((v) => seg(String(v), t("Ground height"), S.heightVal === v, () => { S.heightVal = v; studioChanged(); }))), small("build-height-picture", "picture", t("Picture…")));
  } else if (S.mode === "build" && ST.tool === "paint") {
    strip.appendChild(h("div", { class: "stage-seg", role: "group", "aria-label": t("Paint") },
      seg(t("One square"), t("Paint one square at a time"), ST.reach === "square", () => { ST.reach = "square"; studioChanged(); }),
      seg(t("Whole side"), t("Paint the whole side"), ST.reach === "side", () => { ST.reach = "side"; studioChanged(); }),
      seg(t("All over"), t("Paint the whole piece"), ST.reach === "all", () => { ST.reach = "all"; studioChanged(); })));
  } else if (S.mode === "build" || S.mode === "light") {
    if (ST.armed) strip.append(h("span", { class: "strip-label" }, ST.armed.name), lampOnly(ST.armed.pieces) ? "" : small("build-turn", "turn", t("Turn")), small("build-stop", "", t("Put away")));
    else if (selected().length || ST.lamp >= 0) {
      if (selected().length) strip.append(lampOnly(selected()) ? "" : small("build-turn", "turn", t("Turn")), small("build-raise", "raise", t("Raise")), small("build-lower", "lower", t("Lower")), small("build-duplicate", "copy", t("Duplicate")));
      if (ST.sel.size > 1) strip.append(small("build-group", "group", t("Group")));
      strip.append(small("build-delete", "trash", t("Delete")));
    }
  } else if (ST.quick) strip.append(h("span", { class: "strip-label" }, t("Click the map to place:") + " " + t(ST.quick.name)));
  strip.hidden = !strip.children.length;
}
let railFor = "";
function draw() {
  const task = taskOf(S.mode);
  if (railFor !== task + t("Pen")) {
    railFor = task + t("Pen");
    rail.innerHTML = "";
    for (const [id, icon, label] of RAIL[task]) {
      const b = h("button", { class: "rail-btn", "data-act": id, title: t(ACT[id].tip || ACT[id].label) + (ACT[id].key ? "  (" + ACT[id].key + ")" : ""), onclick: () => runAct(id) });
      b.innerHTML = glyph(icon);
      b.appendChild(h("span", null, t(label)));
      rail.appendChild(b);
    }
  }
  for (const b of Array.from(rail.children) as HTMLElement[]) {
    const on = lit(b.dataset.act!);
    b.classList.toggle("sel", on);
    b.setAttribute("aria-pressed", String(on));
  }
  // Leave an open drop-down or slider alone.
  if (!strip.contains(document.activeElement) || document.activeElement!.tagName === "BUTTON") drawStrip();
}
export function buildTools(): HTMLElement {
  rail = h("div", { class: "stage-rail", role: "toolbar", "aria-label": t("Tools") });
  strip = h("div", { class: "stage-strip" });
  onStudio(draw);
  return h("div", { class: "stage-tools" }, rail, strip);
}
