/* RPGAtlas — src/editor/event-editor/text-codes.ts
   Text codes without the memorising: a row of buttons over a message box that
   puts the codes in for you, and the list of codes for people who type them.
   Used by Show Text, Show Choices and the Dialogue workspace.
   GPL-3.0-or-later (see LICENSE). */
/* eslint-disable @typescript-eslint/no-explicit-any */

import { RA, t, editorState as S } from "../editor-state";
import { h } from "../dom";
import { openIconPicker } from "../database/shared";
import { touch } from "../persistence";
import { FEATURE_PLUGIN, LIBRARY_PLUGIN, TEXT_PALETTE, featureOff, ownCopy } from "../../shared/builtin-features";
import type { BuiltinFeature } from "../../shared/schema";
import { clearLooks, insertCode, recolor, resize, toggleWrap, type TextEdit } from "./text-code-edit";

/** Are \c, \i and [b] switched on in this game? A copy of the old plugin that somebody
 *  changed counts too: it runs in place of the engine's own. */
export function textCodesOn(): boolean {
  return !featureOff(S.proj, "textCodes") || !!ownCopy(S.proj, FEATURE_PLUGIN.textCodes);
}

/** Switch something back on that was off in this game when it was still a plugin. */
export function turnFeatureOn(feature: BuiltinFeature): void {
  const left = (S.proj.system.builtinsOff || []).filter((f: string) => f !== feature);
  if (left.length) S.proj.system.builtinsOff = left;
  else delete S.proj.system.builtinsOff;
  touch();
}

/** The colors behind \c[n]. A project may have its own list in a changed copy of the old
 *  Atlas_Core plugin; that is read as text, never run. */
export function textPalette(): string[] {
  const own = ownCopy(S.proj, LIBRARY_PLUGIN);
  const list = /palette:\s*\[([^\]]*)\]/.exec((own && own.code) || "");
  const mine = list ? list[1].match(/#[0-9a-f]{3,8}\b/gi) || [] : [];
  return mine.length ? mine : TEXT_PALETTE;
}

// ---- the buttons ----
/** Change the box the way typing would, so Ctrl+Z takes it back. */
function applyEdit(ta: HTMLTextAreaElement, e: TextEdit): void {
  ta.focus();
  if (ta.value.slice(e.from, e.to) !== e.insert) {
    ta.setSelectionRange(e.from, e.to);
    if (!document.execCommand(e.insert ? "insertText" : "delete", false, e.insert)) {
      ta.setRangeText(e.insert, e.from, e.to);
      ta.dispatchEvent(new Event("input", { bubbles: true }));
    }
  }
  ta.setSelectionRange(e.selStart, e.selEnd);
}

const PAUSES: [string, string, string][] = [
  ["\\.", t("Short pause"), t("A quarter of a second")],
  ["\\|", t("Long pause"), t("One second")],
  ["\\!", t("Wait for a button"), t("Typing goes on when the player presses OK")],
  ["\\>", t("All at once"), t("The selected words appear in one go")],
  ["\\^", t("Close by itself"), t("Put it at the end: the window closes without a button")],
];

/** `pacing: false` leaves out the pauses, for text that is not typed out.
 *  `onCodes` runs when colors, icons and the like were turned on from here. */
