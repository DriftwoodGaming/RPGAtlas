/* RPGAtlas — src/editor/database/animation-gallery.ts
   The animation gallery: every battle animation as a small picture, moving while
   the mouse is on it, with a stage beside them that plays the chosen one with its
   sounds. Opened to pick one (skills, weapons, Play Animation) and from Database >
   Animations to add built-in ones to the project.
   Copyright (C) 2026 RPGAtlas contributors — GPL-3.0-or-later (see LICENSE). */
/* eslint-disable @typescript-eslint/no-explicit-any */

import { t } from "../i18n";
import { RA, editorState as S } from "../editor-state";
import { h, sel } from "../dom";
import { modal } from "../modals";
import { touch } from "../persistence";
import { flashStatus } from "../map-editor/status";
import { bestMoment, drawAnimationAt, snapshotMs, type SnapshotStage } from "../../shared/anim-snapshot";
import { addBuiltIn, groupOf, groupOrder, missingBuiltIns } from "../animation-library";
import { animStage, monsterCanvas, sceneCanvas } from "./anim-stage";

const W = 148, H = 111;
// Drawn a good deal larger than shown, so whole effects fit in the small picture.
const STAGE: SnapshotStage = { w: 320, h: 240, flash: 0.35, target: { x: 176, y: 160, foot: 200, w: 76, h: 84 }, source: { x: 18, y: 152, foot: 196, w: 50, h: 76 } };

/** One small picture of `anim`, `p` (0-1) of the way through. */
function drawCard(canvas: HTMLCanvasElement, anim: any, p: number): void {
  const g = canvas.getContext("2d")!, k = canvas.width / STAGE.w, scene = sceneCanvas(), who = monsterCanvas(96);
  g.setTransform(k, 0, 0, k, 0, 0);
  g.globalCompositeOperation = "source-over"; g.globalAlpha = 1;
  g.fillStyle = "#1a2033"; g.fillRect(0, 0, STAGE.w, STAGE.h);
  if (scene) { g.globalAlpha = 0.5; const s = Math.max(STAGE.w / scene.width, STAGE.h / scene.height); g.drawImage(scene, (STAGE.w - scene.width * s) / 2, STAGE.h - scene.height * s, scene.width * s, scene.height * s); g.globalAlpha = 1; }
  g.drawImage(who, STAGE.target.x - 46, STAGE.target.foot - 88, 92, 92);
  try { drawAnimationAt(g, anim, p, STAGE); } catch (e) { console.warn("This animation has no picture:", anim && anim.name, e); }
}

