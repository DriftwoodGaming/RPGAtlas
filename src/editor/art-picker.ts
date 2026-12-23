/* RPGAtlas — src/editor/art-picker.ts
   Picking art by looking at it. `artSel` is the ordinary drop-down plus a
   Browse… button that opens a wall of thumbnails with search, the built-in art
   and whatever came in through the import-assets folder or the Asset Browser.
   Copyright (C) 2026 RPGAtlas contributors — GPL-3.0-or-later (see LICENSE). */
/* eslint-disable @typescript-eslint/no-explicit-any */

import { Assets } from "./editor-state";
import { charsetOpts, h, sel } from "./dom";
import { modal } from "./modals";
import { touch } from "./persistence";
import { assetUrlSync, libraryMetas } from "../shared/asset-library";
import { importFolderAvailable, revealImportAssets } from "./tools/import-folder";
import { onProjectAssetsChanged } from "./tools/project-scan";

export type ArtKind = "characters" | "faces" | "enemies" | "pictures";
interface Choice { v: string; l: string }
type Choices = Choice[] & { stringValues?: boolean };

const FOLDER: Record<ArtKind, string> = { characters: "actors", faces: "faces", enemies: "enemies", pictures: "pictures" };

export function enemyOpts(): Choices {
  const o: Choices = Assets.ENEMY_TYPES.map((key: string) => ({ v: key, l: Assets.assetLabel(key) }));
  o.stringValues = true;
  return o;
}

/** Pictures for backgrounds, titles and Show Picture: "" first, then the
 *  see-through choice where it means something, imported art, built-in scenery.
 *  A web address typed earlier stays listed so it is never lost. */