export function textCodeBar(ta: HTMLTextAreaElement, opts: { pacing?: boolean; onCodes?: () => void } = {}): HTMLElement {
  const bar = h("div", { class: "tc-bar" });
  const tray = h("div", { class: "tc-tray", hidden: "" });
  const root = h("div", { class: "tc" }, bar, tray);
  // Choosing in a tray edits nothing by itself; the text box says when it changed.
  for (const type of ["input", "change"]) tray.addEventListener(type, (e: any) => e.stopPropagation());

  const edit = (make: (text: string, start: number, end: number) => TextEdit) =>
    applyEdit(ta, make(ta.value, ta.selectionStart, ta.selectionEnd));
  const insert = (code: string) => edit((_t, _s, end) => insertCode(end, end, code));

  /** A button that keeps the cursor and the selection in the text box. */
  function button(label: any, title: string, run: () => void, cls = ""): HTMLElement {
    return h("button", {
      type: "button", class: cls, title: t(title), "aria-label": t(title),
      onmousedown(e: any) { e.preventDefault(); },
      onclick(e: any) { e.preventDefault(); run(); },
    }, label);
  }

  let open = "";
  function toggleTray(name: string, fill: () => void) {
    open = open === name ? "" : name;
    tray.innerHTML = "";
    tray.hidden = !open;
    if (open) fill();
    for (const b of bar.querySelectorAll("[data-tray]")) {
      b.classList.toggle("sel", b.dataset.tray === open);
      b.setAttribute("aria-expanded", String(b.dataset.tray === open));
    }
  }
  function trayButton(name: string, label: string, title: string, fill: () => void): HTMLElement {
    const b = button(t(label) + " ▾", title, () => toggleTray(name, fill));
    b.dataset.tray = name;
    return b;
  }

  function colours() {
    const swatches = h("div", { class: "tc-swatches" });
    textPalette().forEach((color, i) => {
      const b = button("", i ? t("Color {n}", { n: i }) : t("Normal color"), () => edit((s, a, z) => recolor(s, a, z, String(i))), "tc-swatch");
      b.style.background = color;
      if (!i) b.textContent = "A";
      swatches.appendChild(b);
    });
    const own = h("input", { type: "color", value: "#ff6a6a", "aria-label": t("Your own color") });
    tray.appendChild(swatches);
    tray.appendChild(h("div", { class: "tc-line" }, h("span", { class: "tc-name" }, t("Your own color")), own,
      button(t("Use"), t("Use your own color"), () => edit((s, a, z) => recolor(s, a, z, own.value)), "mini")));
    tray.appendChild(h("div", { class: "dim" }, t("Select some words first, then pick a color for them.")));
  }

  function values() {
    const line = (label: string, options: [any, string][] | null, code: (v: string) => string) => {
      const pick = options && h("select", { "aria-label": t(label) }, ...options.map(([v, l]) => h("option", { value: v }, l)));
      tray.appendChild(h("div", { class: "tc-line" }, h("span", { class: "tc-name" }, t(label)), pick || h("span", { class: "tc-gap" }),
        button(t("Insert"), t("Insert: {label}", { label }), () => insert(code(pick ? pick.value : "")), "mini")));
    };
    const vars = S.proj.system.variables.map((n: string, i: number): [number, string] => [i + 1, i + 1 + ": " + (n || "—")]);
    line(t("Hero's name"), S.proj.actors.map((a: any) => [a.id, a.name]), (v) => "\\n[" + v + "]");
    line(t("Party member's name"), [1, 2, 3, 4].map((n) => [n, n === 1 ? t("Party leader") : t("Member {n}", { n })]), (v) => "\\p[" + v + "]");
    line(t("Variable's number"), vars, (v) => "\\v[" + v + "]");
    line(t("Gold"), null, () => "\\$");
    for (const [label, kind, list] of [[t("Item"), "item", S.proj.items], [t("Weapon"), "weapon", S.proj.weapons], [t("Armor"), "armor", S.proj.armors], [t("Skill"), "skill", S.proj.skills]] as [string, string, any[]][])
      if (list.length) line(t("{label} with its icon", { label }), list.map((e) => [e.id, e.name]), (v) => "\\" + kind + "[" + v + "]");
    line(t("Amount of gold"), [10, 50, 100, 500, 1000].map((n) => [n, String(n)]), (v) => "\\gold[" + v + "]");
    line(t("Button picture"), RA.INPUT_ACTIONS.map((a: any) => [a.key, a.label]), (v) => "\\input[" + v + "]");
  }

  function pauses() {
    for (const [code, label, what] of PAUSES) {
      tray.appendChild(h("div", { class: "tc-line" },
        button(t(label), what, () => {
          if (code === "\\>") edit((s, a, z) => toggleWrap(s, a, z, "\\>", "\\<"));
          else insert(code);
        }, "mini"), h("span", { class: "dim" }, t(what))));
    }
  }

  function redraw() {
    bar.innerHTML = "";
    const wrap = (code: string) => () => edit((s, a, z) => toggleWrap(s, a, z, "[" + code + "]", "[/" + code + "]"));
    if (textCodesOn()) {
      bar.append(
        button(h("b", null, "B"), t("Bold"), wrap("b")),
        button(h("i", null, "I"), t("Italic"), wrap("i")),
        button(h("u", null, "U"), t("Underline"), wrap("u")),
        button(h("s", null, "S"), t("Strikethrough"), wrap("s")),
        trayButton("color", t("Color"), t("Color the selected words"), colours),
        button(t("Icon…"), t("Put an icon in the text"), () => openIconPicker(-1, (i) => insert("\\i[" + i + "]"))),
      );
    } else {
      tray.hidden = false;
      tray.replaceChildren(h("div", { class: "tc-line" },
        h("span", null, t("Colors, icons, bold and italic are switched off in this game.")),
        button(t("Turn on"), t("Turn on"), () => {
          turnFeatureOn("textCodes");
          tray.hidden = true;
          redraw();
          if (opts.onCodes) opts.onCodes();
        }, "mini")));
    }
    bar.append(
      button("A+", t("Bigger"), () => edit((s, a, z) => resize(s, a, z, true))),
      button("A−", t("Smaller"), () => edit((s, a, z) => resize(s, a, z, false))));
    bar.append(trayButton("value", t("Insert"), t("Names, numbers, gold, treasure with its icon, and button pictures"), values));
    if (opts.pacing !== false) bar.append(trayButton("pause", t("Pauses"), t("Control how the text is typed out"), pauses));
    bar.append(button(t("Clear"), t("Take colors, sizes and pauses out of the selected words, or out of everything"), () => edit(clearLooks), "tc-clear"));
  }
  redraw();
  return root;
}

