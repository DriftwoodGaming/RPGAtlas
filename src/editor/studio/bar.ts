/* RPGAtlas — src/editor/studio/bar.ts
   Atlas Studio's top bar: five task tabs, then undo and Save, and on
   the right the big managers and Play. Large and labelled; the finer tools float
   on the map (tools.ts).
   Copyright (C) 2026 RPGAtlas contributors — GPL-3.0-or-later (see LICENSE). */

import { editorState as S, t } from "../editor-state";
import { h } from "../dom";
import { ICONS } from "../icons";
import { ACT, runAct, setMode } from "../workspace";
import { STUDIO_ICONS } from "./studio-icons";
import { onStudio, taskOf, type StudioTask } from "./studio-state";

const TASKS: [StudioTask, string, string][] = [
  ["ground", t("Ground"), t("Paint the ground, water, paths and hills")],
  ["build", t("Build"), t("Place blocks, slopes, roofs, fences and props")],
  ["events", t("Events"), t("Place people, doors, chests and signs")],
  ["light", t("Light"), t("Moods, time of day, fog and lamps")],
  ["rules", t("Rules"), t("Where heroes can walk, regions and zones")],
];
/** The mode each task was last in, so coming back continues where you were. */
const last: Record<StudioTask, string> = { ground: "map", build: "build", events: "event", light: "light", rules: "pass" };

export function openTask(task: StudioTask) { setMode(last[task]); }
/** Tab key: the next task tab. */
export function cycleTask(dir: number) {
  const i = TASKS.findIndex(([id]) => id === taskOf(S.mode));
  openTask(TASKS[(i + dir + TASKS.length) % TASKS.length][0]);
}

let tabs: HTMLButtonElement[] = [];
export function buildStudioBar(bar: HTMLElement) {
  tabs = TASKS.map(([id, label, tip]) => {
    const b = h("button", { class: "task-tab", "data-task": id, title: t(tip), onclick: () => openTask(id) }) as HTMLButtonElement;
    b.innerHTML = STUDIO_ICONS[id];
    b.appendChild(h("span", null, t(label)));
    return b;
  });
  const act = (id: string, label = "", cls = "") => {
    const a = ACT[id];
    const b = h("button", { class: "bar-btn " + cls, title: t(a.tip || a.label) + (a.key ? "  (" + a.key + ")" : ""), "data-act": id, onclick: () => runAct(id) }) as HTMLButtonElement;
    b.innerHTML = STUDIO_ICONS[a.icon || ""] || ICONS[a.icon || ""] || "";
    if (label) b.appendChild(h("span", null, t(label)));
    else b.setAttribute("aria-label", t(a.label));
    a.btn = b;
    return b;
  };
  bar.append(
    h("div", { class: "task-tabs", role: "group", "aria-label": t("Tasks") }, ...tabs),
    h("div", { class: "bar-group" }, act("undo"), act("redo"), act("save", t("Save"), "save")),
    h("span", { class: "spacer" }),
    h("div", { class: "bar-group" },
      act("import-assets", t("Import"), "wide-only"), act("resources", t("Resources"), "wide-only"), act("plugins", t("Plugins"), "wide-only"),
      act("db", t("Database")), act("live-playtest", t("Live"), "live"), act("play", t("Play"), "play-big")),
  );
  mark();
  fit(bar);
  if (!watch) (watch = new ResizeObserver(() => fit(bar))).observe(bar);
}
let watch: ResizeObserver | null = null;
/** Saves space only when the bar needs it, whatever the language and text size:
 *  first the tabs move closer and Save loses its word, then Import, Resources and Plugins,
 *  then everything but the tabs and Play, and last the tabs you are not on. */
const STEPS = ["snug", "tight", "tighter", "tiny"];
function fit(bar: HTMLElement) {
  bar.classList.remove(...STEPS);
  for (const step of STEPS) if (bar.scrollWidth > bar.clientWidth) bar.classList.add(step);
}
function mark() {
  const task = taskOf(S.mode);
  if (S.mode !== "start") last[task] = S.mode;
  for (const b of tabs) {
    const on = b.dataset.task === task;
    b.classList.toggle("sel", on);
    b.setAttribute("aria-pressed", String(on));
  }
}
onStudio(mark);
