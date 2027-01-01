/* RPGAtlas — src/editor/billboard-choice.ts
   Choosing how a flat picture (a character, a tree) is shown on 3D maps: the
   names of the four ways, one plain line about each, and a small picture of
   what each does. Used by Database ▸ System ▸ Screen, the event editor and the
   Studio's Properties. The sums are in src/shared/billboard.ts.
   Copyright (C) 2026 RPGAtlas contributors — GPL-3.0-or-later (see LICENSE). */
/* eslint-disable @typescript-eslint/no-explicit-any */

import { Assets, TILE, t } from "./editor-state";
import { h, sel } from "./dom";
import { drawLayerCell } from "../shared/autotile-draw";
import { BILLBOARDS, billboardMode, seenFrom, seenPoint } from "../shared/billboard";
import { makeCam, projectToScreen, type Vec3 } from "../shared/hd-camera";
import type { Billboard } from "../shared/schema";

export const WAY_NAME: Record<Billboard, string> = {
  stand: t("Stand in the world"), turn: t("Turn to the camera"), screen: t("Face the screen"), same: t("Always look the same"),
};
const WAY_HINT: Record<Billboard, string> = {
  stand: t("Like a cardboard figure, as maps have always looked. Near the camera it looks squashed, and at the sides it leans."),
  turn: t("Also called Y-billboarding: it turns around its upright axis to face the camera. Near the camera it still looks squashed, and in the corners it leans."),
  screen: t("Never squashed, stretched or leaning. What is nearer to the camera still looks a little bigger."),
  same: t("Ignores where the camera is: always the same shape and the same size, wherever it stands on the screen."),
};

/** Choices for sel(). `follow`: what happens when nothing is chosen here. */
export function wayOpts(follow: string): any {
  const o: any = [{ v: "", l: follow }, ...BILLBOARDS.map((b) => ({ v: b, l: t(WAY_NAME[b]) }))];
  o.stringValues = true;
  return o;
}
/** "Like the game's setting (Face the screen)" */
export const followGame = (now: Billboard): string => t("The game's setting") + " (" + t(WAY_NAME[now]) + ")";

/** The choice with its hint and picture. `obj[key]` holds the way; choosing
 *  "nothing special" removes it, so untouched games stay as they were.
 *  `now()` is what it comes to in the end, `art` what the picture shows. */
export function wayPicker(obj: any, key: string, follow: string | null, now: () => Billboard, art: () => HTMLCanvasElement | null, changed?: () => void) {
  const about = h("div", { class: "dim way-hint" }), pic = h("canvas", { class: "way-pic", width: "300", height: "150", role: "img" }) as HTMLCanvasElement;
  const show = () => { about.textContent = t(WAY_HINT[now()]); drawWay(pic, now(), art()); };
  const held = { get v() { return obj[key] || (follow == null ? "stand" : ""); }, set v(v: string) { if (v && (follow != null || v !== "stand")) obj[key] = v; else delete obj[key]; } };
  const opts = wayOpts(follow || "");
  if (follow == null) opts.shift();
  const control = sel(held, "v", opts, () => { show(); if (changed) changed(); });
  show();
  return { control, about, pic, refresh: show };
}

/** Three rows of the same picture on a floor, seen through the game's camera:
 *  at the back, in the middle and right at the front. */
function drawWay(cv: HTMLCanvasElement, way: Billboard, art: HTMLCanvasElement | null) {
  const g = cv.getContext("2d")!, w = cv.width, hh = cv.height;
  const W = 14 * TILE, H = 7 * TILE; // the piece of map it looks at
  const cam = makeCam(-W / 2, -H / 2, W, H, 1, 50), v = seenFrom(cam), k = w / W;
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.imageSmoothingEnabled = false;
  g.fillStyle = "#4f7f45"; g.fillRect(0, 0, w, hh);
  const on = (p: Vec3) => { const s = projectToScreen(cam, p); return [s.sx * k, s.sy * k] as const; };
  g.strokeStyle = "rgba(255,255,255,0.18)"; g.lineWidth = 1;
  const line = (a: Vec3, b: Vec3) => { const p = on(a), q = on(b); g.beginPath(); g.moveTo(p[0], p[1]); g.lineTo(q[0], q[1]); g.stroke(); };
  for (let i = -12; i <= 12; i++) line([i * TILE, 0, -7 * TILE], [i * TILE, 0, 5 * TILE]);
  for (let i = -7; i <= 5; i++) line([-13 * TILE, 0, i * TILE], [13 * TILE, 0, i * TILE]);
  if (!art || !art.width) return;
  // Pictures keep their shape: about two tiles tall, whatever they are made of.
  const tall = 2 * TILE, wide = (tall * art.width) / art.height, mode = billboardMode(way);
  for (const z of [-2.5, 0.1, 2.7]) {
    for (const x of z > 2 ? [-3.8, 0, 3.8] : [-5.2, 0, 5.2]) {
      const foot: Vec3 = [x * TILE, 0, z * TILE], n = art.height;
      const p = (dx: number, row: number) => on(seenPoint(v, mode, foot, dx, tall * (1 - row / n)));
      for (let y = 0; y < n; y++) { // row by row, each its own width
        const a = p(-wide / 2, y), b = p(wide / 2, y), c = p(-wide / 2, y + 1);
        g.setTransform((b[0] - a[0]) / art.width, (b[1] - a[1]) / art.width, c[0] - a[0], c[1] - a[1], a[0], a[1]);
        g.drawImage(art, 0, y, art.width, 1, 0, 0, art.width, 1.3);
      }
      g.setTransform(1, 0, 0, 1, 0, 0);
    }
  }
}

/** Pictures to show the choices with. */
export function characterArt(charset: string | undefined, dir = 0): HTMLCanvasElement | null {
  const i = charset ? Assets.charsetIndex(charset) : -1;
  return Assets.charFlatCanvas(i < 0 ? 0 : i, dir, 1);
}
export function tileArt(id: number): HTMLCanvasElement {
  const c = h("canvas", { width: String(TILE), height: String(TILE) }) as HTMLCanvasElement;
  if (id) drawLayerCell(c.getContext("2d")!, [id], 1, 1, 0, 0, 0, 0, TILE, Assets.drawTile);
  return c;
}
export function treeArt(): HTMLCanvasElement {
  const id = Assets.tiles.findIndex((d: any) => d && /(^|:)tree$/i.test(d.key || ""));
  return tileArt(id > 0 ? id : 1);
}
