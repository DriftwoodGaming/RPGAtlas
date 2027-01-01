/* RPGAtlas — src/editor/char-size.ts
   How big a character is drawn. The size belongs to the picture (assets.charSizes
   in the project), so everyone who wears it, on maps and in side-view battles,
   follows. A small window shows it next to a standard hero, on the map's grid.
   Copyright (C) 2026 RPGAtlas contributors — GPL-3.0-or-later (see LICENSE). */
/* eslint-disable @typescript-eslint/no-explicit-any */

import { t as tr } from "./i18n";
import { Assets, TILE, editorHooks, editorState as S } from "./editor-state";
import { h } from "./dom";
import { modal } from "./modals";
import { touch } from "./persistence";

const LEAST = 25, MOST = 400;
const percent = (key: string): number => Math.round(Assets.charSize(key) * 100);

function setSize(key: string, pc: number): void {
  const assets = S.proj.assets, sizes: Record<string, number> = { ...assets.charSizes };
  if (pc === 100) delete sizes[key]; else sizes[key] = pc / 100;
  if (Object.keys(sizes).length) assets.charSizes = sizes; else delete assets.charSizes;
  Assets.setCharSizes(S.proj);
  editorHooks.rebuildAll();
  touch();
}

/** The size window for one picture. `after` runs when a new size was chosen. */
export function openSizeDialog(key: string, after?: () => void): void {
  const who = Assets.charsetIndex(key);
  if (who < 0) return;
  const was = percent(key), own = Math.min(MOST, Math.round(Assets.charOwnSize(key) * 100));
  let pc = was;
  const pic = h("canvas", { class: "size-pic", width: "520", height: "300", role: "img" }) as HTMLCanvasElement;
  const slide = h("input", { type: "range", min: LEAST, max: MOST, step: 1, "aria-label": tr("Size"), oninput(e: any) { choose(Number(e.target.value), slide); } }) as HTMLInputElement;
  const box = h("input", { type: "number", min: LEAST, max: MOST, "aria-label": tr("Size in percent"), oninput(e: any) { choose(Number(e.target.value), box); } }) as HTMLInputElement;

  function choose(v: number, from?: HTMLInputElement) {
    pc = Math.max(LEAST, Math.min(MOST, Math.round(v) || 100));
    for (const input of [slide, box]) if (input !== from) input.value = String(pc);
    draw();
  }
  function draw() {
    const g = pic.getContext("2d")!, floor = pic.height - 22, art = Assets.charFrameCanvas(who, 0, 1);
    // The picture at 100%, whatever size it has now.
    const shown = art.shown || { w: art.width, h: art.height }, wide = (shown.w * 100) / was, tall = (shown.h * 100) / was;
    const k = Math.min(2, (floor - 12) / Math.max(TILE, (tall * pc) / 100), (pic.width - 40) / (TILE + (wide * pc) / 100 + TILE));
    g.fillStyle = "#4f7f45";
    g.fillRect(0, 0, pic.width, pic.height);
    g.strokeStyle = "rgba(255,255,255,0.16)";
    g.beginPath();
    for (let x = (pic.width / 2) % (TILE * k); x < pic.width; x += TILE * k) { g.moveTo(x, 0); g.lineTo(x, pic.height); }
    for (let y = floor; y > 0; y -= TILE * k) { g.moveTo(0, y); g.lineTo(pic.width, y); }
    g.stroke();
    const stand = (c: HTMLCanvasElement, w: number, t: number, x: number) => {
      g.imageSmoothingEnabled = c.width > w * k;
      g.imageSmoothingQuality = "high";
      g.drawImage(c, x - (w * k) / 2, floor - t * k, w * k, t * k);
    };
    const hero = Assets.charFrameCanvas(Math.max(0, Assets.charsets.findIndex((c: any) => !c.external && c.params)), 0, 1);
    const w = (wide * pc) / 100, span = TILE + w;
    stand(hero, TILE, TILE, pic.width / 2 - (span * k) / 2);
    stand(art, w, (tall * pc) / 100, pic.width / 2 - (span * k) / 2 + ((TILE + w) / 2 + TILE / 4) * k);
  }

  const quick = (label: string, v: number) => h("button", { type: "button", class: "mini", onclick: () => choose(v) }, label + " (" + v + "%)");
  modal({
    title: tr("Size of {name}", { name: Assets.charsets[who].name }),
    class: "roomy char-size",
    content: h("div", null,
      pic,
      h("div", { class: "size-row" }, slide, box, "%"),
      h("div", { class: "size-row" }, quick(tr("One tile wide"), 100), own > 100 ? quick(tr("As big as the picture itself"), own) : null),
      h("div", { class: "dim" }, tr("Next to a standard hero. Everyone in your game who uses this picture gets this size. They still take up one tile, however big they look."))),
    buttons: [
      { label: "OK", primary: true, onClick(close: any) { close(); if (pc !== was) { setSize(key, pc); if (after) after(); } } },
      { label: "Cancel" },
    ],
    dialogKeys: true,
    draft: true,
  });
  choose(was);
}

/** "Size: 100%…" beside a choice of character. `refresh` when that changes. */
export function sizeButton(keyOf: () => string, after?: () => void): { control: HTMLElement; refresh: () => void } {
  const button = h("button", { type: "button", class: "mini", title: tr("How big this character looks, everywhere in your game"), onclick() {
    openSizeDialog(keyOf(), () => { refresh(); if (after) after(); });
  } }) as HTMLButtonElement;
  function refresh() {
    const key = keyOf(), there = Assets.charsetIndex(key) >= 0;
    button.disabled = !there;
    button.textContent = (there ? percent(key) : 100) + "%…";
  }
  refresh();
  return { control: button, refresh };
}
