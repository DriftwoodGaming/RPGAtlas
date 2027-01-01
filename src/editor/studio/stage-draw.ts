/* RPGAtlas — src/editor/studio/stage-draw.ts
   Everything drawn over the Studio's stage: the tile under the mouse, brush and
   rectangle previews, walking / height / region tints, event pins, outlines and
   handles of selected pieces, lamps and zones.

   All of it goes through a Projector, so 3D and Flat share one set of drawings.
   In the Flat view the map canvas already shows the tile-editing marks, so only
   the piece, lamp and zone parts are drawn here.
   Copyright (C) 2026 RPGAtlas contributors — GPL-3.0-or-later (see LICENSE). */
/* eslint-disable @typescript-eslint/no-explicit-any */

import { t } from "../i18n";
import { Assets, TILE, curMap, editorState as S } from "../editor-state";
import { drawRanges, foeOfEvent } from "../foe-picture";
import { effectivePass, normRect, regionColor, zoneColor } from "../map-editor/map-render";
import { pieceBox } from "../../shared/blocks";
import { boundsOf, cellCorners } from "../../shared/build-edit";
import { drawPieceFlat, flatOrder } from "../../shared/build-flat";
import type { MapPiece, ZoneShape } from "../../shared/schema";
import { tileId } from "../../shared/tile-flags";
import { advState } from "../advanced/adv-state";
import { verticesOf } from "../advanced/adv-zone-draw";
import type { Projector } from "./projector";
import { ST } from "./studio-state";
import { dragging, gripSpots, lampSpots } from "./build-tool";
import { selected } from "./pieces";

const GOLD = "#ffd86a", BLUE = "#7ac8ff";
type P3 = [number, number, number];

function path(g: any, P: Projector, pts: P3[], close = true): boolean {
  const s = pts.map((p) => P.to(p[0], p[1], p[2]));
  if (s.some((p) => !p)) return false;
  g.beginPath();
  s.forEach((p, i) => (i ? g.lineTo(p![0], p![1]) : g.moveTo(p![0], p![1])));
  if (close) g.closePath();
  return true;
}
/** Outline of a rectangle of tiles, following the ground's height. */
function tileLoop(m: any, x1: number, y1: number, x2: number, y2: number): P3[] {
  const c = (x: number, y: number, k: number) => cellCorners(m, Math.max(0, Math.min(m.width - 1, x)), Math.max(0, Math.min(m.height - 1, y)))[k];
  const out: P3[] = [];
  for (let x = x1; x <= x2; x++) out.push([x, y1, c(x, y1, 0)], [x + 1, y1, c(x, y1, 1)]);
  for (let y = y1; y <= y2; y++) out.push([x2 + 1, y, c(x2, y, 1)], [x2 + 1, y + 1, c(x2, y, 2)]);
  for (let x = x2; x >= x1; x--) out.push([x + 1, y2 + 1, c(x, y2, 2)], [x, y2 + 1, c(x, y2, 3)]);
  for (let y = y2; y >= y1; y--) out.push([x1, y + 1, c(x1, y, 3)], [x1, y, c(x1, y, 0)]);
  return out;
}
const tileFace = (m: any, x: number, y: number): P3[] => tileLoop(m, x, y, x, y);

