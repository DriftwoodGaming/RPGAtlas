/* RPGAtlas — src/editor/foe-picture.ts
   How far an enemy on the map sees, walks, strikes and follows, as a drawing. The same
   lines appear on the map around the chosen event and in the small picture beside an
   enemy's settings. Copyright (C) 2026 RPGAtlas contributors — GPL-3.0-or-later. */
/* eslint-disable @typescript-eslint/no-explicit-any */

import { Assets, RA } from "./editor-state";
import { fitPicture } from "./picture-fit";
import { attacksOf, foeOf, type Foe } from "../shared/map-foe";
import { outline } from "../shared/fight-shapes";

/** Turns a place on the map, in tiles, into a point of the picture; null = out of sight. */
type At = (x: number, y: number) => [number, number] | null;

/** The enemy an event is on one of its pages, with everything it does; null = none. */
export function foeOfEvent(proj: any, ev: any): { enemy: any; foe: Foe; page: any } | null {
  const page = ev && (ev.pages || []).find((p: any) => p.combat && p.combat.enabled);
  const enemy = page && RA.byId(proj.enemies || [], Number(page.combat.enemyId));
  return enemy ? { enemy, foe: foeOf(enemy, page.combat), page } : null;
}

function path(g: any, at: At, pts: [number, number][], close: boolean): boolean {
  const s = pts.map(([x, y]) => at(x, y));
  if (s.some((p) => !p)) return false;
  g.beginPath();
  s.forEach((p, i) => (i ? g.lineTo(p![0], p![1]) : g.moveTo(p![0], p![1])));
  if (close) g.closePath();
  return true;
}
const circle = (x: number, y: number, r: number): [number, number][] =>
  Array.from({ length: 56 }, (_, i) => [x + Math.cos((i / 28) * Math.PI) * r, y + Math.sin((i / 28) * Math.PI) * r]);

export const RANGE_COLORS = { sight: "#ffd86a", leash: "#8ab8ff", way: "#8af0a8", attack: "#ff7a66" };
/** Draws the ranges of an enemy whose middle is at (x, y), in tiles. `thin` = one line's
 *  width in the picture. */
export function drawRanges(g: any, foe: Foe, x: number, y: number, at: At, thin: number): void {
  g.save();
  g.lineJoin = "round";
  const line = (color: string, width: number, dash: number[]) => { g.strokeStyle = color; g.lineWidth = width * thin; g.setLineDash(dash.map((d) => d * thin)); g.stroke(); };
  const fights = foe.fight !== "ignore";
  if (fights && foe.leash > 0 && foe.fight !== "stay" && path(g, at, circle(x, y, foe.leash), true)) line(RANGE_COLORS.leash, 1.5, [3, 6]);
  if (fights && path(g, at, circle(x, y, foe.sight), true)) {
    g.fillStyle = "rgba(255,216,106,0.09)";
    g.fill();
    line(RANGE_COLORS.sight, 2, [9, 5]);
  }
  const r = foe.roam;
  if (foe.idle === "sides" && path(g, at, [[x - r, y], [x + r, y]], false)) line(RANGE_COLORS.way, 3, []);
  if (foe.idle === "updown" && path(g, at, [[x, y - r], [x, y + r]], false)) line(RANGE_COLORS.way, 3, []);
  if (foe.idle === "square" && path(g, at, [[x, y], [x + r, y], [x + r, y + r], [x, y + r]], true)) line(RANGE_COLORS.way, 3, []);
  if (foe.idle === "wander" && r > 0 && path(g, at, circle(x, y, r), true)) line(RANGE_COLORS.way, 1.5, [2, 5]);
  if (fights) for (const a of attacksOf(foe)) if (a.shape && path(g, at, outline(a.shape, 1, 0).map(([dx, dy]) => [x + dx, y + dy]), true)) {
    g.fillStyle = "rgba(255,90,70,0.14)";
    g.fill();
    line(RANGE_COLORS.attack, 1.5, []);
  }
  g.restore();
}

/** The small picture beside the settings: the enemy in the middle of its tiles. */
export function rangePicture(foe: Foe, charset: string, size: number): any {
  const c = document.createElement("canvas"), g = c.getContext("2d")!;
  c.width = c.height = size;
  const far = Math.max(2.4, foe.fight === "ignore" ? 0 : foe.sight, foe.fight === "ignore" || foe.fight === "stay" ? 0 : Math.min(foe.leash, foe.sight + 4), foe.idle === "stand" || foe.idle === "hide" ? 0 : foe.roam) + 0.7;
  const tile = size / (far * 2), mid = size / 2;
  g.fillStyle = "#2c4030";
  g.fillRect(0, 0, size, size);
  g.strokeStyle = "rgba(255,255,255,0.07)";
  g.lineWidth = 1;
  g.beginPath();
  for (let k = 0.5; k < far; k++) for (const s of [-1, 1]) {
    g.moveTo(mid + s * k * tile, 0); g.lineTo(mid + s * k * tile, size);
    g.moveTo(0, mid + s * k * tile); g.lineTo(size, mid + s * k * tile);
  }
  g.stroke();
  drawRanges(g, foe, 0, 0, (x, y) => [mid + x * tile, mid + y * tile], 1);
  const ci = Assets.charsetIndex(charset);
  if (ci >= 0) {
    const w = Math.max(38, tile * 1.15);
    g.drawImage(fitPicture(Assets.charFrameCanvas(ci, 2, 1), Math.round(w), Math.round(w)), mid - w / 2, mid - w * 0.62);
  }
  return c;
}
