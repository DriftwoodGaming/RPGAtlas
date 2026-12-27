/* RPGAtlas — src/shared/effects-aid.ts
   Painted battle effects, part 4: help and protection, ailments, feelings and small
   things for the map, and "Flying pictures", which throws any picture about.
   Each effect is a pure function of time, see battle-effects.ts.
   Copyright (C) 2026 RPGAtlas contributors — GPL-3.0-or-later (see LICENSE). */

import { picture } from "./effect-art.js";
import {
  TAU, cracks, crescent, each, flame, glow, impact, jagged, light, mix, out, part, pillar, pool, puffs, ring, shade, shape, sideOf, sigil, sparks, streak, swell, twinkle,
  type Effect, type G, type Shot,
} from "./effect-brushes.js";

const AID = "Help and protection", ILL = "Ailments", LIFE = "Feelings and the map";
const headOf = (o: Shot) => o.foot - Math.max(o.h, 70 * o.s);

// ---------- help ----------

/** Arrows streaming up (or down) through an aura: a stat rises or falls. */
const stat = (key: "up" | "down") => (g: G, o: Shot): void => {
  const rise = key === "up", a = swell(o.p, 0.14, 0.26), up = Math.max(o.h, 80 * o.s) * 1.25;
  if (!rise) { light(g, false); glow(g, o.x, o.y, 104 * o.s, "#0c0a24", a * 0.7); }
  light(g); pool(g, o, 96, o.color, a);
  for (let i = 0; i < 26; i++) { const t = (o.p * (1.5 + o.R(i) * 0.5) + o.R(i + 30)) % 1, k = rise ? t : 1 - t, x = o.x + (o.R(i + 60) - 0.5) * 104 * o.s, y = o.foot - k * up; streak(g, x, y + (rise ? 40 : -40) * o.s, x, y, 5 * o.s, i % 3 ? o.color : "#ffffff", a * swell(t) * 0.8); }
  for (let i = 0; i < 3; i++) { const t = part(o.p, 0.06 + i * 0.17, 0.5 + i * 0.17), k = rise ? t : 1 - t; if (t > 0 && t < 1) ring(g, o.x, o.foot - k * up, 56 * o.s, 17 * o.s, 5 * o.s, i % 2 ? "#ffffff" : o.color, swell(t)); }
  light(g, false);
  each(o, 7, 0.5, 0.42, (i, t) => picture(g, key, o.x + ((i % 3) - 1) * 40 * o.s + (o.R(i + 90) - 0.5) * 12 * o.s, o.foot - (rise ? out(t) : 1 - out(t)) * up * 0.95, (34 + o.R(i) * 12) * o.s, { a: swell(t, 0.15, 0.35), tint: o.color }), 5, 0.06);
  light(g); if (rise) impact(g, o, part(o.p, 0.5, 0.86), o.color, 62);
};
function guard(g: G, o: Shot): void {
  const inn = part(o.p, 0.04, 0.26), k = 1 - Math.pow(1 - inn, 3), a = 1 - part(o.p, 0.72, 0.96), size = mix(210, 112, k) * o.s, tint = o.color === "#6aa8ff" ? undefined : o.color;
  light(g); glow(g, o.x, o.y, 96 * o.s, o.color, a * inn * 0.6);
  for (let i = 0; i < 3; i++) { const t = part(o.p, 0.24 + i * 0.1, 0.66 + i * 0.1); if (t > 0 && t < 1) ring(g, o.x, o.y, (50 + 60 * out(t)) * o.s, (56 + 66 * out(t)) * o.s, 5 * o.s * (1 - t), i % 2 ? "#ffffff" : o.color, 1 - t); }
  light(g, false); picture(g, "shield", o.x, o.y, size, { a: a * inn, tint });
  const shine = part(o.p, 0.34, 0.58);
  light(g); if (shine > 0 && shine < 1) { const x = o.x + mix(-44, 44, shine) * o.s; streak(g, x - 16 * o.s, o.y + 46 * o.s, x + 16 * o.s, o.y - 46 * o.s, 18 * o.s, "#ffffff", swell(shine) * 0.8); }
  twinkle(g, o.x + 34 * o.s, o.y - 40 * o.s, 38 * o.s * swell(part(o.p, 0.46, 0.76), 0.3, 0.6), "#ffffff", 1, 0.2);
  impact(g, o, part(o.p, 0.24, 0.5), o.color, 64);
}
function barrier(g: G, o: Shot): void { // a dome of six-sided plates
  const a = swell(o.p, 0.1, 0.25), R = Math.max(o.w * 0.8, o.h * 0.72, 66 * o.s), cy = o.foot - R * 0.62, sweep = o.p * 2.6;
  light(g); glow(g, o.x, cy, R * 1.3, o.color, a * 0.4); sigil(g, o.x, o.foot, R * 1.06 * out(part(o.p, 0, 0.24)), o.p * 2, o.color, a);
  const r = R / 3.3;
  for (let row = -4; row <= 4; row++) for (let col = -4; col <= 4; col++) {
    const x = (col + (row & 1 ? 0.5 : 0)) * r * 1.75, y = row * r * 1.5, d = Math.hypot(x, y) / R; if (d > 1.02) continue;
    const bulge = 1 + 0.12 * (1 - d * d), lit = Math.max(0, 1 - Math.abs(sweep - 0.6 - (y / R + 1) * 0.6) * 2.6), born = part(o.p, d * 0.18, d * 0.18 + 0.12), al = a * born * (0.16 + d * 0.3 + lit * 0.6), pts: number[][] = [];
    for (let i = 0; i < 6; i++) { const q = (i * TAU) / 6 + Math.PI / 6; pts.push([o.x + (x + Math.cos(q) * r * 0.94) * bulge, cy + (y + Math.sin(q) * r * 0.94) * bulge]); }
    shape(g, pts, o.color, al * 0.5); g.globalAlpha = Math.min(1, al * 1.4); g.strokeStyle = lit > 0.4 ? "#ffffff" : o.color; g.lineWidth = 2 * o.s; g.beginPath(); pts.forEach(([u, v], i) => (i ? g.lineTo(u, v) : g.moveTo(u, v))); g.closePath(); g.stroke();
  }
  ring(g, o.x, cy, R * 1.08, R * 1.08, 4 * o.s, "#ffffff", a * 0.7); glow(g, o.x - R * 0.42, cy - R * 0.5, R * 0.34, "#ffffff", a * 0.5);
  each(o, 14, 0.6, 0.3, (i, t) => { const q = o.R(i + 9) * TAU; twinkle(g, o.x + Math.cos(q) * R * 1.08, cy + Math.sin(q) * R * 1.08, 14 * o.s * swell(t), "#ffffff", 0.9, t); });
}
function cleanse(g: G, o: Shot): void {
  const a = swell(o.p, 0.14, 0.3), up = Math.max(o.h, 80 * o.s) * 1.3;
  light(g); pool(g, o, 96, o.color, a); glow(g, o.x, o.y, 74 * o.s, "#ffffff", a * 0.3);
  for (let i = 0; i < 4; i++) { const t = part(o.p, i * 0.15, i * 0.15 + 0.46); if (t <= 0 || t >= 1) continue; const y = o.foot - out(t) * up; ring(g, o.x, y, 58 * o.s, 18 * o.s, 9 * o.s, o.color, swell(t) * 0.6); ring(g, o.x, y, 58 * o.s, 18 * o.s, 3.4 * o.s, "#ffffff", swell(t)); }
  light(g, false); each(o, 12, 0.5, 0.44, (i, t) => picture(g, "bubble", o.x + (o.R(i + 9) - 0.5) * 110 * o.s + Math.sin(t * 7 + i) * 7 * o.s, o.foot - t * up, (14 + o.R(i) * 18) * o.s, { a: swell(t) }), 20);
  each(o, 14, 0.3, 0.4, (i, t) => { const q = o.R(i + 60) * TAU, d = (20 + 70 * out(t)) * o.s; glow(g, o.x + Math.cos(q) * d, o.y + Math.sin(q) * d, 11 * o.s * (1 - t), "#4a2a60", (1 - t) * 0.7); }, 60, 0.05);
  light(g); each(o, 22, 0.55, 0.36, (i, t) => twinkle(g, o.x + (o.R(i + 90) - 0.5) * 120 * o.s, o.foot - o.R(i + 120) * up, (7 + o.R(i) * 9) * o.s * swell(t), i % 2 ? "#ffffff" : o.color, 1, t), 100, 0.1);
}
function bloom(g: G, o: Shot): void { // flowers opening round the feet
  const a = swell(o.p, 0.14, 0.24), up = Math.max(o.h, 80 * o.s) * 1.2;
  light(g); pillar(g, { ...o, sky: o.foot - up * 1.3 }, 58, o.color, a * 0.5); pool(g, o, 104, o.color, a);
  light(g, false);
  for (let i = 0; i < 12; i++) { const q = (i * TAU) / 12 + 0.2, k = out(part(o.p, 0.04 + o.R(i) * 0.2, 0.3 + o.R(i) * 0.2)), x = o.x + Math.cos(q) * 70 * o.s, y = o.foot + Math.sin(q) * 23 * o.s; if (k <= 0) continue; streak(g, x, y + 6 * o.s, x, y - 26 * o.s * k, 5 * o.s, "#4a9a3c", a); picture(g, i % 3 ? "leaf" : "rose", x, y - (i % 3 ? 14 : 24) * o.s * k, (i % 3 ? 24 : 40) * o.s * k, { a, turn: i % 3 ? Math.cos(q) * 1.1 : Math.cos(q) * 0.2 }); }
  each(o, 16, 0.5, 0.44, (i, t) => picture(g, i % 2 ? "petal" : "leaf", o.x + Math.cos(t * 7 + i) * (30 + 24 * o.R(i + 9)) * o.s, o.foot - out(t) * up, 17 * o.s, { turn: t * 8 + i, a: swell(t) }), 40, 0.1);
  light(g); each(o, 20, 0.55, 0.38, (i, t) => glow(g, o.x + (o.R(i + 60) - 0.5) * 120 * o.s, o.foot - out(t) * up, (4 + o.R(i) * 5) * o.s, i % 3 ? o.color : "#ffffff", swell(t)), 90); impact(g, o, part(o.p, 0.42, 0.8), o.color, 56);
}
function mana(g: G, o: Shot): void {
  const a = swell(o.p, 0.14, 0.26), up = Math.max(o.h, 80 * o.s) * 1.2;
  light(g); pool(g, o, 92, o.color, a); sigil(g, o.x, o.foot, 66 * o.s * out(part(o.p, 0, 0.3)), -o.p * 4, o.color, a); glow(g, o.x, o.y, 70 * o.s, o.color, a * 0.4);
  for (let k = 0; k < 3; k++) for (let i = 0; i < 20; i++) { const t = part(o.p, 0.04, 0.8) * 1.4 - i * 0.02; if (t <= 0 || t >= 1) continue; const q = t * 10 + (k * TAU) / 3, r = (62 - 44 * t) * o.s; glow(g, o.x + Math.cos(q) * r, o.foot - t * up * 0.9 + Math.sin(q) * r * 0.26, (11 - i * 0.4) * o.s, i < 3 ? "#ffffff" : o.color, (1 - i / 20) * swell(t, 0.1, 0.2)); }
  light(g, false); each(o, 9, 0.44, 0.44, (i, t) => picture(g, "drop", o.x + (o.R(i + 9) - 0.5) * 104 * o.s, o.foot - out(t) * up, (20 + o.R(i) * 12) * o.s, { a: swell(t), tint: o.color === "#5a9cff" ? undefined : o.color }), 30, 0.08);
  light(g); const full = part(o.p, 0.5, 0.92); twinkle(g, o.x, o.y, 66 * o.s * swell(full, 0.3, 0.6), "#ffffff", 1, Math.PI / 4); impact(g, o, full, o.color, 62);
}
function levelup(g: G, o: Shot): void {
  const a = swell(o.p, 0.08, 0.24), k = out(part(o.p, 0.12, 0.36)), cols = ["#ff5a6a", "#ffd84a", "#6ae08a", "#5ab8ff", "#d08aff"], top = headOf(o) - 26 * o.s;
  light(g); pillar(g, o, 62 * out(part(o.p, 0, 0.18)), o.color, a); pool(g, o, 116, o.color, a);
  for (let i = 0; i < 4; i++) { const t = part(o.p, i * 0.13, i * 0.13 + 0.42); if (t > 0 && t < 1) ring(g, o.x, mix(o.foot, top, out(t)), 62 * o.s, 19 * o.s, 5 * o.s, "#fff4c8", swell(t)); }
  for (let i = 0; i < 12; i++) { const q = (i * TAU) / 12 + o.p * 1.6, len = 84 * o.s * k; shape(g, [[o.x + Math.cos(q - 0.12) * 16 * o.s, top + Math.sin(q - 0.12) * 16 * o.s], [o.x + Math.cos(q) * len, top + Math.sin(q) * len], [o.x + Math.cos(q + 0.12) * 16 * o.s, top + Math.sin(q + 0.12) * 16 * o.s]], o.color, a * 0.5); }
  light(g, false); picture(g, "star", o.x, top, 84 * o.s * k * (1 + 0.06 * Math.sin(o.p * 26)), { a, turn: Math.sin(o.p * 9) * 0.14 });
  each(o, 34, 0.3, 0.6, (i, t) => { const x = o.x + (o.R(i + 9) - 0.5) * 210 * o.s * (0.3 + out(t)) + Math.sin(t * 9 + i) * 8 * o.s, y = top - 60 * o.s * Math.sin(Math.min(1, t * 1.6) * Math.PI) + 170 * t * t * o.s, w = 5 * o.s * Math.cos(t * 16 + i), h = 7 * o.s; shape(g, [[x - w, y - h], [x + w, y - h * 0.6], [x + w, y + h], [x - w, y + h * 0.6]], cols[i % 5], 1 - part(t, 0.7, 1)); }, 50, 0.12);
  light(g); impact(g, { ...o, y: top }, part(o.p, 0.12, 0.46), o.color, 80); each(o, 18, 0.6, 0.3, (i, t) => twinkle(g, o.x + (o.R(i + 80) - 0.5) * 150 * o.s, mix(top, o.foot, o.R(i + 110)), 12 * o.s * swell(t), "#ffffff", 1, t), 130);
}
function haste(g: G, o: Shot): void {
  const a = swell(o.p, 0.12, 0.26), up = Math.max(o.h, 80 * o.s);
  light(g); pool(g, o, 92, o.color, a * 0.8);
  for (let i = 0; i < 30; i++) { const t = (o.p * (3 + o.R(i)) + o.R(i + 40)) % 1, y = o.foot - o.R(i + 80) * up * 1.1, x = o.x + mix(-130, 130, t) * o.s; streak(g, x - 74 * o.s, y, x, y, 3.4 * o.s, i % 3 ? o.color : "#ffffff", a * swell(t) * 0.9); }
  for (let i = 0; i < 6; i++) { const q = o.p * 26 + i * 1.05, k = i / 5; crescent(g, o.x, o.foot - k * up, (56 - 14 * Math.abs(k - 0.5)) * o.s, 17 * o.s, -0.1, q, q + 2.6, 8 * o.s, i % 2 ? "#ffffff" : o.color, a * 0.85); }
  light(g, false); for (const s of [-1, 1]) picture(g, "wing", o.x + s * 52 * o.s, o.foot - 24 * o.s, 46 * o.s * out(part(o.p, 0.08, 0.3)), { flip: s < 0, turn: s * Math.sin(o.p * 40) * 0.3, a: a * (1 - part(o.p, 0.7, 0.9)) });
  light(g); impact(g, o, part(o.p, 0.36, 0.72), o.color, 58);
}
function aura(g: G, o: Shot): void { // power flaring up round the body
  const a = swell(o.p, 0.14, 0.24), up = Math.max(o.h, 80 * o.s) * 1.4, deep = shade(o.color, -0.3), pale = shade(o.color, 0.6);
  cracks(g, o, out(part(o.p, 0.02, 0.3)), 66, a * 0.8, o.color);
  light(g); pool(g, o, 108, o.color, a); glow(g, o.x, o.y, 84 * o.s, o.color, a * 0.4);
  for (const [n, c, h, w, seed] of [[13, deep, 1, 62, 0], [11, o.color, 0.8, 52, 40], [7, pale, 0.5, 42, 80]] as const) for (let i = 0; i < n; i++) { const u = (i / (n - 1)) * 2 - 1, t = (o.p * 3.4 + o.R(seed + i)) % 1, x = o.x + u * w * o.s; flame(g, x, o.foot + (1 - u * u) * 8 * o.s - t * up * 0.3, 14 * o.s, up * h * (0.45 + 0.55 * Math.sin(t * Math.PI)) * (1 - u * u * 0.3), -u * 20 * o.s, c, a * Math.sin(t * Math.PI) * 0.7); }
  each(o, 24, 0.6, 0.34, (i, t) => { const x = o.x + (o.R(i + 120) - 0.5) * 140 * o.s; streak(g, x, o.foot - t * up + 26 * o.s, x, o.foot - t * up, 4 * o.s, i % 2 ? pale : o.color, swell(t)); }, 150);
  for (const d of [0.05, 0.36, 0.6]) { const t = part(o.p, d, d + 0.34); if (t > 0 && t < 1) ring(g, o.x, o.foot, 122 * out(t) * o.s, 40 * out(t) * o.s, 7 * o.s * (1 - t), pale, 1 - t); }
}
function angel(g: G, o: Shot): void {
  const a = swell(o.p, 0.12, 0.24), open = out(part(o.p, 0.12, 0.42)), beat = Math.sin(o.p * 13) * 0.12;
  light(g); pillar(g, o, 52, o.color, a * 0.6); pool(g, o, 100, o.color, a); glow(g, o.x, o.y, 104 * o.s, o.color, a * 0.5);
  light(g, false); for (const s of [-1, 1]) picture(g, "wing", o.x + s * (18 + 48 * open) * o.s, o.y - 22 * o.s, 122 * o.s * (0.3 + 0.7 * open), { flip: s < 0, turn: s * ((1 - open) * 0.9 + beat), a });
  light(g); const top = headOf(o) - 14 * o.s; ring(g, o.x, top, 25 * o.s * open, 8 * o.s * open, 5 * o.s, "#ffe48a", a); ring(g, o.x, top, 25 * o.s * open, 8 * o.s * open, 2 * o.s, "#ffffff", a);
  light(g, false); each(o, 12, 0.5, 0.46, (i, t) => picture(g, "feather", o.x + (o.R(i + 9) - 0.5) * 180 * o.s + Math.sin(t * 7 + i) * 14 * o.s, o.y - 70 * o.s + t * 130 * o.s, 25 * o.s, { a: swell(t), turn: 0.7 + Math.sin(t * 7 + i) * 0.8 }), 30, 0.16);
  light(g); impact(g, o, part(o.p, 0.4, 0.78), o.color, 66);
}
function potion(g: G, o: Shot): void {
  const inn = out(part(o.p, 0, 0.16)), tip = part(o.p, 0.16, 0.34), a = 1 - part(o.p, 0.6, 0.76), px = o.x + 26 * o.s, py = o.y - 74 * o.s, turn = -tip * 1.9, tint = o.color === "#ff5a8a" ? undefined : o.color, pale = shade(o.color, 0.55);
  light(g); pool(g, o, 84, o.color, swell(part(o.p, 0.36, 1), 0.2, 0.4) * 0.9);
  each(o, 30, 0.3, 0.3, (i, t) => { const x0 = px - 26 * o.s, y0 = py + 4 * o.s, x = x0 + (o.R(i + 9) - 0.6) * 40 * t * o.s; glow(g, x, mix(y0, o.foot - 20 * o.s, t * t), (5 + o.R(i) * 5) * o.s, i % 3 ? o.color : pale, 1 - t * 0.5); }, 0, 0.28);
  light(g, false); picture(g, "potion", px, py, 58 * o.s * inn, { turn, a, tint });
  light(g);
  for (let k = 0; k < 2; k++) for (let i = 0; i < 18; i++) { const t = part(o.p, 0.4, 1) * 1.3 - i * 0.022; if (t <= 0 || t >= 1) continue; const q = t * 9 + k * Math.PI; glow(g, o.x + Math.cos(q) * 40 * o.s, o.foot - t * Math.max(o.h, 80 * o.s) * 1.1 + Math.sin(q) * 10 * o.s, (9 - i * 0.36) * o.s, i < 3 ? "#ffffff" : o.color, (1 - i / 18) * swell(t, 0.1, 0.25)); }
  each(o, 16, 0.3, 0.3, (i, t) => twinkle(g, o.x + (o.R(i + 60) - 0.5) * 100 * o.s, o.foot - o.R(i + 90) * 100 * o.s, 12 * o.s * swell(t), i % 2 ? "#ffffff" : pale, 1, t), 40, 0.38); impact(g, o, part(o.p, 0.46, 0.8), o.color, 52);
}