function boxLines(g: any, P: Projector, p: MapPiece, color: string, width: number) {
  const b = pieceBox(p);
  g.strokeStyle = color; g.lineWidth = width;
  const lines: P3[][] = [];
  if (P.flat) lines.push([[b.x, b.y, 0], [b.x + b.w, b.y, 0], [b.x + b.w, b.y + b.d, 0], [b.x, b.y + b.d, 0]]);
  else if (p.kind === "block" || p.kind === "column" || p.kind === "light") {
    const h = p.kind === "light" ? 0.75 : b.h;
    const ring = (z: number): P3[] => [[b.x, b.y, z], [b.x + b.w, b.y, z], [b.x + b.w, b.y + b.d, z], [b.x, b.y + b.d, z]];
    lines.push(ring(b.z), ring(b.z + h));
    for (const [x, y] of [[b.x, b.y], [b.x + b.w, b.y], [b.x + b.w, b.y + b.d], [b.x, b.y + b.d]]) lines.push([[x, y, b.z], [x, y, b.z + h]]);
  } else {
    // Any other shape: its silhouette edges, taken from the real faces.
    const seen = new Map<string, { a: P3; b: P3; n: number[] }[]>();
    for (const q of P.shape(p)) {
      const c = [0, 1, 3, 2].map((i): P3 => [q.p[i * 3], q.p[i * 3 + 2], q.p[i * 3 + 1]]);
      const u = [c[1][0] - c[0][0], c[1][1] - c[0][1], c[1][2] - c[0][2]], v = [c[3][0] - c[0][0], c[3][1] - c[0][1], c[3][2] - c[0][2]];
      const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
      const l = Math.hypot(n[0], n[1], n[2]) || 1;
      for (let i = 0; i < 4; i++) {
        const a = c[i], d = c[(i + 1) % 4];
        if (Math.hypot(a[0] - d[0], a[1] - d[1], a[2] - d[2]) < 1e-4) continue;
        const key = [a, d].map((k) => k.map((w) => w.toFixed(3)).join()).sort().join("|");
        if (!seen.has(key)) seen.set(key, []);
        seen.get(key)!.push({ a, b: d, n: n.map((w) => Math.abs(w / l)) });
      }
    }
    for (const es of seen.values()) {
      const flatSeam = es.length > 1 && es.every((e) => e.n.every((w, i) => Math.abs(w - es[0].n[i]) < 0.01));
      if (!flatSeam) lines.push([es[0].a, es[0].b]);
    }
  }
  for (const l of lines) if (path(g, P, l, l.length > 2)) g.stroke();
}

function label(g: any, x: number, y: number, text: string) {
  g.font = "600 12px 'Segoe UI', sans-serif";
  g.textAlign = "left"; g.textBaseline = "middle";
  const w = g.measureText(text).width + 14;
  g.fillStyle = "rgba(16,18,28,0.88)";
  g.beginPath(); g.roundRect(x, y - 12, w, 24, 7); g.fill();
  g.fillStyle = "#fff";
  g.fillText(text, x + 7, y + 1);
}
const tidy = (n: number) => String(Math.round(n * 10) / 10);

/** Tiles the camera can see, a little generously. */
function seenCells(P: Projector, m: any, w: number, h: number) {
  let x1 = m.width, x2 = -1, y1 = m.height, y2 = -1;
  for (const [sx, sy] of [[0, 0], [w, 0], [0, h], [w, h]]) {
    const g = P.at(sx, sy, 0);
    if (!g) continue;
    x1 = Math.min(x1, Math.floor(g.x) - 1); x2 = Math.max(x2, Math.ceil(g.x) + 1);
    y1 = Math.min(y1, Math.floor(g.y) - 1); y2 = Math.max(y2, Math.ceil(g.y) + 4);
  }
  return { x1: Math.max(0, x1), x2: Math.min(m.width - 1, x2), y1: Math.max(0, y1), y2: Math.min(m.height - 1, y2) };
}

export function drawStage(g: any, P: Projector, w: number, h: number, pointer: { sx: number; sy: number } | null) {
  const m = curMap();
  if (!m) return;
  g.lineJoin = "round";
  if (!P.flat) drawTileMarks(g, P, m, w, h);
  if (S.mode === "build" || S.mode === "light") drawPieceMarks(g, P, m, pointer);
  else if (S.mode === "map" && !P.flat && ST.hover && ST.hover.piece) faceMark(g, P);
  if (P.flat) return;
  if (S.mode === "zone") {
    for (const z of m.zones || []) drawZone(g, P, m, z.shape, zoneColor(z.kind), z.id === advState.selectedZoneId, z.name || "");
    if (advState.zoneDraft) drawZone(g, P, m, advState.zoneDraft, GOLD, false, "");
  }
  if (S.mode === "map") {
    const s = advState.placingStamp, c = S.hoverCell;
    if (s && c && path(g, P, tileLoop(m, c.x, c.y, Math.min(m.width, c.x + s.w) - 1, Math.min(m.height, c.y + s.h) - 1))) {
      g.fillStyle = "rgba(255,216,106,0.2)"; g.fill();
      g.strokeStyle = GOLD; g.lineWidth = 2; g.stroke();
    }
    for (const e of advState.automapPreview || []) {
      if (!path(g, P, tileFace(m, e.x, e.y))) continue;
      g.fillStyle = e.region != null ? "rgba(210,90,220,0.35)" : "rgba(90,220,120,0.35)"; g.fill();
      if (e.tile) { const at = P.to(e.x + 0.5, e.y + 0.5, cellCorners(m, e.x, e.y)[0]); if (at) Assets.drawTile(g, tileId(e.tile), at[0] - TILE / 2, at[1] - TILE / 2); }
    }
  }
}

