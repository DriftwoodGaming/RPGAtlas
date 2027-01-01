/* RPGAtlas — src/engine/scenes/menu-frame.ts
   The parts the full-screen menus (Skills, Equip, Status, Items) are built
   from: the window with its tabs along the top and its keys along the bottom,
   lists that several can share a screen, faces, gauges and stat rows. Every
   key shown is also a button, so mouse and touch reach everything the keyboard
   and gamepad do. GPL-3.0-or-later (see LICENSE). */

/* eslint-disable @typescript-eslint/no-explicit-any */

import { say as phrase } from "../../shared/words.js";
import { Assets, RA } from "../../shared/deps.js";
import { clamp, el, esc, sysSe } from "../util.js";
import { pushUI, removeUI } from "../ui-stack.js";
import { inputPromptGlyph } from "../input.js";
import { ctx } from "../state/engine-context.js";
import { actorClass, expForLevel, param, topLevel } from "../state/game-state.js";
import type { Vital } from "../../shared/ui-colors.js";
import type { GearKind } from "../../shared/equip-slots.js";
import { rarityColor } from "../../shared/rarity.js";
import { pieceUnleashes, unleashesOf } from "../../shared/unleash.js";
import { allStats, type Stats } from "./party-info.js";
import { statName, stateText, traitText } from "./trait-text.js";

// ---------------------------------------------------------------- pictures

/** A short bar for a line of text. `color` is any CSS color. */
export function bar(cur: any, max: any, color: any): string {
  const pct = max > 0 ? clamp((cur / max) * 100, 0, 100) : 0;
  return (
    '<span class="bar"><span class="bar-fill" style="width:' +
    pct +
    "%;background-color:" +
    color +
    '"></span></span>'
  );
}
/** The name of an item, weapon or armor in the color of its rarity. */
export function nameHtml(entry: any, text?: any): string {
  const name = esc(text == null ? entry.name : text), color = rarityColor(ctx.proj, entry);
  return color ? '<span class="rare" style="color:' + color + '">' + name + "</span>" : name;
}
export function iconEntryHtml(entry: any, text?: any): string {
  return (
    Assets.iconHtml(entry && entry.icon, "menu-icon") +
    (text == null ? nameHtml(entry) : text)
  );
}

