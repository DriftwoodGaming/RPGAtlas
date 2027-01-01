/* RPGAtlas — src/editor/tools/playtest-inspector.ts
   The Playtest Inspector dock panel: watch the running game's switches and
   variables change, and change them yourself, without typing Console commands.
   Asks the playtest for a snapshot a few times a second, only while the panel
   is on screen. Mounted lazily by the dock.
   Copyright (C) 2026 RPGAtlas contributors — GPL-3.0-or-later (see LICENSE). */
/* eslint-disable @typescript-eslint/no-explicit-any */

import { t } from "../i18n";
import { editorState as S } from "../editor-state";
import { h } from "../dom";
import { runAct } from "../workspace";
import { sendToPlaytest } from "../playtest-link";

export const INSPECTOR_PANEL = "inspector";
const POLL_MS = 400;

interface Row { el: HTMLElement; input: HTMLInputElement; shown: any; }

export function mountPlaytestInspector(): HTMLElement {
  const status = h("div", { class: "insp-status" });
  const filter = h("input", { type: "search", class: "insp-filter", placeholder: t("Find by name or number…"), spellcheck: "false",
    "aria-label": t("Find a switch or variable"), oninput: () => layout() }) as HTMLInputElement;
  const all = h("input", { type: "checkbox", onchange: () => layout() }) as HTMLInputElement;
  const lists = { switch: h("div", { class: "insp-list" }), var: h("div", { class: "insp-list" }) };
  const body = h("div", { class: "insp-body" },
    h("div", { class: "insp-tools" }, filter, h("label", { class: "insp-all" }, all, t(" Show unnamed"))),
    h("div", { class: "subhead" }, t("Switches")), lists.switch,
    h("div", { class: "subhead" }, t("Variables")), lists.var);
  const root = h("div", { class: "insp-root dock-panel-content", "data-scroll": "" }, status, body);
  // Editor shortcuts (Q/W/E, digits…) must not fire while typing here.
  for (const type of ["keydown", "keyup"]) root.addEventListener(type, (e: Event) => {
    if ((e.target as HTMLElement).tagName === "INPUT") e.stopPropagation();
  });

  const rows = { switch: new Map<number, Row>(), var: new Map<number, Row>() };
  let last: any = null; // the latest snapshot; null = nothing running

  const nameOf = (kind: "switch" | "var", id: number) =>
    String((kind === "switch" ? S.proj.system.switches : S.proj.system.variables)[id - 1] || "");
  const valueOf = (kind: "switch" | "var", id: number) =>
    kind === "switch" ? !!(last && last.switches[id]) : (last && last.vars[id]) || 0;

  function makeRow(kind: "switch" | "var", id: number): Row {
    const input = h("input", kind === "switch" ? { type: "checkbox" } : { type: "number" }) as HTMLInputElement;
    const name = nameOf(kind, id);
    input.setAttribute("aria-label", (kind === "switch" ? t("Switch {id} {name}", { id, name }) : t("Variable {id} {name}", { id, name })));
    input.addEventListener("change", () => {
      const val = kind === "switch" ? input.checked : Number(input.value) || 0;
      sendToPlaytest({ op: kind, id, val }).then(poll, poll);
      if (kind === "var") input.blur();
    });
    const el = h("label", { class: "insp-row" },
      h("span", { class: "insp-id" }, String(id).padStart(3, "0")),
      h("span", { class: "insp-name" + (name ? "" : " dim") }, name || "—"), input);
    return { el, input, shown: undefined };
  }

  /** Which rows are listed: named or in use, matching the search. */
  function layout() {
    const q = filter.value.trim().toLowerCase();
    for (const kind of ["switch", "var"] as const) {
      const held = last ? Object.keys(kind === "switch" ? last.switches : last.vars).map(Number) : [];
      const count = Math.max((kind === "switch" ? S.proj.system.switches : S.proj.system.variables).length, 0, ...held);
      const want: HTMLElement[] = [];
      for (let id = 1; id <= count; id++) {
        const name = nameOf(kind, id);
        if (!all.checked && !name && !valueOf(kind, id)) continue;
        if (q && !name.toLowerCase().includes(q) && Number(q) !== id) continue;
        let row = rows[kind].get(id);
        if (!row) rows[kind].set(id, row = makeRow(kind, id));
        want.push(row.el);
      }
      const now = [...lists[kind].children];
      if (now.length !== want.length || now.some((el, i) => el !== want[i])) {
        lists[kind].replaceChildren(...(want.length ? want
          : [h("div", { class: "dim insp-none" }, q ? t("No match.") : (kind === "switch" ? t("None have a name yet. Name them in Database ▸ Switches.") : t("None have a name yet. Name them in Database ▸ Variables.")))]));
      }
    }
    show();
  }

  function show() {
    for (const kind of ["switch", "var"] as const)
      for (const [id, row] of rows[kind]) {
        const v = valueOf(kind, id);
        row.input.disabled = !last || !last.playing;
        if (v === row.shown || row.input === document.activeElement && kind === "var") continue;
        if (row.shown !== undefined) { // flash what just changed
          row.el.classList.remove("changed");
          void row.el.offsetWidth;
          row.el.classList.add("changed");
        }
        row.shown = v;
        if (kind === "switch") row.input.checked = v; else row.input.value = String(v);
      }
  }

  function setStatus(text: string, running: boolean) {
    if (status.dataset.text === text) return;
    status.dataset.text = text;
    status.replaceChildren(h("span", { class: running ? "insp-on" : "dim" }, text),
      ...(running ? [] : [h("button", { class: "mini", onclick: () => runAct("play") }, t("▶ Playtest"))]));
    body.classList.toggle("insp-idle", !running);
  }

  let names = "";
  let asking = false;
  async function poll() {
    if (asking) return;
    asking = true;
    try {
      last = (await sendToPlaytest({ op: "inspect" })).data || null;
    } catch {
      last = null;
    }
    asking = false;
    if (!last) setStatus(t("No game is running."), false);
    else if (!last.playing) setStatus(t("On the title screen. Start a game to see its values."), true);
    else setStatus(last.map + " (" + last.x + "," + last.y + ") · " + last.gold + " " + S.proj.system.currency, true);
    // Names edited in the Database show up here too.
    const current = JSON.stringify([S.proj.system.switches, S.proj.system.variables]);
    if (current !== names) { names = current; rows.switch.clear(); rows.var.clear(); }
    layout();
  }
  setInterval(() => { if (root.offsetParent !== null) void poll(); }, POLL_MS);
  setStatus(t("No game is running."), false);
  layout();
  return root;
}