// ---------- ailments ----------

/** Something circling over the target's head. */
const dizzy = (keys: string[], size: number, sparky: boolean) => (g: G, o: Shot): void => {
  const a = swell(o.p, 0.14, 0.22), y0 = headOf(o) - 4 * o.s, n = 6;
  light(g); glow(g, o.x, y0, 62 * o.s, o.color, a * 0.45, 26 * o.s);
  if (sparky) { const tick = o.calm ? 0 : Math.floor(o.p * 16); for (let i = 0; i < 4; i++) { const x = o.x + (o.R(tick * 5 + i) - 0.5) * 80 * o.s, y = o.y + (o.R(tick * 5 + i + 9) - 0.5) * 90 * o.s; jagged(g, { ...o, s: o.s * 0.5 }, x, y, x + (o.R(tick + i + 40) - 0.5) * 70 * o.s, y + (o.R(tick + i + 44) - 0.5) * 70 * o.s, 2.4, o.color, a * 0.9, tick * 13 + i * 30); } }
  for (const front of [false, true]) { light(g); crescent(g, o.x, y0, 52 * o.s, 16 * o.s, 0, front ? 0 : Math.PI, front ? Math.PI : TAU, 3.4 * o.s, "#ffffff", a * 0.6); light(g, false); for (let i = 0; i < n; i++) { const q = (i * TAU) / n + o.p * 9, z = Math.sin(q); if ((z > 0) !== front) continue; picture(g, keys[i % keys.length], o.x + Math.cos(q) * 52 * o.s, y0 + z * 16 * o.s + Math.sin(o.p * 14 + i) * 4 * o.s, (size + z * 5) * o.s, { a, turn: Math.sin(o.p * 8 + i) * 0.4 }); } }
  light(g); impact(g, { ...o, y: y0 }, part(o.p, 0.02, 0.34), o.color, 48); each(o, 12, 0.6, 0.3, (i, t) => twinkle(g, o.x + (o.R(i + 9) - 0.5) * 130 * o.s, y0 + (o.R(i + 40) - 0.5) * 56 * o.s, 9 * o.s * swell(t), "#ffffff", 0.9, t), 80);
};
/** Signs drifting up from the head, one after the other. */
const drifting = (keys: string[], n: number, size: number, dark: string) => (g: G, o: Shot): void => {
  const a = swell(o.p, 0.16, 0.28), y0 = headOf(o) + 14 * o.s;
  light(g, false); if (dark) glow(g, o.x, o.y, 98 * o.s, dark, a * 0.6);
  light(g); glow(g, o.x, y0, 60 * o.s, o.color, a * 0.5); pool(g, o, 84, o.color, a * 0.6);
  light(g, false); each(o, n, 0.52, 0.46, (i, t) => { const s = (0.55 + 0.6 * t) * size * (0.8 + o.R(i) * 0.4) * o.s, x = o.x + ((i % 3) - 1) * 32 * o.s + Math.sin(t * 6 + i * 2) * 14 * o.s, y = y0 - out(t) * 86 * o.s; light(g); glow(g, x, y, s * 0.8, o.color, swell(t) * 0.4); light(g, false); picture(g, keys[i % keys.length], x, y, s, { a: swell(t, 0.15, 0.4), turn: Math.sin(t * 6 + i) * 0.25 }); });
  light(g); each(o, 14, 0.6, 0.34, (i, t) => twinkle(g, o.x + (o.R(i + 60) - 0.5) * 130 * o.s, o.y + (o.R(i + 90) - 0.5) * 130 * o.s, 9 * o.s * swell(t), i % 2 ? "#ffffff" : o.color, 0.9, t), 30);
};
function silence(g: G, o: Shot): void {
  const a = swell(o.p, 0.1, 0.24), shut = out(part(o.p, 0.3, 0.44)), y = o.y - 18 * o.s, R = 50 * o.s;
  light(g, false); glow(g, o.x, y, 96 * o.s, "#10182c", a * 0.7);
  picture(g, "notes", o.x, y, 66 * o.s * (1 + (1 - shut) * 0.1 * Math.sin(o.p * 40)), { a: a * (1 - shut * 0.35), tint: shut > 0.5 ? "#7a8098" : undefined });
  light(g); for (let i = 0; i < 3; i++) { const t = part(o.p, i * 0.08, i * 0.08 + 0.26); if (t > 0 && t < 1) ring(g, o.x, y, (40 + 60 * t) * o.s, (40 + 60 * t) * o.s, 4 * o.s * (1 - t), "#c8e4ff", 1 - t); }
  if (shut > 0) { light(g, false); const r = R * (1 + (1 - shut) * 0.8); for (const [w, c] of [[13, "#4a0c18"], [9, o.color], [3, shade(o.color, 0.6)]] as const) { ring(g, o.x, y, r, r, w * o.s, c, a * shut); g.lineCap = "round"; g.beginPath(); g.moveTo(o.x - r * 0.7, y - r * 0.7); g.lineTo(mix(o.x - r * 0.7, o.x + r * 0.7, shut), mix(y - r * 0.7, y + r * 0.7, shut)); g.stroke(); } }
  light(g); impact(g, { ...o, y }, part(o.p, 0.4, 0.72), o.color, 64);
}
function blind(g: G, o: Shot): void {
  const a = swell(o.p, 0.12, 0.24), shut = part(o.p, 0.34, 0.56), y = o.y - 24 * o.s;
  light(g, false);
  for (let i = 0; i < 18; i++) { const q = o.R(i) * TAU + o.p * 3, d = (20 + o.R(i + 20) * 60) * o.s * (1.2 - shut * 0.5); glow(g, o.x + Math.cos(q) * d, y + Math.sin(q) * d * 0.6, (22 + o.R(i + 40) * 22) * o.s, i % 4 ? "#0c0816" : "#2c1c44", a * (0.35 + shut * 0.5)); }
  picture(g, "eye", o.x, y, 104 * o.s * out(part(o.p, 0, 0.2)), { a: a * (1 - part(o.p, 0.54, 0.66)), tall: Math.max(0.06, 1 - shut * shut) });
  light(g); const line = part(o.p, 0.5, 0.86); if (line > 0 && line < 1) for (const [w, c] of [[14, o.color], [5, "#ffffff"]] as const) streak(g, o.x - 84 * o.s * out(line), y, o.x + 84 * o.s * out(line), y, w * o.s * (1 - line), c, 1 - line); impact(g, { ...o, y }, part(o.p, 0.5, 0.82), o.color, 54);
}
function rage(g: G, o: Shot): void {
  const a = swell(o.p, 0.12, 0.22), y0 = headOf(o), beat = 1 + 0.16 * Math.max(0, Math.sin(o.p * 32));
  light(g); glow(g, o.x, o.y, 96 * o.s, o.color, a * 0.55); pool(g, o, 96, o.color, a);
  for (let i = 0; i < 11; i++) { const u = (i / 10) * 2 - 1, t = (o.p * 3 + o.R(i)) % 1; flame(g, o.x + u * 50 * o.s, o.foot, 12 * o.s, (50 + 60 * Math.sin(t * Math.PI)) * o.s * (1 - u * u * 0.3), -u * 12 * o.s, i % 2 ? shade(o.color, -0.25) : "#ff9a50", a * 0.6); }
  light(g, false); for (const s of [-1, 1]) for (let i = 0; i < 6; i++) { const t = (o.p * 2.6 + i / 6) % 1; glow(g, o.x + s * (22 + 66 * t) * o.s, y0 + 16 * o.s - t * 30 * o.s, (8 + 16 * t) * o.s, "#f4ecec", a * (1 - t) * 0.75); }
  picture(g, "anger", o.x + 32 * o.s, y0 + 4 * o.s, 54 * o.s * beat * out(part(o.p, 0.04, 0.2)), { a });
  light(g); impact(g, o, part(o.p, 0.08, 0.44), o.color, 60); sparks(g, o, part(o.p, 0.1, 0.8), 18, 84, ["#ffffff", o.color, "#ff9a50"], 8, -60);
}
function petrify(g: G, o: Shot): void {
  const up = part(o.p, 0.06, 0.52), h = Math.max(o.h, 80 * o.s) * 1.04, w = Math.max(o.w * 0.5, 34 * o.s), a = 1 - part(o.p, 0.78, 0.97), y1 = o.foot + 5 * o.s;
  light(g, false); glow(g, o.x, o.foot, 88 * o.s, "#2a2628", a * 0.6, 28 * o.s);
  for (let row = 0; row < 9; row++) for (let col = 0; col < 5; col++) {
    const t = part(up * 1.2, (row / 9) * 0.9 + o.R(row * 5 + col) * 0.1, (row / 9) * 0.9 + 0.2 + o.R(row * 5 + col) * 0.1); if (t <= 0) continue;
    const k = row / 8, half = w * Math.sqrt(Math.max(0.06, 1 - Math.pow(Math.abs(k - 0.42) / 0.68, 2.4))), x = o.x + ((col - 2) / 2) * half * 0.84, y = y1 - (k * 0.9 + 0.05) * h, r = (w * 0.34 + 4 * o.s) * out(t), n = row * 5 + col, pts: number[][] = [];
    for (let i = 0; i < 6; i++) { const q = (i * TAU) / 6 + o.R(n) * 2; pts.push([x + Math.cos(q) * r * (0.8 + o.R(n * 6 + i) * 0.4), y + Math.sin(q) * r * 0.95 * (0.8 + o.R(n * 6 + i + 7) * 0.4)]); }
    shape(g, pts, "#3a3638", a); shape(g, pts.map(([u, v]) => [mix(x, u, 0.86), mix(y, v, 0.86)]), ["#8c8684", "#9c9690", "#7c7678"][n % 3], a); shape(g, pts.map(([u, v]) => [mix(x - r * 0.24, u, 0.4), mix(y - r * 0.28, v, 0.36)]), "#c8c2b8", a * 0.9);
  }
  puffs(g, o, part(o.p, 0.1, 0.9), 10, "#a8a098", 0.6, 72, 40, o.foot, 9);
  light(g); const edge = y1 - up * h; if (up > 0 && up < 1) glow(g, o.x, edge, 70 * o.s, "#ffe8c0", 0.7, 12 * o.s);
  const shine = part(o.p, 0.54, 0.74); if (shine > 0 && shine < 1) streak(g, o.x + mix(-50, 40, shine) * o.s, y1, o.x + mix(-20, 70, shine) * o.s, y1 - h, 15 * o.s, "#ffffff", swell(shine) * 0.6); impact(g, o, part(o.p, 0.5, 0.8), "#e8dcc0", 58);
}
function webbed(g: G, o: Shot): void {
  const side = sideOf(o), a = 1 - part(o.p, 0.74, 0.97);
  [[0, 0, 0, 150], [0.13, -26, 22, 104], [0.24, 24, -30, 112]].forEach(([at, dx, dy, size], i) => {
    const t = part(o.p, at, at + 0.16), hit = part(o.p, at + 0.16, at + 0.3), x = o.x + dx * o.s + side * 150 * (1 - t) * o.s, y = o.y + dy * o.s - Math.sin(t * Math.PI) * 26 * o.s; if (t <= 0) return;
    light(g); if (t < 1) streak(g, x + side * 90 * o.s, y, x, y, 7 * o.s, "#f0f0fa", 0.8);
    light(g, false); picture(g, "web", x, y, size * o.s * (t < 1 ? 0.24 : 0.3 + 0.7 * out(hit) + 0.08 * Math.sin(hit * Math.PI)), { turn: i + (1 - t) * 5, a });
  });
  light(g, false); for (let i = 0; i < 7; i++) { const u = (i / 6) * 2 - 1, k = out(part(o.p, 0.3, 0.5)); streak(g, o.x + u * 30 * o.s, o.y, o.x + u * 86 * o.s * k, mix(o.y, o.foot + 6 * o.s, k), 3 * o.s, "#f0f0fa", a * 0.8 * k); }
  light(g); impact(g, o, part(o.p, 0.15, 0.46), "#e4e4ff", 52); each(o, 10, 0.5, 0.3, (i, t) => twinkle(g, o.x + (o.R(i + 9) - 0.5) * 120 * o.s, o.y + (o.R(i + 40) - 0.5) * 100 * o.s, 9 * o.s * swell(t), "#ffffff", 0.9, t), 20, 0.3);
}
function chained(g: G, o: Shot): void {
  const a = 1 - part(o.p, 0.74, 0.95), tint = o.color === "#a8b4d0" ? undefined : o.color, tight = 1 + 0.05 * Math.sin(part(o.p, 0.4, 0.7) * 30) * (1 - part(o.p, 0.4, 0.7));
  light(g, false); glow(g, o.x, o.y, 100 * o.s, "#0c0c1a", swell(o.p, 0.15, 0.3) * 0.6);
  [[-1, -1], [1, 1], [1, -1], [-1, 1]].forEach(([sx, sy], n) => {
    const t = out(part(o.p, 0.03 + n * 0.08, 0.2 + n * 0.08)); if (t <= 0) return; const x0 = o.x + sx * 150 * o.s, y0 = o.y + sy * 92 * o.s, x1 = o.x - sx * 66 * o.s, y1 = o.y - sy * 40 * o.s, q = Math.atan2(y1 - y0, x1 - x0), links = 10;
    for (let i = 0; i < links * t; i++) { const k = i / links; picture(g, "chain", mix(x0, x1, k) * tight + o.x * (1 - tight), mix(y0, y1, k), 32 * o.s, { turn: q + Math.PI / 2, a, tint }); }
    light(g); if (t < 1) glow(g, mix(x0, x1, t), mix(y0, y1, t), 24 * o.s, "#ffffff", 0.8); light(g, false);
  });
  light(g); impact(g, o, part(o.p, 0.4, 0.74), "#dce4ff", 66); sparks(g, o, part(o.p, 0.4, 0.86), 18, 80, ["#ffffff", "#ffe9a8", "#a8b4d0"], 11);
}
function doom(g: G, o: Shot): void { // a candle-lit countdown under a skull
  const a = swell(o.p, 0.1, 0.18), y = headOf(o) - 26 * o.s, close = part(o.p, 0.1, 0.8);
  light(g, false); glow(g, o.x, o.y, 134 * o.s, "#0a0210", a * 0.85);
  light(g); glow(g, o.x, y, 70 * o.s, o.color, a * 0.7); sigil(g, o.x, o.foot, 84 * o.s, -o.p * 3, o.color, a);
  for (let i = 0; i < 12; i++) { const q = -Math.PI / 2 + (i * TAU) / 12, lit = close * 12 <= i; const x = o.x + Math.cos(q) * 62 * o.s, yy = y + Math.sin(q) * 40 * o.s; if (lit) { flame(g, x, yy + 6 * o.s, 6 * o.s, (18 + Math.sin(o.p * 40 + i) * 3) * o.s, 0, "#ff9a50", a); glow(g, x, yy, 13 * o.s, "#ffd890", a * 0.8); } else { light(g, false); glow(g, x, yy - 6 * o.s, 9 * o.s, "#8a8090", a * 0.5); light(g); } }
  light(g, false); picture(g, "skull", o.x, y, 62 * o.s * (1 + 0.05 * Math.sin(o.p * 20)), { a });
  light(g); impact(g, o, part(o.p, 0.78, 1), o.color, 96);
}

