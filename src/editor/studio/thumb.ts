/* RPGAtlas — src/editor/studio/thumb.ts
   Little pictures of 3D pieces for the Library, drawn on a plain 2D canvas.

   A slanted view from the front and above: x runs right, height runs up, depth
   runs up and to the right. Every square is a parallelogram there, so the tile
   art lands on it with one canvas transform; far squares are painted first.
   Copyright (C) 2026 RPGAtlas contributors — GPL-3.0-or-later (see LICENSE). */
/* eslint-disable @typescript-eslint/no-explicit-any */

import { Assets, TILE } from "../editor-state";
import { h } from "../dom";
import { buildQuads } from "../../shared/build-mesh";
import { drawLayerCell } from "../../shared/autotile-draw";
import type { MapPiece } from "../../shared/schema";

const DX = 0.28, DY = -0.52; // where one tile of depth (northwards) goes

export function pieceThumb(pieces: MapPiece[], size: number): HTMLCanvasElement {
  const r = Math.min(2, window.devicePixelRatio || 1);
  const c = h("canvas", { class: "piece-thumb", style: `width:${size}px;height:${size}px` }) as HTMLCanvasElement;
  c.width = c.height = Math.round(size * r);
  const g: any = c.getContext("2d");
  g.imageSmoothingEnabled = true;
  if (pieces.every((p) => p.kind === "light")) { bulb(g, c.width, (pieces[0].light && pieces[0].light.color) || "#ffcc88"); return c; }
  const flat = (x: number, y: number, z: number) => [x - z * DX, -y - z * DY];
  const quads = buildQuads(pieces).filter((q) => q.face !== "n" && q.face !== "w");
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  const items = quads.map((q) => {
    const P = [0, 1, 2, 3].map((i) => flat(q.p[i * 3], q.p[i * 3 + 1], q.p[i * 3 + 2]));
    for (const [x, y] of P) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
    const mid = (k: number) => (q.p[k] + q.p[3 + k] + q.p[6 + k] + q.p[9 + k]) / 4;
    return { q, P, far: mid(2) + mid(1) * 0.6 + (q.face === "e" ? 0.01 : 0) };
  }).sort((a, b) => a.far - b.far);
  const pad = c.width * 0.07, k = Math.min((c.width - 2 * pad) / (x1 - x0), (c.height - 2 * pad) / (y1 - y0), c.width * 0.62);
  const ox = (c.width - (x1 - x0) * k) / 2 - x0 * k, oy = (c.height - (y1 - y0) * k) / 2 - y0 * k;
  for (const { q, P } of items) {
    const pic = tilePicture(q.ref.id, q.ref.over);
    // Texture corners A, B, C → screen; D follows because it is a parallelogram.
    const [ta, tb, tc] = [0, 1, 2].map((i) => [q.t[i * 2] * TILE, q.t[i * 2 + 1] * TILE]);
    const [a, b, d] = [P[0], P[1], P[2]].map(([x, y]) => [x * k + ox, y * k + oy]);
    const det = (tb[0] - ta[0]) * (tc[1] - ta[1]) - (tc[0] - ta[0]) * (tb[1] - ta[1]);
    if (Math.abs(det) < 1e-6) continue;
    const solve = (i: number) => {
      const m = ((b[i] - a[i]) * (tc[1] - ta[1]) - (d[i] - a[i]) * (tb[1] - ta[1])) / det;
      const n = ((d[i] - a[i]) * (tb[0] - ta[0]) - (b[i] - a[i]) * (tc[0] - ta[0])) / det;
      return [m, n, a[i] - m * ta[0] - n * ta[1]];
    };
    const X = solve(0), Y = solve(1);
    g.save();
    g.beginPath();
    [0, 1, 3, 2].forEach((i, n) => {
      const x = P[i][0] * k + ox, y = P[i][1] * k + oy;
      if (n) g.lineTo(x, y); else g.moveTo(x, y);
    });
    g.closePath(); g.clip();
    g.setTransform(X[0], Y[0], X[1], Y[1], X[2], Y[2]);
    g.drawImage(pic, 0, 0);
    if (q.tint < 1 && q.ref.solid) { g.fillStyle = `rgba(10,12,24,${(1 - q.tint) * 0.8})`; g.fillRect(-1, -1, TILE + 2, TILE + 2); }
    g.restore();
  }
  return c;
}

const pics = new Map<string, HTMLCanvasElement>();
function tilePicture(id: number, over: number): HTMLCanvasElement {
  const key = id + "/" + over;
  let c = pics.get(key);
  if (c) return c;
  c = document.createElement("canvas");
  c.width = c.height = TILE;
  const g = c.getContext("2d")!;
  for (const t of [id, over]) if (t) drawLayerCell(g, [t], 1, 1, 0, 0, 0, 0, TILE, Assets.drawTile);
  if (pics.size > 800) pics.clear();
  pics.set(key, c);
  return c;
}
/** Imported pictures arrive late, and can be replaced: draw them afresh. */
export function dropPictures() { pics.clear(); }

function bulb(g: any, s: number, color: string) {
  const m = s / 2, f = g.createRadialGradient(m, m, 0, m, m, s * 0.46);
  f.addColorStop(0, "#fff"); f.addColorStop(0.18, color); f.addColorStop(1, color + "00");
  g.fillStyle = f;
  g.fillRect(0, 0, s, s);
}
