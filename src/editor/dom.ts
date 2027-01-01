/* RPGAtlas — src/editor/dom.ts
   Tiny DOM builder: h(), bound inputs, option-list helpers.
   Verbatim move from the editor monolith (Phase 1 Stage C, Package 1):
   logic unchanged, closure vars already routed through editor-state.ts.
   Copyright (C) 2026 RPGAtlas contributors — GPL-3.0-or-later (see LICENSE). */
/* eslint-disable @typescript-eslint/no-explicit-any */

import { t as tr } from "./i18n";
import { Assets, RA, Sfx, t, editorState as S } from "./editor-state";
import { touch } from "./persistence";
import { libraryMetas } from "../shared/asset-library";

export const $ = (id: any): any => document.getElementById(id);

  // ============================ tiny DOM builder ============================
  export function h(tag: any, attrs?: any, ...kids: any[]): any {
    const e = document.createElement(tag);
    if (attrs) for (const [k, v] of Object.entries(attrs)) {
      if (v == null) continue; // null = leave the attribute off (selected: null)
      if (k === "class") e.className = v;
      else if (k.startsWith("on")) e.addEventListener(k.slice(2), v);
      else if (k === "html") e.innerHTML = v;
      else e.setAttribute(k, v);
    }
    for (const k of kids) {
      if (k == null) continue;
      e.appendChild(typeof k === "string" ? document.createTextNode(k) : k);
    }
    return e;
  }
  export function esc(s: any) { return String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;"); }

  // bound inputs ---------------------------------------------------------
  /** A field was edited. Dialogs that work on a copy until OK (modal's `draft`)
   *  have not changed the project yet, so typing in them must cost nothing:
   *  touch() queues a save and marks every live view out of date. */
  function edited(e: any) { if (!e.target.closest("[data-draft]")) touch(); }
  export function tIn(obj: any, key: any, cls?: any) {
    // No spell check on names: Windows takes about a tenth of a second to start
    // it at the first word typed, and it underlines made-up names.
    return h("input", { type: "text", value: obj[key] == null ? "" : obj[key], class: cls || "", spellcheck: "false",
      oninput(e: any) { obj[key] = e.target.value; edited(e); } });
  }
  export function nIn(obj: any, key: any, min?: any, max?: any, step?: any) {
    return h("input", { type: "number", value: obj[key] == null ? 0 : obj[key],
      min: min == null ? -99999 : min, max: max == null ? 99999 : max, step: step || 1,
      oninput(e: any) { obj[key] = Number(e.target.value) || 0; edited(e); } });
  }
  export function sel(obj: any, key: any, options: any, onchange?: any): any {
    const s = h("select", {
      onchange(e: any) {
        const raw = e.target.value;
        obj[key] = isNaN(Number(raw)) || raw === "" || options.stringValues ? raw : Number(raw);
        edited(e);
        if (onchange) onchange(obj[key]);
      },
    });
    // Options that name a `group` sit under that heading in the list.
    let home = s, heading: any = null;
    for (const o of options) {
      if ((o.group || null) !== heading) {
        heading = o.group || null;
        home = heading ? s.appendChild(h("optgroup", { label: t(heading) })) : s;
      }
      home.appendChild(h("option", { value: o.v }, o.l));
    }
    s.value = String(obj[key] == null ? "" : obj[key]);
    return s;
  }
  export function chk(obj: any, key: any) {
    return h("input", { type: "checkbox", onchange(e: any) { obj[key] = e.target.checked; edited(e); } , ...(obj[key] ? { checked: "" } : {}) });
  }
  export function rangeIn(obj: any, key: any, min: any, max: any, suffix?: any) {
    const out = h("span", { class: "range-val" }, String(obj[key] == null ? min : obj[key]) + (suffix || ""));
    const r = h("input", { type: "range", min, max, value: obj[key] == null ? min : obj[key],
      oninput(e: any) { obj[key] = Number(e.target.value); out.textContent = e.target.value + (suffix || ""); edited(e); } });
    return h("span", { class: "rangewrap" }, r, out);
  }
  export function field(label: any, input: any) {
    return h("label", { class: "fld" }, h("span", null, t(label)), input);
  }
  export function row(...kids: any[]) { return h("div", { class: "frow" }, ...kids); }
  /** A yes/no option: the box on the left, its name beside it, and an optional
   *  quiet line underneath that says what it does. */
  export function tick(label: any, input: any, hint?: any) {
    return h("label", { class: "fld tick" }, input, h("span", { class: "tick-text" },
      h("span", { class: "tick-name" }, t(label)), hint ? h("span", { class: "tick-hint" }, t(hint)) : null));
  }
  /** Options side by side, as many to a line as fit. */
  export function ticks(...kids: any[]) { return h("div", { class: "tick-grid" }, ...kids); }
  /** Short one-word options in a strip, with each box under its word. */
  export function tickStrip(...kids: any[]) { return h("div", { class: "tick-strip" }, ...kids); }
  /** A titled group of settings. */
  export function group(title: any, ...kids: any[]) {
    return h("section", { class: "fgroup" }, h("div", { class: "subhead" }, t(title)), ...kids);
  }
  export const hint = (text: any) => h("div", { class: "dim" }, t(text));

  // option helpers -------------------------------------------------------
  export function dbOpts(arr: any, noneLabel?: any) {
    const o = arr.map((e: any) => ({ v: e.id, l: e.id + ": " + e.name }));
    if (noneLabel != null) o.unshift({ v: 0, l: tr(noneLabel) });
    return o;
  }
  export function switchOpts() {
    return [{ v: 0, l: tr("(none)") }].concat(S.proj.system.switches.map((n: any, i: any) => ({ v: i + 1, l: (i + 1) + ": " + (n || "—") })));
  }
  /** Every hour of the day, with the part of the day it belongs to. */
  export function hourOpts() {
    const part = (n: number) => (n >= 5 && n < 10 ? tr("morning") : n >= 10 && n < 17 ? tr("day") : n >= 17 && n < 21 ? tr("evening") : tr("night"));
    return Array.from({ length: 24 }, (_, n) => ({ v: n, l: n + ":00 (" + part(n) + ")" }));
  }
  export function varOpts() {
    return [{ v: 0, l: tr("(none)") }].concat(S.proj.system.variables.map((n: any, i: any) => ({ v: i + 1, l: (i + 1) + ": " + (n || "—") })));
  }
  export function cmpOpts() {
    return [{ v: ">=", l: "≥" }, { v: "==", l: "=" }, { v: "<=", l: "≤" }, {v: "<", l: "<"}, {v: ">", l: ">"}, {v: "!=", l: "≠"}];
  }
  /** Which heading a walking picture belongs under. */
  export function charsetGroup(c: any): string {
    if (c.external) return tr("My art");
    if (c.custom) return tr("Made with the Character Generator");
    return c.creature ? tr("Animals and monsters") : c.kind === "object" ? tr("Things") : tr("People");
  }
  export function charsetOpts(humansOnly?: any) {
    const o: any = [{ v: "", l: tr("(none)") }];
    Assets.charsets.forEach((c: any) => {
      if (humansOnly && c.kind !== "human") return;
      o.push({ v: c.key, l: c.name, group: charsetGroup(c) });
    });
    o.stringValues = true;
    return o;
  }
  export const DIR_OPTS = [{ v: 0, l: tr("Down") }, { v: 1, l: tr("Left") }, { v: 2, l: tr("Right") }, { v: 3, l: tr("Up") }];
  // The built-in sounds and songs, by their plain names and under headings, then the
  // project's own audio: bgm-kind assets in music selects, se/me-kind in SE selects,
  // bgs-kind (and bgm) in ambience-layer rows.
  const builtinOpts = (list: any[], group?: string) =>
    (list || []).map((s: any) => ({ v: s.key, l: s.label, group: group || s.group }));
  const audioAssetOpts = (kinds: string[]) =>
    libraryMetas()
      .filter((m: any) => m.type === "audio" && kinds.includes(m.kind || "se"))
      .map((m: any) => ({ v: m.key, l: "♪ " + Assets.assetLabel(m.key), group: tr("Your own audio") }));
  export const MUSIC_OPTS = () =>
    [{ v: "none", l: tr("(none)") }]
      .concat(builtinOpts(Sfx.RECORDINGS, tr("Soundtrack")))
      .concat(builtinOpts(Sfx.THEME_LIST, tr("Built-in music")))
      .concat(audioAssetOpts(["bgm"]));
  export const SE_OPTS = () => {
    const o: any = builtinOpts(Sfx.SOUNDS).concat(builtinOpts(Sfx.JINGLES, tr("Jingles")), audioAssetOpts(["se", "me"]));
    o.stringValues = true;
    return o;
  };
  export const BGS_OPTS = () => {
    const o: any = builtinOpts(Sfx.AMBIENCE, tr("Built-in")).concat(audioAssetOpts(["bgs", "bgm"]));
    o.stringValues = true;
    return o;
  };
  // Jingle/ME pickers (Project Compass M4·B): the built-in jingles, then me-kind
  // assets, then the rest of the imported audio.
  export const ME_OPTS = () => {
    const o: any = builtinOpts(Sfx.JINGLES, tr("Built-in")).concat(audioAssetOpts(["me"]), audioAssetOpts(["se", "bgm", "bgs"]));
    o.stringValues = true;
    return o;
  };

  // Type-list options (sourced from Database ▸ Types) ---------------------
  export function elementSelOpts() {
    const o = RA.typeList(S.proj, "elements").map((e: any) => ({ v: e.key, l: e.name }));
    o.stringValues = true;
    return o;
  }
  export function skillTypeSelOpts() {
    const st = RA.typeList(S.proj, "skillTypes");
    const base = [{ v: "phys", l: tr("Physical") }, { v: "magic", l: tr("Magical") }, { v: "heal", l: tr("Heal") }];
    return base.map((b) => { const f = st.find((s: any) => s.key === b.v); return { v: b.v, l: f ? f.name : b.l }; });
  }
  export function typeSelOpts(kind: any, noneLabel?: any) {
    const o = RA.typeList(S.proj, kind).map((t: any) => ({ v: t.id, l: t.name }));
    if (noneLabel != null) o.unshift({ v: 0, l: tr(noneLabel) });
    return o;
  }
  /** The words shown for the codes a project stores. */
  const CHOICE_WORDS: Record<string, string> = {
    inactive: "Not started", active: "Active", completed: "Completed", failed: "Failed", abandoned: "Given up", incomplete: "Not completed",
    main: "Main quest", side: "Side quest", guild: "Guild", hidden: "Hidden",
    manual: "Only by an event", switch: "Switch", var: "Variable", battleLose: "A battle is lost", enemyDefeatCount: "Enemies defeated",
    event: "Event", kill: "Defeat enemies", fetch: "Collect items",
    burst: "Burst", ring: "Ring", rain: "Rain", spiral: "Spiral",
    boat: "Boat", ship: "Ship", airship: "Airship", down: "Down", up: "Up", left: "Left", right: "Right",
    region: "Region id", eventId: "Event id", tileId: "Tile id", terrain: "Terrain tag",
  };
  export const choiceWord = (code: string) => tr(CHOICE_WORDS[code] || code);
  export function stringSelOpts(values: any) {
    const o = values.map((v: any) => ({ v, l: choiceWord(v) }));
    o.stringValues = true;
    return o;
  }