// ---------- feelings and the map ----------

/** A sign that pops up over the head, like a thought. */
const pops = (key: string, size: number) => (g: G, o: Shot): void => {
  const t = part(o.p, 0, 0.26), k = 1 - Math.pow(1 - t, 3) * Math.cos(t * 9), a = 1 - part(o.p, 0.76, 0.98), y = headOf(o) - 30 * o.s - Math.abs(Math.sin(part(o.p, 0.26, 0.6) * Math.PI)) * 9 * o.s;
  light(g); glow(g, o.x, y, 52 * o.s, o.color, a * 0.5 * t);
  for (let i = 0; i < 8; i++) { const u = part(o.p, 0.04, 0.4), q = (i * TAU) / 8 + 0.2, d = (28 + 34 * out(u)) * o.s; if (u > 0 && u < 1) streak(g, o.x + Math.cos(q) * d, y + Math.sin(q) * d, o.x + Math.cos(q) * (d + 20 * o.s), y + Math.sin(q) * (d + 20 * o.s), 6 * o.s * (1 - u), o.color, 1 - u); }
  light(g, false); picture(g, key, o.x, y, size * o.s * Math.max(0, k), { a, turn: Math.sin(o.p * 20) * 0.08 * (1 - part(o.p, 0.3, 0.6)) });
};
function fireworks(g: G, o: Shot): void {
  const cols = ["#ff6a7a", "#ffd84a", "#6ae09a", "#6ab8ff", "#e08aff"], top = headOf(o);
  light(g);
  for (let i = 0; i < 6; i++) {
    const t0 = i * 0.11, up = part(o.p, t0, t0 + 0.16), t = part(o.p, t0 + 0.16, t0 + 0.45), x = o.x + [-10, 66, -74, 30, -40, 80][i] * o.s, y = top - [66, 34, 28, 94, 76, 70][i] * o.s, c = cols[i % 5];
    if (up > 0 && up < 1) { const yy = mix(o.foot, y, out(up)); streak(g, x, yy + 46 * o.s, x, yy, 5 * o.s, "#ffe9a8", 1); glow(g, x, yy, 9 * o.s, "#ffffff", 1); }
    if (t <= 0 || t >= 1) continue;
    glow(g, x, y, 60 * o.s, c, 1 - part(t, 0, 0.5));
    for (let ringNo = 0; ringNo < 2; ringNo++) for (let k = 0; k < 18; k++) { const q = (k * TAU) / 18 + ringNo * 0.17, d = (ringNo ? 32 : 62) * out(t) * o.s, d0 = (ringNo ? 32 : 62) * out(Math.max(0, t - 0.16)) * o.s, fall = 26 * t * t * o.s; streak(g, x + Math.cos(q) * d0, y + Math.sin(q) * d0 + fall * 0.7, x + Math.cos(q) * d, y + Math.sin(q) * d + fall, 4 * o.s, ringNo ? "#ffffff" : c, 1 - t * t); if (k % 3 === 0) twinkle(g, x + Math.cos(q) * d, y + Math.sin(q) * d + fall, 7 * o.s, "#ffffff", 1 - t, t * 5); }
  }
}
function confetti(g: G, o: Shot): void {
  const cols = ["#ff5a6a", "#ffd84a", "#6ae08a", "#5ab8ff", "#d08aff", "#ff9a40"];
  light(g); for (const s of [-1, 1]) { const x = o.x + s * 70 * o.s, t = part(o.p, 0, 0.2); if (t < 1) { glow(g, x, o.foot - 10 * o.s, 46 * o.s, "#ffe9a8", 1 - t); for (let i = 0; i < 6; i++) { const q = -Math.PI / 2 - s * 0.35 + (i - 2.5) * 0.16; streak(g, x, o.foot - 10 * o.s, x + Math.cos(q) * 110 * out(t) * o.s, o.foot - 10 * o.s + Math.sin(q) * 110 * out(t) * o.s, 6 * o.s, "#ffffff", (1 - t) * 0.8); } } }
  light(g, false);
  each(o, 74, 0.16, 0.82, (i, t) => { const s = i % 2 ? 1 : -1, x = o.x + s * 70 * o.s - s * (10 + o.R(i + 80) * 120) * out(t) * o.s + Math.sin(t * 10 + i) * 9 * o.s, y = o.foot - (90 + o.R(i + 160) * 110) * o.s * Math.sin(Math.min(1, t * 1.5) * Math.PI * 0.62) + 120 * t * t * o.s, q = t * 14 + i, w = 6 * o.s * Math.cos(q * 1.3), h = 4.4 * o.s, c = Math.cos(q), n = Math.sin(q); shape(g, [[-w, -h], [w, -h], [w, h], [-w, h]].map(([u, v]) => [x + u * c - v * n, y + u * n + v * c]), i % 7 ? cols[i % 6] : "#ffffff", 1 - part(t, 0.74, 1)); });
}
function coins(g: G, o: Shot): void {
  light(g); pool(g, o, 96, "#ffd84a", swell(o.p, 0.12, 0.35)); glow(g, o.x, o.foot - 20 * o.s, 80 * o.s, "#ffc840", swell(o.p, 0.1, 0.4) * 0.5);
  light(g, false); each(o, 22, 0.4, 0.5, (i, t) => { const dx = (o.R(i + 9) - 0.5) * 170 * o.s, b = t < 0.72 ? Math.sin((t / 0.72) * Math.PI) * (90 + o.R(i + 40) * 80) : Math.sin(((t - 0.72) / 0.28) * Math.PI) * 18; picture(g, "coin", o.x + dx * t, o.foot - 6 * o.s - b * o.s, (22 + o.R(i) * 10) * o.s, { wide: Math.max(0.12, Math.abs(Math.cos(t * 15 + i))), a: 1 - part(t, 0.86, 1) }); });
  light(g); each(o, 24, 0.6, 0.3, (i, t) => twinkle(g, o.x + (o.R(i + 70) - 0.5) * 170 * o.s, o.foot - o.R(i + 100) * 150 * o.s, (8 + o.R(i) * 9) * o.s * swell(t), i % 2 ? "#ffffff" : "#ffe48a", 1, t), 130); impact(g, { ...o, y: o.foot - 20 * o.s }, part(o.p, 0, 0.34), "#ffe48a", 60);
}
function sparkle(g: G, o: Shot): void {
  const a = swell(o.p, 0.2, 0.4);
  light(g); glow(g, o.x, o.y, 66 * o.s, o.color, a * 0.5); each(o, 34, 0.6, 0.38, (i, t) => { const q = o.R(i + 9) * TAU, d = (10 + o.R(i + 40) * 66) * o.s; twinkle(g, o.x + Math.cos(q) * d, o.y + Math.sin(q) * d - t * 26 * o.s, (8 + o.R(i) * 16) * o.s * swell(t, 0.4, 0.5), i % 3 ? "#ffffff" : o.color, 1, t * 0.8); });
  const big = part(o.p, 0.2, 0.7); twinkle(g, o.x, o.y, 78 * o.s * swell(big, 0.4, 0.5), "#ffffff", 1, Math.PI / 4 + big * 0.4);
}
function smoke(g: G, o: Shot): void { // gone in a puff
  light(g); glow(g, o.x, o.y, 90 * o.s, "#ffffff", 1 - part(o.p, 0, 0.16));
  light(g, false); each(o, 34, 0.1, 0.86, (i, t) => { const q = o.R(i + 9) * TAU, d = out(t) * (24 + o.R(i + 40) * 74) * o.s; glow(g, o.x + Math.cos(q) * d, o.y + 12 * o.s + Math.sin(q) * d * 0.7 - t * 34 * o.s, (24 + o.R(i + 80) * 26) * o.s * (0.5 + 0.7 * t), i % 3 ? "#e8e4ee" : shade(o.color, 0.2), (1 - t) * 0.9); });
  each(o, 12, 0.1, 0.6, (i, t) => { const q = (i * TAU) / 12, d = out(t) * 104 * o.s; picture(g, "star", o.x + Math.cos(q) * d, o.y + Math.sin(q) * d * 0.8, 17 * o.s * (1 - t), { turn: t * 6, a: 1 - t }); }, 200);
}
function splash(g: G, o: Shot): void {
  light(g); for (const d of [0, 0.14, 0.3]) { const t = part(o.p, d, d + 0.6); if (t > 0 && t < 1) ring(g, o.x, o.foot, 88 * out(t) * o.s, 28 * out(t) * o.s, 6 * o.s * (1 - t), "#c8ecff", 1 - t); }
  pool(g, o, 80, "#5ab4ff", swell(o.p, 0.1, 0.5) * 0.7);
  light(g, false); const k = Math.sin(Math.min(1, part(o.p, 0, 0.55)) * Math.PI); for (let i = 0; i < 9; i++) { const u = (i / 8) * 2 - 1, x = o.x + u * 40 * o.s; shape(g, [[x - 10 * o.s, o.foot + 4 * o.s], [x + u * 26 * o.s, o.foot - (66 - Math.abs(u) * 30) * k * o.s], [x + 10 * o.s, o.foot + 4 * o.s]], i % 2 ? "#4aa8f0" : "#9adcff", 0.8 * k); }
  each(o, 20, 0.12, 0.7, (i, t) => picture(g, "drop", o.x + (o.R(i + 9) - 0.5) * 170 * t * o.s, o.foot - (50 + o.R(i + 40) * 80) * Math.sin(t * Math.PI) * o.s, (10 + o.R(i) * 12) * o.s, { a: 1 - part(t, 0.8, 1), turn: (o.R(i + 9) - 0.5) * 3 * (t < 0.5 ? 0.4 : 1) }));
}
function warp(g: G, o: Shot): void { // here one moment, gone the next
  const inn = part(o.p, 0, 0.5), a = swell(o.p, 0.12, 0.26), w = mix(62, 5, inn * inn), up = Math.max(o.h, 80 * o.s) * 1.7;
  light(g); sigil(g, o.x, o.foot, 70 * o.s * out(part(o.p, 0, 0.2)), o.p * 8, o.color, a); pool(g, o, 100, o.color, a); pillar(g, o, inn < 1 ? w : 5 * (1 - part(o.p, 0.5, 0.8)), o.color, a * 1.2);
  for (let i = 0; i < 6; i++) { const t = (o.p * 2.4 + i / 6) % 1; ring(g, o.x, o.foot - t * up, Math.max(1, w * 0.95) * o.s, Math.max(1, w * 0.3) * o.s, 4 * o.s, i % 2 ? "#ffffff" : o.color, a * swell(t)); }
  each(o, 34, 0.5, 0.34, (i, t) => { const x = o.x + (o.R(i + 9) - 0.5) * w * 2 * o.s; streak(g, x, o.foot - t * up + 44 * o.s, x, o.foot - t * up, 4 * o.s, i % 3 ? o.color : "#ffffff", swell(t)); }); impact(g, o, part(o.p, 0.48, 0.84), o.color, 70);
}
/** Any picture, any number of them, moving in one of a few ways. */
function pictures(g: G, o: Shot): void {
  const n = o.count, key = o.of, base = 46 * o.s, up = Math.max(o.h, 80 * o.s), a = swell(o.p, 0.14, 0.24);
  light(g, false);
  if (o.motion === "circle") { for (const front of [false, true]) for (let i = 0; i < n; i++) { const q = (i * TAU) / n + o.p * 8, z = Math.sin(q); if ((z > 0) !== front) continue; picture(g, key, o.x + Math.cos(q) * 72 * o.s, o.y + z * 24 * o.s, base * (1 + z * 0.14), { a }); } }
  else if (o.motion === "pop") { const t = part(o.p, 0, 0.3), k = 1 - Math.pow(1 - t, 3) * Math.cos(t * 9); picture(g, key, o.x, o.foot - up - 30 * o.s - Math.sin(o.p * 9) * 4 * o.s, base * 1.6 * Math.max(0, k), { a: 1 - part(o.p, 0.72, 0.98), turn: Math.sin(o.p * 16) * 0.06 }); }
  else if (o.motion === "throw") { const side = sideOf(o); for (let i = 0; i < n; i++) { const s0 = (i / n) * 0.5, t = part(o.p, s0, s0 + 0.4), hit = part(o.p, s0 + 0.4, s0 + 0.52), hx = o.x + (o.R(i) - 0.5) * 34 * o.s, hy = o.y + (o.R(i + 40) - 0.5) * 50 * o.s; if (t > 0 && t < 1) picture(g, key, mix(o.x + side * Math.min(230 * o.s, Math.abs(o.to.x - o.x) || 230 * o.s), hx, t), hy - Math.sin(t * Math.PI) * 60 * o.s, base, { turn: t * 12 * -side }); light(g); if (hit > 0 && hit < 1) { glow(g, hx, hy, 34 * o.s, "#fff0b8", 1 - hit); twinkle(g, hx, hy, 34 * o.s * (1 - hit), "#ffffff", 1 - hit, i); } light(g, false); } }
  else each(o, n, o.motion === "burst" ? 0.08 : 0.5, o.motion === "burst" ? 0.86 : 0.46, (i, t) => {
    const u = o.R(i + 60) - 0.5, size = base * (0.7 + o.R(i + 30) * 0.6);
    if (o.motion === "rise") picture(g, key, o.x + u * 120 * o.s + Math.sin(t * 6 + i) * 10 * o.s, o.foot - out(t) * up * 1.4, size, { a: swell(t), turn: Math.sin(t * 5 + i) * 0.2 });
    else if (o.motion === "burst") { const q = (i * TAU) / n + o.R(i) * 0.5, d = out(t) * 116 * o.s; picture(g, key, o.x + Math.cos(q) * d, o.y + Math.sin(q) * d + 40 * t * t * o.s, size * (1 - t * 0.4), { a: 1 - part(t, 0.55, 1), turn: t * 7 + i }); }
    else picture(g, key, o.x + u * 150 * o.s, mix(o.y - 150 * o.s, o.foot - size * 0.3, Math.min(1, t * t * 1.3)), size, { a: swell(t, 0.12, 0.25), turn: u * 0.8 });
  });
}