export interface GalleryOptions {
  /** "pick": choose one for something. "library": add built-in ones to the project. */
  mode: "pick" | "library";
  /** Id of the animation in use now. */
  current?: number;
  /** Hears the id of the chosen (or added) animation. */
  onPick: (id: number) => void;
}
export function openAnimationGallery(o: GalleryOptions): void {
  const stock: any[] = RA.stockAnimations(), own: any[] = S.proj.animations || (S.proj.animations = []), library = o.mode === "library";
  // Picking shows the project's own list, then the built-in ones it does not have yet.
  const entries: { anim: any; own: boolean }[] = library
    ? stock.map((anim) => ({ anim, own: false }))
    : own.map((anim) => ({ anim, own: true })).concat(missingBuiltIns(S.proj, stock).map((anim) => ({ anim, own: false })));
  const has = (e: any) => e.own || own.some((a: any) => a.name === e.anim.name);
  const look = { group: "", find: "" };
  let chosen: any = entries.find((e) => e.own && e.anim.id === o.current) || null;

  // ---- the cards ----
  const grid = h("div", { class: "anim-cards", role: "listbox", "aria-label": t("Animations") });
  const cards = new Map<any, any>();
  const waiting = new Set<any>();
  let drawing = 0;
  // Only cards that come into view are painted, a few at a time.
  const eye = new IntersectionObserver((seen) => {
    for (const it of seen) if (it.isIntersecting) { waiting.add(it.target); eye.unobserve(it.target); }
    if (waiting.size && !drawing) drawing = requestAnimationFrame(paintSome);
  }, { root: grid, rootMargin: "160px" });
  function paintSome() {
    const until = performance.now() + 10;
    for (const card of waiting) {
      waiting.delete(card);
      if (card.isConnected) drawCard(card.firstElementChild, card.entry.anim, bestMoment(card.entry.anim));
      else eye.observe(card);
      if (performance.now() > until) break;
    }
    drawing = waiting.size && grid.isConnected ? requestAnimationFrame(paintSome) : 0;
  }
  let moving: any = null;
  function wake(card: any) { // the picture plays while the mouse or the keyboard is on it
    if (moving === card) return;
    moving = card;
    const start = performance.now(), ms = snapshotMs(card.entry.anim);
    const step = () => {
      if (!card.isConnected) return;
      if (moving !== card) { drawCard(card.firstElementChild, card.entry.anim, bestMoment(card.entry.anim)); return; }
      drawCard(card.firstElementChild, card.entry.anim, (((performance.now() - start) / ms) % 1.12) / 1.0001);
      requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }
  const rest = (card: any) => { if (moving === card) moving = null; };
  function cardOf(entry: any): any {
    let card = cards.get(entry);
    if (!card) {
      const canvas = document.createElement("canvas");
      canvas.width = W * 2; canvas.height = H * 2;
      card = h("button", { type: "button", class: "anim-card", role: "option",
        onclick: () => choose(entry), ondblclick: () => take(entry),
        onmouseenter: () => wake(card), onmouseleave: () => rest(card), onfocus: () => wake(card), onblur: () => rest(card) },
        canvas, h("span", { class: "anim-card-name" }, entry.anim.name), h("span", { class: "anim-card-mark" }));
      card.entry = entry;
      cards.set(entry, card);
      eye.observe(card);
    }
    const mark = card.lastElementChild, there = has(entry);
    mark.textContent = library ? (there ? t("✓ in this game") : "") : there ? "" : "built-in";
    card.classList.toggle("sel", entry === chosen);
    card.setAttribute("aria-selected", String(entry === chosen));
    return card;
  }
  function redraw() {
    const q = look.find.trim().toLowerCase();
    const shown = entries.filter((e) => (!look.group || groupOf(e.anim) === look.group) && (!q || e.anim.name.toLowerCase().includes(q) || groupOf(e.anim).toLowerCase().includes(q)));
    const rows: any[] = [];
    for (const g of groupOrder(shown.map((e) => groupOf(e.anim)))) {
      rows.push(h("div", { class: "anim-cards-head" }, t(g)));
      for (const e of shown) if (groupOf(e.anim) === g) rows.push(cardOf(e));
    }
    if (!shown.length) rows.push(h("div", { class: "dim" }, t("Nothing here is called that.")));
    grid.replaceChildren(...rows);
  }

  // ---- the stage ----
  const stage = animStage();
  const title = h("strong", { class: "anim-chosen" }), about = h("div", { class: "dim" });
  const again = h("button", { type: "button", onclick: () => { if (chosen) void stage.play(chosen.anim); } }, t("▶ Play again"));
  function describe() {
    title.textContent = chosen ? chosen.anim.name : t("Choose an animation");
    about.textContent = chosen ? t(groupOf(chosen.anim)) : t("Click one to see and hear it here.");
    again.disabled = !chosen;
    if (!use) return;
    use.disabled = !chosen;
    if (library) use.textContent = chosen && has(chosen) ? t("Add another copy") : t("Add to my game");
  }
  function choose(entry: any) {
    const was = chosen;
    chosen = entry;
    if (was) cardOf(was);
    cardOf(entry);
    describe();
    void stage.play(entry.anim);
  }
  function take(entry: any) {
    if (!entry) return;
    let id = entry.anim.id;
    if (!entry.own) { id = addBuiltIn(S.proj, entry.anim); touch(); }
    if (!library) win.close();
    o.onPick(id);
    if (library) { flashStatus(t("Added {name}", { name: entry.anim.name })); cardOf(entry); describe(); all.hidden = !missingBuiltIns(S.proj, stock).length; }
  }

  const groups: any = [{ v: "", l: t("Every kind ({n})", { n: entries.length }) }].concat(groupOrder(entries.map((e) => groupOf(e.anim))).map((g) => ({ v: g, l: t(g) })));
  groups.stringValues = true;
  // `look` is not part of the project, so choosing a kind must not mark it changed.
  const kind = h("div", { "data-draft": "" }, sel(look, "group", groups, () => { redraw(); grid.scrollTop = 0; }));
  const find = h("input", { type: "search", placeholder: t("Search…"), spellcheck: "false", "aria-label": t("Search animations"), oninput(e: any) { look.find = e.target.value; redraw(); grid.scrollTop = 0; } });
  const all = h("button", { type: "button", hidden: library && missingBuiltIns(S.proj, stock).length ? null : "", title: t("Add every built-in animation this game does not have yet"),
    onclick() {
      const fresh = missingBuiltIns(S.proj, stock);
      let id = 0;
      for (const a of fresh) id = addBuiltIn(S.proj, a);
      if (!id) return;
      touch(); o.onPick(id); all.hidden = true; redraw(); describe();
      flashStatus(t("Added {n} animations", { n: fresh.length }));
    } }, t("Add all that are missing"));
  let use: any = null;
  const win = modal({
    title: library ? "Built-in animations" : "Choose an animation",
    class: "anim-gallery", dialogKeys: true,
    content: h("div", { class: "anim-gallery-body" },
      h("div", { class: "anim-gallery-list" }, h("div", { class: "anim-gallery-bar" }, kind, find, all), grid),
      h("div", { class: "anim-gallery-stage" }, stage.el, title, about, h("div", { class: "anim-gallery-play" }, again), stage.options)),
    buttons: [
      { label: library ? "Add to my game" : "Use this one", primary: true, onClick: () => take(chosen) },
      { label: library ? "Close" : "Cancel" },
    ],
    onClose() { stage.stop(); eye.disconnect(); moving = null; },
  });
  use = win.el.querySelector(".modal-btns .primary");
  describe();
  redraw();
  if (chosen) requestAnimationFrame(() => cards.get(chosen).scrollIntoView({ block: "center" }));
}

/** Options for an animation list, under their headings. */
export function animationOpts(none: string): any[] {
  const list: any[] = S.proj.animations || [];
  const opts: any[] = [{ v: 0, l: t(none) }];
  for (const g of groupOrder(list.map(groupOf))) for (const a of list) if (groupOf(a) === g) opts.push({ v: a.id, l: a.id + ": " + a.name, group: g });
  return opts;
}
/** An animation list with a Browse button beside it, bound to obj[key]. */
export function animationPicker(obj: any, key: string, none: string): any {
  const box = h("span", { class: "anim-pick" });
  const fill = () => {
    const list = sel(obj, key, animationOpts(none));
    box.replaceChildren(list, h("button", { type: "button", title: t("See the animations and choose one"), onclick(ev: any) {
      ev.preventDefault();
      openAnimationGallery({ mode: "pick", current: Number(obj[key]) || 0, onPick(id) {
        obj[key] = id;
        fill();
        // Tells whoever listens to the list that it changed, as a click in it would.
        box.firstElementChild.dispatchEvent(new Event("change", { bubbles: true }));
      } });
    } }, t("Browse…")));
  };
  fill();
  return box;
}