function drawZone(g: any, P: Projector, m: any, shape: ZoneShape, color: string, on: boolean, name: string) {
  const z = (x: number, y: number) => cellCorners(m, Math.max(0, Math.min(m.width - 1, Math.floor(x))), Math.max(0, Math.min(m.height - 1, Math.floor(y))))[0];
  // Long edges follow the hills: a point every half tile.
  const pts: P3[] = [];
  const edge = (a: { x: number; y: number }, b: { x: number; y: number }) => {
    const n = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) * 2));
    for (let i = 0; i < n; i++) { const x = a.x + ((b.x - a.x) * i) / n, y = a.y + ((b.y - a.y) * i) / n; pts.push([x, y, z(x, y)]); }
  };
  const round = (cx: number, cy: number, rx: number, ry: number) => {
    for (let i = 0; i < 40; i++) { const a = (i / 40) * Math.PI * 2, x = cx + Math.cos(a) * rx, y = cy + Math.sin(a) * ry; pts.push([x, y, z(x, y)]); }
  };
  if (shape.type === "ellipse") round(shape.cx, shape.cy, shape.rx, shape.ry);
  else if (shape.type === "point") round(shape.x + 0.5, shape.y + 0.5, 0.4, 0.4);
  else { const v = verticesOf(shape); v.forEach((a, i) => edge(a, v[(i + 1) % v.length])); }
  if (pts.length < 2 || !path(g, P, pts)) return;
  g.globalAlpha = on ? 0.3 : 0.16; g.fillStyle = color; g.fill(); g.globalAlpha = 1;
  g.strokeStyle = on ? "#fff" : color; g.lineWidth = on ? 2.5 : 1.8; g.stroke();
  if (on) for (const v of verticesOf(shape)) {
    const s = P.to(v.x, v.y, z(v.x, v.y));
    if (s) { g.fillStyle = "#fff"; g.beginPath(); g.arc(s[0], s[1], 5, 0, 7); g.fill(); }
  }
  const top = pts.map((p) => P.to(p[0], p[1], p[2])).filter(Boolean).sort((a, b) => a![1] - b![1])[0];
  if (name && top) label(g, top[0] + 6, top[1] - 14, name);
}