export const HELP: Record<string, Effect> = {
  statup: { name: "Power up", group: AID, ms: 1300, hit: 0.5, color: "#ff9a40", draw: stat("up"), art: ["up"] },
  statdown: { name: "Power down", group: AID, ms: 1300, hit: 0.5, color: "#7a88f0", draw: stat("down"), art: ["down"] },
  guard: { name: "Shield", group: AID, ms: 1200, hit: 0.26, color: "#6aa8ff", draw: guard, art: ["shield"] },
  barrier: { name: "Barrier dome", group: AID, ms: 1500, hit: 0.3, color: "#6ae0ff", draw: barrier },
  cleanse: { name: "Cleansing", group: AID, ms: 1400, hit: 0.44, color: "#a8f0ff", draw: cleanse, art: ["bubble"] },
  bloom: { name: "Blooming flowers", group: AID, ms: 1500, hit: 0.44, color: "#8af07c", draw: bloom, art: ["leaf", "rose", "petal"] },
  mana: { name: "Magic restored", group: AID, ms: 1450, hit: 0.52, color: "#5a9cff", draw: mana, art: ["drop"] },
  potion: { name: "Potion", group: AID, ms: 1500, hit: 0.48, color: "#ff5a8a", draw: potion, art: ["potion"] },
  angel: { name: "Angel wings", group: AID, ms: 1700, hit: 0.42, color: "#fff0b0", draw: angel, art: ["wing", "feather"] },
  haste: { name: "Haste", group: AID, ms: 1150, hit: 0.38, color: "#8affc8", draw: haste, art: ["wing"] },
  aura: { name: "Flaring aura", group: AID, ms: 1500, hit: 0.36, color: "#ffc040", draw: aura },
  levelup: { name: "Level up", group: AID, ms: 1900, hit: 0.14, color: "#ffd84a", draw: levelup, art: ["star"] },
  drowsy: { name: "Sleep", group: ILL, ms: 1600, hit: 0.3, color: "#8ab4f8", draw: drifting(["sleep"], 7, 46, "#0c1234"), art: ["sleep"] },
  confusion: { name: "Confusion", group: ILL, ms: 1500, hit: 0.12, color: "#ffd84a", draw: dizzy(["star", "question"], 28, false), art: ["star", "question"] },
  stun: { name: "Stunned", group: ILL, ms: 1400, hit: 0.1, color: "#ffe85a", draw: dizzy(["star"], 28, true), art: ["star"] },
  silence: { name: "Silence", group: ILL, ms: 1350, hit: 0.42, color: "#f04858", draw: silence, art: ["notes"] },
  blind: { name: "Blindness", group: ILL, ms: 1400, hit: 0.52, color: "#9a6ae0", draw: blind, art: ["eye"] },
  charm: { name: "Charm", group: ILL, ms: 1600, hit: 0.34, color: "#ff8ac0", draw: drifting(["heart", "heart", "butterfly"], 10, 44, ""), art: ["heart", "butterfly"] },
  heartbreak: { name: "Broken heart", group: ILL, ms: 1400, hit: 0.3, color: "#c04a80", draw: drifting(["heartbreak"], 5, 50, "#1a0818"), art: ["heartbreak"] },
  rage: { name: "Rage", group: ILL, ms: 1350, hit: 0.14, color: "#ff4a38", draw: rage, art: ["anger"] },
  petrify: { name: "Turned to stone", group: ILL, ms: 1700, hit: 0.52, color: "#b0a8a0", draw: petrify },
  webbed: { name: "Spider webs", group: ILL, ms: 1350, hit: 0.18, color: "#e4e4ff", draw: webbed, art: ["web"] },
  chained: { name: "Chains", group: ILL, ms: 1350, hit: 0.42, color: "#a8b4d0", draw: chained, art: ["chain"] },
  doom: { name: "Doom", group: ILL, ms: 1900, hit: 0.8, color: "#c04ae0", draw: doom, art: ["skull"] },
  surprise: { name: "Surprise!", group: LIFE, ms: 950, hit: 0.1, color: "#ff8a6a", draw: pops("alert", 62), art: ["alert"] },
  wonder: { name: "Question", group: LIFE, ms: 1100, hit: 0.1, color: "#7ab8ff", draw: pops("question", 62), art: ["question"] },
  music: { name: "Music", group: LIFE, ms: 1700, hit: 0.3, color: "#8ad8ff", draw: drifting(["note", "notes"], 9, 44, ""), art: ["note", "notes"] },
  fireworks: { name: "Fireworks", group: LIFE, ms: 2100, hit: 0.1, color: "#ffd84a", draw: fireworks },
  confetti: { name: "Confetti", group: LIFE, ms: 1900, hit: 0.1, color: "#ffd84a", draw: confetti },
  coins: { name: "Shower of coins", group: LIFE, ms: 1500, hit: 0.1, color: "#ffd84a", draw: coins, art: ["coin"] },
  sparkle: { name: "Sparkles", group: LIFE, ms: 1200, hit: 0.3, color: "#ffe48a", draw: sparkle },
  smoke: { name: "Puff of smoke", group: LIFE, ms: 1100, hit: 0.1, color: "#b8b4c8", draw: smoke, art: ["star"] },
  splash: { name: "Splash", group: LIFE, ms: 950, hit: 0.1, color: "#5ab4ff", draw: splash, art: ["drop"] },
  warp: { name: "Teleport", group: LIFE, ms: 1300, hit: 0.5, color: "#7ad0ff", draw: warp },
  pictures: { name: "Flying pictures", group: LIFE, ms: 1400, hit: 0.4, color: "#ffffff", draw: pictures },
};
/** How "Flying pictures" can move. */
export const MOTIONS: [string, string][] = [["fall", "Fall from above"], ["rise", "Float up"], ["burst", "Burst out"], ["circle", "Circle around"], ["throw", "Thrown by the attacker"], ["pop", "Pop up, just one"]];