export function pictureOpts(emptyLabel: string, opts: { none?: string; current?: string; battle?: boolean } = {}): Choices {
  const mine = libraryMetas().filter((m) => m.type === "pictures");
  // Battle backgrounds first where one is wanted, last where it isn't.
  mine.sort((a, b) => ((a.kind === "battleback" ? 0 : 1) - (b.kind === "battleback" ? 0 : 1)) * (opts.battle ? 1 : -1) || a.name.localeCompare(b.name));
  const o: Choices = [{ v: "", l: emptyLabel }];
  if (opts.none) o.push({ v: "atlas:none", l: opts.none });
  for (const m of mine) o.push({ v: m.key, l: "★ " + Assets.assetLabel(m.key) });
  for (const s of Assets.SCENES) o.push({ v: s.key, l: s.name });
  const cur = opts.current || "";
  if (cur && !o.some((c) => c.v === cur)) o.push({ v: cur, l: cur.replace(/^asset:pictures\//, "missing: ") });
  o.stringValues = true;
  return o;
}

function fit(src: HTMLCanvasElement, w: number, h: number): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const g = c.getContext("2d")!;
  const k = Math.min(w / src.width, h / src.height);
  g.imageSmoothingEnabled = k < 1;
  g.drawImage(src, Math.round((w - src.width * k) / 2), Math.round((h - src.height * k) / 2), Math.round(src.width * k), Math.round(src.height * k));
  return c;
}

function thumb(kind: ArtKind, key: string): Node | null {
  if (kind === "enemies") return fit(Assets.enemyCanvas(key, "#5aa84f", 96), 88, 88);
  if (kind === "pictures") {
    if (key.startsWith("atlas:scene/")) return fit(Assets.sceneCanvas(key), 144, 108);
    const src = key.startsWith("asset:") ? assetUrlSync(key) : key === "atlas:none" ? null : key;
    return src ? h("img", { src, alt: "", loading: "lazy" }) : null;
  }
  const i = Assets.charsetIndex(key);
  if (i < 0) return null;
  return kind === "faces" ? fit(Assets.faceCanvas(i), 88, 88) : fit(Assets.charFrameCanvas(i, 0, 1), 72, 72);
}

/** Which heading a choice belongs under. */
function groupOf(kind: ArtKind, key: string): string {
  if (!key || key === "atlas:none") return "";
  if (key.startsWith("asset:")) return "My art";
  if (kind === "enemies" || kind === "pictures") return "Built in";
  const c = Assets.charsets[Assets.charsetIndex(key)];
  if (!c) return "";
  if (c.external) return "My art";
  if (c.custom) return "Made with the Character Generator";
  return c.kind === "human" ? "People" : c.kind === "object" ? "Things" : "Creatures";
}

/** The wall of thumbnails. `choices` is asked again when new art arrives. */
export function openArtPicker(kind: ArtKind, choices: () => Choices, current: string, onPick: (key: string) => void): void {
  let query = "", only = "";
  const wall = h("div", { class: "art-wall" });
  const tabs = h("div", { class: "art-tabs" });
  let close: () => void = () => {};
  const pick = (key: string) => { close(); onPick(key); };

  function redraw() {
    const all = choices();
    const groups = new Map<string, Choice[]>();
    for (const c of all) {
      const g = groupOf(kind, c.v);
      if (!groups.has(g)) groups.set(g, []);
      groups.get(g)!.push(c);
    }
    const names = [...groups.keys()].filter(Boolean).sort((a, b) => Number(b === "My art") - Number(a === "My art"));
    if (only && !names.includes(only)) only = "";
    tabs.innerHTML = "";
    // "(none)" and the like lead the first group instead of taking a row of their own.
    const lead = only ? [] : groups.get("") || [];
    if (names.length > 1) {
      for (const name of ["", ...names]) {
        tabs.appendChild(h("button", { class: "mini" + (only === name ? " sel" : ""), onclick() { only = name; redraw(); } }, name || "All"));
      }
    }
    wall.innerHTML = "";
    const words = query.toLowerCase().split(/\s+/).filter(Boolean);
    let shown = 0;
    for (const name of only ? [only] : names.length ? names : [""]) {
      const list = (name === names[0] ? lead : []).concat(groups.get(name) || []).filter((c) => words.every((w) => (c.l + " " + c.v).toLowerCase().includes(w)));
      if (!list.length) continue;
      if (name && !only && names.length > 1) wall.appendChild(h("div", { class: "art-head" }, name));
      const grid = h("div", { class: "art-grid " + kind });
      for (const c of list) {
        shown++;
        const pic = c.v ? thumb(kind, c.v) : null;
        grid.appendChild(h("button", {
          class: "art-card" + (c.v === current ? " sel" : ""), title: c.l, "data-key": c.v, onclick: () => pick(c.v),
        }, h("span", { class: "art-pic" }, pic || h("span", { class: "dim" }, "—")), h("span", { class: "art-name" }, c.l.replace(/^★ /, ""))));
      }
      wall.appendChild(grid);
    }
    if (!shown) wall.appendChild(h("div", { class: "dim art-empty" }, "Nothing matches your search."));
  }

  const search = h("input", { type: "search", placeholder: "Search…", oninput(e: any) { query = e.target.value; redraw(); } });
  const note = h("span", { class: "dim" }, importFolderAvailable()
    ? "Paste pictures into import-assets/" + FOLDER[kind] + " and they show up here."
    : "Bring in your own with Tools ▸ Asset Browser.");
  const extra = h("div", { class: "art-extra" }, note);
  if (importFolderAvailable()) {
    extra.appendChild(h("button", { class: "mini", onclick() {
      revealImportAssets().catch((e) => { note.textContent = "Couldn't open the folder: " + ((e && e.message) || e); });
    } }, "Open import-assets Folder"));
  }
  if (kind === "pictures") {
    const url = h("input", { type: "text", placeholder: "https://…", value: /^(https?:|data:|img\/)/.test(current) ? current : "" });
    extra.appendChild(h("label", { class: "art-url" }, "or a web address ", url,
      h("button", { class: "mini", onclick() { const v = url.value.trim(); if (v) pick(v); } }, "Use")));
  }
  const stop = onProjectAssetsChanged(redraw);
  const m = modal({
    title: { characters: "Choose a Character", faces: "Choose a Face", enemies: "Choose an Enemy", pictures: "Choose a Picture" }[kind],
    class: "art-picker",
    wide: true,
    content: h("div", null, h("div", { class: "art-bar" }, search, tabs), wall, extra),
    buttons: [{ label: "Cancel" }],
    dialogKeys: true,
    onClose: stop,
  });
  close = () => m.close();
  redraw();
  setTimeout(() => { search.focus(); wall.querySelector(".art-card.sel")?.scrollIntoView({ block: "center" }); }, 0);
}

/** Drop-down plus Browse…. `choices` builds the list, so art that arrives while
 *  the dialog is open can be picked straight away. */
export function artSel(obj: any, key: string, kind: ArtKind, choices: () => Choices, onchange?: (v: any) => void): any {
  const box = h("span", { class: "artsel" });
  function redraw() {
    box.innerHTML = "";
    box.appendChild(sel(obj, key, choices(), onchange));
    box.appendChild(h("button", { class: "mini", type: "button", title: "Choose by looking at pictures", onclick(e: any) {
      e.preventDefault(); // inside a <label>, a click would also reach the drop-down
      openArtPicker(kind, choices, String(obj[key] == null ? "" : obj[key]), (v) => {
        obj[key] = v;
        touch();
        redraw();
        if (onchange) onchange(v);
      });
    } }, "Browse…"));
  }
  redraw();
  return box;
}

export const characterSel = (obj: any, key: string, onchange?: (v: any) => void, peopleOnly = false) =>
  artSel(obj, key, "characters", () => charsetOpts(peopleOnly), onchange);
export const faceSel = (obj: any, key: string, onchange?: (v: any) => void) =>
  artSel(obj, key, "faces", () => charsetOpts(true), onchange);
export const enemySel = (obj: any, key: string, onchange?: (v: any) => void) =>
  artSel(obj, key, "enemies", enemyOpts, onchange);
export const pictureSel = (obj: any, key: string, emptyLabel: string, opts: { none?: string; battle?: boolean } = {}, onchange?: (v: any) => void) =>
  artSel(obj, key, "pictures", () => pictureOpts(emptyLabel, { ...opts, current: String(obj[key] || "") }), onchange);