/** Collapsible reminder of the message control codes, for people who type them.
 *  The \input[...] action list is read from RA.INPUT_ACTIONS, so it stays in
 *  sync (and will auto-include any future custom actions). */
export function textCodesHelp() {
  const acts = (RA.INPUT_ACTIONS || []).map((a: any) => a.key).join(", ");
  const rows = [
    ["\\v[n]", t("variable value")],
    ["\\n[n]", t("actor name")],
    ["\\p[n]", t("party member's name (nth in party)")],
    ["\\g", t("gold amount")],
    ["\\$", t("show the current gold inline")],
    ["\\item[n] · \\weapon[n] · \\armor[n] · \\skill[n]", t("the icon and the name of something from the Database")],
    ["\\gold[n]", t("a coin and an amount of gold")],
    ["\\input[action]", t("button glyph for a control (action: {acts})", { acts })],
    ["\\i[n]", t("inline icon")],
    ["\\c[n] · \\c[#hex]", t("text color")],
    ["\\{ … \\}", t("bigger / smaller text")],
    ["\\. · \\|", t("pause ¼ sec / 1 sec while typing")],
    ["\\!", t("wait for a button press")],
    ["\\> … \\<", t("type the rest instantly / back to normal")],
    ["\\^", t("close without waiting for input")],
    ["[b]…[/b] · [i]…[/i]", t("bold / italic")],
    ["[u]…[/u] · [s]…[/s]", t("underlined / crossed out")],
    [t("[color=#hex]…[/color] · [size=n]…[/size]"), t("color / size")],
    ["\\\\ · \\[", t("a real backslash / bracket, not the start of a code")],
  ];
  return h("details", { class: "code-legend" },
    h("summary", null, t("Text codes")),
    h("ul", { class: "code-legend-list" },
      ...rows.map(([code, desc]) =>
        h("li", null, h("code", null, code), h("span", { class: "cl-desc" }, " — " + desc)))),
    h("div", { class: "cl-note" },
      t("The buttons above the text box put these in for you. Codes can overlap in any order.")));
}