function drawTileMarks(g: any, P: Projector, m: any, w: number, h: number) {
  const c = seenCells(P, m, w, h);
  const many = (c.x2 - c.x1 + 1) * (c.y2 - c.y1 + 1);
  const mode = S.mode;
  if (ST.grid && many < 2600 && (mode !== "light" || dragging())) {
    g.strokeStyle = "rgba(255,255,255,0.10)"; g.lineWidth = 1;
    for (let y = c.y1; y <= c.y2; y++) for (let x = c.x1; x <= c.x2; x++) if (path(g, P, tileFace(m, x, y))) g.stroke();
  }
  if (path(g, P, [[0, 0, 0], [m.width, 0, 0], [m.width, m.height, 0], [0, m.height, 0]])) {
    g.strokeStyle = "rgba(122,200,255,0.35)"; g.lineWidth = 1.5; g.stroke();
  }
  if (mode === "pass" || mode === "height" || mode === "region") {
    g.textAlign = "center"; g.textBaseline = "middle"; g.font = "bold 13px 'Segoe UI', sans-serif";
    for (let y = c.y1; y <= c.y2; y++) {
      for (let x = c.x1; x <= c.x2; x++) {
        const i = y * m.width + x;
        let fill = "", text = "";
        if (mode === "pass") {
          const ov = (m.passOv && m.passOv[i]) || 0, ok = effectivePass(x, y);
          fill = ov === 3 ? "rgba(122,200,255,0.42)" : ok ? (ov ? "rgba(90,230,130,0.46)" : "rgba(90,220,120,0.17)") : ov ? "rgba(255,80,80,0.55)" : "rgba(255,80,80,0.27)";
          text = ov === 3 ? "⌒" : ov ? (ok ? "○" : "✕") : "";
        } else if (mode === "height") {
          const v = Number(m.heights && m.heights[i]) || 0;
          if (v) { fill = "rgba(110,160,255," + Math.min(0.14 + v * 0.08, 0.5) + ")"; text = tidy(v); }
        } else {
          const v = (m.regions && m.regions[i]) || 0;
          if (v) { fill = regionColor(v, 0.4); text = String(v); }
        }
        if (!fill || !path(g, P, tileFace(m, x, y))) continue;
        g.fillStyle = fill; g.fill();
        if (!text) continue;
        const k = cellCorners(m, x, y);
        const s = P.to(x + 0.5, y + 0.5, (k[0] + k[2]) / 2);
        if (s) { g.fillStyle = "rgba(255,255,255,0.95)"; g.fillText(text, s[0], s[1]); }
      }
    }
  }
  if (mode === "event" || mode === "start" || mode === "map") {
    for (const ev of m.events) {
      if (ST.hidden.has("e" + ev.id) || ev.x >= m.width || ev.y >= m.height) continue;
      if (!path(g, P, tileFace(m, ev.x, ev.y))) continue;
      const on = ev === S.selectedEvent, quiet = mode === "map";
      if (!quiet) { g.fillStyle = on ? "rgba(255,216,106,0.34)" : "rgba(122,200,255,0.2)"; g.fill(); }
      g.strokeStyle = on ? GOLD : quiet ? "rgba(122,200,255,0.4)" : "rgba(122,200,255,0.9)";
      g.lineWidth = on ? 2.5 : 1.5; g.stroke();
      const enemy = quiet ? null : foeOfEvent(S.proj, ev);
      if (enemy && on) drawRanges(g, enemy.foe, ev.x + 0.5, ev.y + 0.5, (x, y) => {
        const c = cellCorners(m, Math.max(0, Math.min(m.width - 1, Math.floor(x))), Math.max(0, Math.min(m.height - 1, Math.floor(y))));
        const s = P.to(x, y, (c[0] + c[2]) / 2);
        return s ? [s[0], s[1]] : null;
      }, 1);
      else if (enemy) {
        // Enemies stand out among the other events.
        const s = P.to(ev.x + 0.88, ev.y + 0.12, cellCorners(m, ev.x, ev.y)[1]);
        if (s) { g.fillStyle = "#ff7a66"; g.beginPath(); g.arc(s[0], s[1], 4, 0, 7); g.fill(); }
      }
      if (on) {
        const s = P.to(ev.x + 0.5, ev.y + 1, cellCorners(m, ev.x, ev.y)[2]);
        if (s) label(g, s[0] - 20, s[1] + 18, ev.name || t("Event {id}", { id: ev.id }));
      }
    }
  }
  const sys = S.proj.system;
  if (sys.startMapId === m.id && mode !== "height" && sys.startX < m.width && sys.startY < m.height && path(g, P, tileFace(m, sys.startX, sys.startY))) {
    g.fillStyle = "rgba(110,230,140,0.4)"; g.fill();
    g.strokeStyle = "#8af0a8"; g.lineWidth = 2; g.stroke();
    const s = P.to(sys.startX + 0.5, sys.startY + 0.5, cellCorners(m, sys.startX, sys.startY)[0]);
    if (s) { g.fillStyle = "#fff"; g.font = "bold 14px 'Segoe UI', sans-serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText("S", s[0], s[1]); }
  }
  if (mode === "map" && S.selection && path(g, P, tileLoop(m, S.selection.x1, S.selection.y1, S.selection.x2, S.selection.y2))) {
    g.fillStyle = "rgba(255,216,106,0.12)"; g.fill();
    g.strokeStyle = GOLD; g.lineWidth = 2; g.setLineDash([8, 5]); g.stroke(); g.setLineDash([]);
  }
  const hc = S.hoverCell;
  if (!hc || mode === "build" || mode === "light" || (mode === "map" && ST.hover && ST.hover.piece && !S.painting)) return;
  let r = { x1: hc.x, y1: hc.y, x2: hc.x, y2: hc.y };
  let color = "#ffffff";
  if (S.pasteMode === "tiles" && S.clipTiles) { r = { x1: hc.x, y1: hc.y, x2: hc.x + S.clipTiles.w - 1, y2: hc.y + S.clipTiles.h - 1 }; color = GOLD; }
  else if ((S.tool === "rect" || S.tool === "circle") && S.rectStart && S.painting) { r = normRect(S.rectStart, hc); color = GOLD; }
  else if (mode === "map" && (S.tool === "pen" || S.tool === "erase") && S.brushSize > 1) {
    const k = Math.floor(S.brushSize / 2);
    r = { x1: hc.x - k, y1: hc.y - k, x2: hc.x + k, y2: hc.y + k };
  }
  r = { x1: Math.max(0, r.x1), y1: Math.max(0, r.y1), x2: Math.min(m.width - 1, r.x2), y2: Math.min(m.height - 1, r.y2) };
  if (path(g, P, tileLoop(m, r.x1, r.y1, r.x2, r.y2))) {
    g.fillStyle = "rgba(255,255,255,0.10)"; g.fill();
    g.strokeStyle = color; g.lineWidth = 2; g.stroke();
  }
}

/** The square (or side) of a piece the brush is about to paint. */
function faceMark(g: any, P: Projector) {
  const hit = ST.hover;
  if (!hit || !hit.piece) return;
  if (P.flat) {
    const b = pieceBox(hit.piece);
    const pts: P3[] = ST.reach === "square"
      ? [[b.x + hit.u, b.y + hit.v, 0], [b.x + hit.u + 1, b.y + hit.v, 0], [b.x + hit.u + 1, b.y + hit.v + 1, 0], [b.x + hit.u, b.y + hit.v + 1, 0]]
      : [[b.x, b.y, 0], [b.x + b.w, b.y, 0], [b.x + b.w, b.y + b.d, 0], [b.x, b.y + b.d, 0]];
    if (path(g, P, pts)) { g.fillStyle = "rgba(255,216,106,0.25)"; g.fill(); g.strokeStyle = GOLD; g.lineWidth = 2; g.stroke(); }
    return;
  }
  const whole = S.mode === "build" ? ST.reach : "square";
  for (const q of P.shape(hit.piece)) {
    if (whole !== "all" && q.face !== hit.face) continue;
    if (whole === "square" && (q.u !== hit.u || q.v !== hit.v)) continue;
    const pts = [0, 1, 3, 2].map((i): P3 => [q.p[i * 3], q.p[i * 3 + 2], q.p[i * 3 + 1]]);
    if (!path(g, P, pts)) continue;
    g.fillStyle = "rgba(255,216,106,0.22)"; g.fill();
    if (whole === "square") { g.strokeStyle = GOLD; g.lineWidth = 2; g.stroke(); }
  }
}

function drawPieceMarks(g: any, P: Projector, m: any, pointer: { sx: number; sy: number } | null) {
  const d = dragging();
  // lamps float in the air: show each with a bulb, and its reach when chosen
  for (const l of lampSpots()) {
    const s = P.to(l.x, l.y, l.z);
    if (!s) continue;
    const on = l.piece ? ST.sel.has(l.piece.id) : l.index === ST.lamp;
    if (on || S.mode === "light") {
      const ring: P3[] = [];
      for (let a = 0; a < 40; a++) ring.push([l.x + Math.cos((a / 20) * Math.PI) * l.radius / TILE, l.y + Math.sin((a / 20) * Math.PI) * l.radius / TILE, Math.max(0, l.z - 0.75)]);
      if (path(g, P, ring)) { g.strokeStyle = l.color; g.globalAlpha = on ? 0.9 : 0.35; g.lineWidth = 1.5; g.setLineDash([5, 5]); g.stroke(); g.setLineDash([]); g.globalAlpha = 1; }
    }
    g.fillStyle = l.color; g.strokeStyle = on ? GOLD : "rgba(10,12,20,0.85)"; g.lineWidth = on ? 3 : 2;
    g.beginPath(); g.arc(s[0], s[1], 8, 0, 7); g.fill(); g.stroke();
    g.fillStyle = "rgba(255,255,255,0.85)";
    g.beginPath(); g.arc(s[0], s[1], 3.2, 0, 7); g.fill();
  }
  const hov = ST.hover && ST.hover.piece;
  if (hov && !d && !ST.armed) {
    if (ST.tool === "paint") faceMark(g, P);
    else if (!ST.sel.has(hov.id)) boxLines(g, P, hov, ST.tool === "erase" ? "#ff8080" : "rgba(255,255,255,0.75)", 1.5);
  }
  const list = selected();
  if (ST.tool !== "paint") for (const p of list) boxLines(g, P, p, p.locked ? "#b0b4c8" : GOLD, 2.2);
  if (ST.ghost) {
    if (P.flat) {
      const a = P.to(0, 0, 0)!, one = P.to(1, 0, 0)!;
      g.save();
      g.translate(a[0], a[1]); g.scale((one[0] - a[0]) / TILE, (one[0] - a[0]) / TILE);
      g.globalAlpha = 0.8;
      for (const p of flatOrder(ST.ghost)) drawPieceFlat(g, p, TILE, Assets.drawTile);
      g.restore();
    }
    for (const p of ST.ghost) boxLines(g, P, p, BLUE, 2);
  }
  for (const s of gripSpots(P)) {
    const l = Math.hypot(s.axis[0], s.axis[1]) || 1, ux = s.axis[0] / l, uy = s.axis[1] / l;
    const lift = s.grip === "up";
    const near = pointer && Math.hypot(pointer.sx - s.sx, pointer.sy - s.sy) < 11;
    g.strokeStyle = "rgba(10,12,20,0.9)"; g.lineWidth = 2;
    g.fillStyle = near || (d && d.kind === "grip" && d.grip === s.grip) ? "#fff" : lift ? BLUE : GOLD;
    g.beginPath(); g.arc(s.sx, s.sy, 9, 0, 7); g.fill(); g.stroke();
    // An arrow along the way it pulls.
    g.beginPath();
    g.moveTo(s.sx - ux * 4, s.sy - uy * 4); g.lineTo(s.sx + ux * 4, s.sy + uy * 4);
    g.moveTo(s.sx + ux * 4 - (ux + uy) * 3.4, s.sy + uy * 4 - (uy - ux) * 3.4); g.lineTo(s.sx + ux * 4, s.sy + uy * 4);
    g.lineTo(s.sx + ux * 4 - (ux - uy) * 3.4, s.sy + uy * 4 - (uy + ux) * 3.4);
    g.stroke();
  }
  const about = ST.ghost && ST.ghost.length ? ST.ghost : d && (d.kind === "grip" || d.kind === "move") ? list : null;
  if (about && about.length && pointer) {
    const b = boundsOf(about);
    label(g, pointer.sx + 18, pointer.sy - 20, tidy(b.x2 - b.x) + " × " + tidy(b.y2 - b.y) + " × " + tidy(b.z2 - b.z) + (b.z ? "   ↑ " + tidy(b.z) : ""));
  }
  if (d && d.kind === "box") {
    const r = normRect({ x: d.x, y: d.y }, { x: d.cx, y: d.cy });
    if ((r.x1 !== r.x2 || r.y1 !== r.y2) && path(g, P, tileLoop(m, Math.max(0, r.x1), Math.max(0, r.y1), Math.min(m.width - 1, r.x2), Math.min(m.height - 1, r.y2)))) {
      g.fillStyle = "rgba(122,200,255,0.16)"; g.fill();
      g.strokeStyle = BLUE; g.lineWidth = 2; g.setLineDash([7, 5]); g.stroke(); g.setLineDash([]);
    }
  }

}