/** Where a hero's face goes; placeFaces() paints it once the HTML is on the page. */
export function faceHtml(a: any): string {
  return '<span class="aface' + (a.hp <= 0 ? " fallen" : "") + '" data-face="' + esc(a.charset).replace(/"/g, "&quot;") + '"></span>';
}
export function placeFaces(container: any): void {
  for (const slot of container.querySelectorAll(".aface[data-face]")) {
    if (slot.firstChild) continue;
    const i = Assets.charsetIndex(slot.dataset.face);
    if (i >= 0) slot.appendChild(Assets.faceCanvas(i));
  }
}

const VITAL_NAMES: Record<Vital, string> = { hp: "HP", mp: "MP", tp: "TP", exp: "EXP" };
/** The color of its bar; its words get theirs from the class "v-hp" and so on. */
export const vitalColor = (kind: Vital): string => "var(--" + kind + "-bar)";
/** One gauge: name, bar, numbers. `after` shows what it would become. */
export function gauge(kind: Vital, cur: number, max: number, after = cur): string {
  const pct = (n: number) => (max > 0 ? clamp((n / max) * 100, 0, 100) : 0);
  const low = Math.min(cur, after), high = Math.max(cur, after), color = vitalColor(kind);
  const hurt = kind === "hp" && cur * 4 <= max ? " v-low" : "";
  return '<span class="mn-gauge v-' + kind + hurt + '"><span class="mn-dim">' + phrase(VITAL_NAMES[kind]) + '</span><span class="mn-track">' +
    '<i style="width:' + pct(low) + "%;background-color:" + color + '"></i>' +
    (high > low ? '<i class="ghost" style="left:' + pct(low) + "%;width:" + (pct(high) - pct(low)) + "%;background-color:" + color + '"></i>' : "") +
    '</span><span class="mn-num">' + (after !== cur ? cur + " → <b>" + after + "</b>" : cur) + "/" + max + "</span></span>";
}
export function hpMp(a: any, after?: { hp: number; mp: number }): string {
  return gauge("hp", a.hp, param(a, "mhp"), after && after.hp) + gauge("mp", a.mp, param(a, "mmp"), after && after.mp);
}
export function expGauge(a: any): string {
  const exp = expProgress(a);
  return gauge("exp", exp.have, exp.need);
}
/** Just the MP bar, for a tab too narrow for numbers. */
export function mpBar(a: any): string {
  const max = param(a, "mmp"), pct = max > 0 ? clamp((a.mp / max) * 100, 0, 100) : 0;
  return '<i class="mn-track" title="' + a.mp + "/" + max + ' ' + phrase("MP") + '"><i style="width:' + pct + "%;background-color:" + vitalColor("mp") + '"></i></i>';
}
/** Is this hero as strong as they can get? */
export function atTop(a: any): boolean {
  const top = topLevel(a);
  return !!top && a.level >= top;
}
/** Progress from this level to the next. */
export function expProgress(a: any): { have: number; need: number; left: number } {
  const from = expForLevel(a.level), to = expForLevel(a.level + 1);
  if (atTop(a)) return { have: 1, need: 1, left: 0 };
  return { have: clamp(a.exp - from, 0, to - from), need: to - from, left: Math.max(0, to - a.exp) };
}
export function classLine(a: any): string {
  const c = actorClass(a);
  return (c ? phrase("{name} · Lv {level}", { name: esc(c.name), level: a.level }) : phrase("Lv {level}", { level: a.level }));
}
export function stateChips(a: any): string {
  const states = statesOn(a).map((s) => s.d);
  if (a.hp <= 0) return '<span class="state-tag" style="color:#ff8f7a">' + phrase("Fallen") + "</span>";
  return states.map((d: any) => '<span class="state-tag" style="color:' + esc(d.color || "#fff") + '" title="' + esc(stateText(d)).replace(/"/g, "&quot;") + '">' + esc(d.name) + "</span>").join("");
}
/** The states a hero has, with their database entries. */
export function statesOn(a: any): { st: any; d: any }[] {
  return (a.states || [])
    .map((st: any) => ({ st, d: RA.byId(ctx.proj.states || [], st && st.id != null ? st.id : st) }))
    .filter((s: any) => s.d);
}

/** "▲ 5" or "▼ 3" in the matching color. */
export function change(by: number): string {
  return by ? '<span class="' + (by > 0 ? "mn-up" : "mn-down") + '">' + (by > 0 ? "▲" : "▼") + Math.abs(by) + "</span>" : "";
}

/** What a weapon or armor adds, on one line. */
export function statLine(piece: any): string {
  return Object.entries((piece && piece.params) || {})
    .filter(([, v]) => Number(v))
    .map(([k, v]) => statName(k) + " " + (Number(v) > 0 ? "+" : "−") + Math.abs(Number(v)))
    .join(" · ") || (((piece && piece.traits) || []).length || unleashesOf(piece).length ? phrase("Special effects") : phrase("No stats"));
}
/** What wearing it does besides its stats, in words. */
export function pieceTraits(piece: any, kind: GearKind): string[] {
  return [...((piece && piece.traits) || []).map(traitText).filter(Boolean), ...pieceUnleashes(ctx.proj, kind, piece)];
}
/** Stats and effects together, for a line of its own. */
export function pieceLine(piece: any, kind: GearKind): string {
  const effects = pieceTraits(piece, kind);
  return [...(effects.length && statLine(piece) === phrase("Special effects") ? [] : [statLine(piece)]), ...effects].join(" · ");
}

/** Every stat on its own line: its name, a bar, its number, and the difference.
 *  "swap" reads old → new; "versus" reads the hero's own number. */
export function statRows(now: Stats, other: Stats | null, scale: Stats, mode: "swap" | "versus"): string {
  return allStats().map((s) => {
    const by = other ? now[s] - other[s] : 0;
    const pct = (n: number) => clamp((n / (scale[s] || 1)) * 100, 0, 100);
    const low = Math.min(now[s], other ? other[s] : now[s]);
    const number = mode === "swap" && by ? other![s] + " → <b>" + now[s] + "</b>" : "<b>" + now[s] + "</b>";
    return '<div class="mn-stat' + (by > 0 ? " up" : by < 0 ? " down" : "") + '" data-stat="' + s + '"><span class="mn-stat-name">' + statName(s) +
      '</span><span class="mn-track"><i style="width:' + pct(low) + '%"></i>' +
      (by ? '<i class="diff" style="left:' + pct(low) + "%;width:" + pct(Math.abs(by)) + '%"></i>' : "") +
      '</span><span class="mn-num">' + number + '</span><span class="mn-by">' + change(by) + "</span></div>";
  }).join("");
}

// ------------------------------------------------------------------ window

/** `extra` ones are left out unless the screen is wide, `handy` ones where it is narrow. */
export interface Hint { keys: string[]; label: string; extra?: boolean; handy?: boolean }
export interface Frame {
  win: HTMLElement;
  tabs: HTMLElement;
  body: HTMLElement;
  /** Settles when the menu closes, for whatever reason. */
  done: Promise<void>;
  onKey: (key: string, repeat: boolean) => void;
  setHints(list: Hint[]): void;
  /** One line at the bottom, for "Mira needs more MP." */
  say(text: string): void;
  close(): void;
}

export function openFrame(title: string, icon: number, className: string): Frame {
  const win = el("div", "win scene-win " + className);
  const head = el("div", "mn-head", '<span class="mn-title">' + Assets.iconHtml(icon, "menu-icon") + esc(title) + "</span>");
  const tabs = el("div", "mn-tabs");
  head.appendChild(tabs);
  const body = el("div", "mn-body");
  const foot = el("div", "mn-foot");
  const note = el("span", "mn-note");
  const hints = el("span", "mn-hints");
  foot.append(note, hints);
  win.append(head, body, foot);

  let settle: () => void = () => {};
  const done = new Promise<void>((resolve) => { settle = resolve; });
  const ui: any = {
    el: win,
    onClose: () => settle(),
    onKey: (key: string, repeat: boolean) => frame.onKey(key, !!repeat),
  };
  const frame: Frame = {
    win, tabs, body, done,
    onKey: () => {},
    setHints(list) {
      hints.innerHTML = "";
      for (const h of list) {
        const group = el("span", "mn-hint" + (h.extra ? " extra" : h.handy ? " handy" : ""));
        h.keys.forEach((key) => {
          const b = el("button", "mn-key", inputPromptGlyph(key) || esc(h.label));
          b.setAttribute("type", "button");
          b.tabIndex = -1;
          b.title = h.label;
          b.dataset.key = key;
          b.addEventListener("click", () => frame.onKey(key, false));
          group.appendChild(b);
        });
        const words = el("span", "", esc(h.label));
        // With one key the words are part of the button.
        if (h.keys.length === 1) words.addEventListener("click", () => frame.onKey(h.keys[0], false));
        group.appendChild(words);
        hints.appendChild(group);
      }
    },
    say(text) { note.textContent = text; },
    close() { removeUI(ui); },
  };
  ctx.uiLayer.appendChild(win);
  pushUI(ui);
  return frame;
}

/** Tabs along the top, with an arrow button at each end that says which key
 *  does the same. */
export function fillTabs(frame: Frame, items: string[], at: number, pick: (i: number) => void): void {
  frame.tabs.innerHTML = "";
  const add = (cls: string, html: string, i: number) => {
    const b = el("button", cls, html);
    b.setAttribute("type", "button");
    b.tabIndex = -1;
    b.addEventListener("click", () => {
      if (i !== at) sysSe("cursor");
      pick(i);
    });
    frame.tabs.appendChild(b);
    return b;
  };
  const several = items.length > 1;
  const wrap = (i: number) => (i + items.length) % items.length;
  if (several) add("mn-turn mn-prev", "◀" + inputPromptGlyph("pagePrev"), wrap(at - 1)).title = phrase("Previous");
  const strip = el("div", "mn-strip");
  items.forEach((html, i) => {
    const b = add((i === at ? "mn-tab sel" : "mn-tab"), html, i);
    strip.appendChild(b);
  });
  frame.tabs.appendChild(strip);
  if (several) add("mn-turn mn-next", inputPromptGlyph("pageNext") + "▶", wrap(at + 1)).title = phrase("Next");
  placeFaces(frame.tabs);
  const on = strip.children[at] as HTMLElement;
  if (on) strip.scrollLeft = on.offsetLeft - strip.offsetLeft - (strip.clientWidth - on.offsetWidth) / 2;
}
/** A narrow tab leaves the class out rather than cutting it short. */
export function heroTab(a: any, about = classLine(a).replace(/^.* · (?=[^·]*\d+$)/, '<span class="mn-class">$&</span>')): string {
  return faceHtml(a) + '<span class="mn-tabtext"><b>' + esc(a.name) + "</b><span>" + about + "</span></span>";
}

// ------------------------------------------------------------------- lists

export interface Row { html: string; dim?: boolean; className?: string }
export interface PickList {
  el: HTMLElement;
  readonly at: number;
  fill(rows: Row[], at?: number): void;
  move(by: number): void;
  /** The list the keys act on is lit; the others keep a quiet mark. */
  focus(on: boolean): void;
}

/** A list among others on one screen. `point` runs when another row lights up,
 *  `pick` when one is chosen; the mouse does both. While `hover` says no, only
 *  a click counts, so the pointer can cross this list on its way elsewhere. */
export function pickList(
  className: string,
  on: { point(i: number): void; pick(i: number): void; hover?(): boolean },
): PickList {
  const ul = el("ul", "menu-list mn-list " + className);
  let at = 0;
  let seenX = NaN, seenY = NaN;
  const light = (scroll: boolean) => {
    [...ul.children].forEach((li, i) => li.classList.toggle("sel", i === at));
    const li = ul.children[at];
    if (scroll && li) li.scrollIntoView({ block: "nearest" });
  };
  return {
    el: ul,
    get at() { return at; },
    fill(rows, start = 0) {
      const top = ul.scrollTop;
      ul.innerHTML = "";
      rows.forEach((row, i) => {
        const li = el("li", (row.dim ? (row.className || "") + " dim" : row.className || "" + ""), row.html);
        // Only a mouse that really moved: a list drawn or scrolled under a
        // resting pointer must not change what the keys have chosen.
        li.addEventListener("mousemove", (e: any) => {
          const moved = e.screenX !== seenX || e.screenY !== seenY;
          const first = Number.isNaN(seenX);
          seenX = e.screenX;
          seenY = e.screenY;
          if (!moved || (on.hover && !on.hover()) || (first && !e.movementX && !e.movementY)) return;
          if (i === at && ul.classList.contains("active")) return;
          at = i;
          light(false);
          on.point(i);
        });
        li.addEventListener("click", (e: any) => {
          e.stopPropagation();
          at = i;
          light(false);
          on.pick(i);
        });
        ul.appendChild(li);
      });
      at = Math.max(0, Math.min(start, rows.length - 1));
      ul.scrollTop = top;
      light(true);
      placeFaces(ul);
    },
    move(by) {
      const n = ul.children.length;
      if (!n) return;
      at = (at + by + n) % n;
      sysSe("cursor");
      light(true);
      on.point(at);
    },
    focus(yes) { ul.classList.toggle("active", yes); },
  };
}
