/* RPGAtlas — src/editor/studio/picture-grid.ts
   A scrolling grid of tile pictures that only draws the rows in view, so a
   library of thousands of imported tiles stays quick. Mouse and arrow keys.
   Copyright (C) 2026 RPGAtlas contributors — GPL-3.0-or-later (see LICENSE). */
/* eslint-disable @typescript-eslint/no-explicit-any */

import { Assets } from "../editor-state";
import { h } from "../dom";

export interface GridCell { id: number; name: string }
const CELL = 52;

/** Fill `body` (a scrolling box) with `cells`. Returns the redraw function. */
export function pictureGrid(
  body: HTMLElement, label: string, cells: GridCell[], isOn: (c: GridCell) => boolean, choose: (c: GridCell) => void,
): () => void {
  const canvas = h("canvas", { class: "lib-grid", tabindex: "0", role: "listbox", "aria-label": label }) as HTMLCanvasElement;
  const spacer = h("div", { class: "lib-spacer" });
  const cols = () => Math.max(1, Math.floor((body.clientWidth - 12) / CELL));
  const draw = () => {
    if (!body.clientWidth) return;
    const n = cols(), rows = Math.ceil(cells.length / n);
    spacer.style.height = Math.max(0, rows * CELL + 8 - body.clientHeight) + "px";
    const r = window.devicePixelRatio || 1, w = body.clientWidth, hh = body.clientHeight;
    if (canvas.width !== Math.round(w * r) || canvas.height !== Math.round(hh * r)) {
      canvas.width = Math.round(w * r); canvas.height = Math.round(hh * r);
      canvas.style.width = w + "px"; canvas.style.height = hh + "px";
    }
    const g: any = canvas.getContext("2d");
    g.setTransform(r, 0, 0, r, 0, 0);
    g.clearRect(0, 0, w, hh);
    const top = body.scrollTop;
    for (let row = Math.floor(top / CELL); row * CELL < top + hh && row < rows; row++) {
      for (let c = 0; c < n; c++) {
        const cell = cells[row * n + c];
        if (!cell) break;
        const x = 6 + c * CELL, y = 4 + row * CELL - top, on = isOn(cell);
        g.fillStyle = on ? "rgba(255,216,106,0.22)" : "rgba(255,255,255,0.035)";
        g.beginPath(); g.roundRect(x, y, CELL - 4, CELL - 4, 6); g.fill();
        if (cell.id) Assets.drawTile(g, cell.id, x, y);
        else { g.strokeStyle = "#8a8da4"; g.lineWidth = 2; g.beginPath(); g.moveTo(x + 14, y + 34); g.lineTo(x + 34, y + 14); g.stroke(); }
        if (on) { g.strokeStyle = "#ffd86a"; g.lineWidth = 2.5; g.beginPath(); g.roundRect(x + 1, y + 1, CELL - 6, CELL - 6, 6); g.stroke(); }
      }
    }
  };
  const under = (e: MouseEvent): GridCell | null => {
    const r = body.getBoundingClientRect(), n = cols();
    const x = Math.floor((e.clientX - r.left - 6) / CELL), y = Math.floor((e.clientY - r.top + body.scrollTop - 4) / CELL);
    return x >= 0 && x < n && y >= 0 ? cells[y * n + x] || null : null;
  };
  canvas.addEventListener("mousedown", (e) => { const c = under(e); if (c && e.button === 0) { choose(c); draw(); } });
  canvas.addEventListener("mousemove", (e) => {
    const c = under(e), name = c ? c.name : "";
    if (canvas.title !== name) canvas.title = name;
  });
  canvas.addEventListener("keydown", (e) => {
    const step = ({ ArrowLeft: -1, ArrowRight: 1, ArrowUp: -cols(), ArrowDown: cols() } as any)[e.key];
    if (!step || !cells.length) return;
    e.preventDefault(); e.stopPropagation();
    const at = cells.findIndex(isOn);
    const next = Math.max(0, Math.min(cells.length - 1, at < 0 ? 0 : at + step));
    choose(cells[next]);
    const y = Math.floor(next / cols()) * CELL;
    if (y < body.scrollTop) body.scrollTop = y;
    else if (y + CELL > body.scrollTop + body.clientHeight) body.scrollTop = y + CELL - body.clientHeight + 6;
    draw();
  });
  body.append(canvas, spacer);
  draw();
  return draw;
}
