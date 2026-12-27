/* RPGAtlas — src/shared/effects-magic.ts
   Painted battle effects, part 3: the elements, light and shadow, time and stars.
   Each effect is a pure function of time, see battle-effects.ts.
   Copyright (C) 2026 RPGAtlas contributors — GPL-3.0-or-later (see LICENSE). */

import { picture } from "./effect-art.js";
import {
  TAU, cracks, crescent, each, flame, glow, impact, jagged, light, mix, out, palette, part, pillar, pool, puffs, ring, rock, shade, shape, shards, sideOf, sigil, smooth, sparks, streak, swell, twinkle,
  type Effect, type G, type Shot,
} from "./effect-brushes.js";

const FIRE = "Fire", ICE = "Ice and water", SKY = "Thunder and wind", LAND = "Earth and nature", HOLY = "Light", DARK = "Shadow", STARS = "Stars, time and magic";

const FLAMES = ["#d8321a", "#ff8420", "#ffe27a"], FLAME_TONES = [-0.35, 0.1, 0.65];
const flames = (o: Shot) => palette(o.color, "#ff8a30", FLAMES, FLAME_TONES);

// ---------- fire ----------

function firepillar(g: G, o: Shot): void {
  const [deep, main, pale] = flames(o), up = out(part(o.p, 0.12, 0.34)), a = swell(o.p, 0.12, 0.28), tall = Math.min(o.foot - o.sky, 330 * o.s);
  cracks(g, o, part(o.p, 0, 0.16), 74, a, main);
  light(g);
  pool(g, o, 124, deep, a);
  for (const [w, c, k, seed] of [[46, deep, 0.85, 0], [32, main, 0.85, 40], [16, pale, 0.95, 80]] as const) {
    const l: number[][] = [], r: number[][] = [];
    for (let i = 0; i <= 16; i++) {
      const t = i / 16, y = o.foot - t * tall * up, wob = Math.sin(t * 9 - o.p * 44 + seed) * 7 * o.s * (0.3 + t), ww = w * o.s * (1.25 - 0.5 * Math.sin(t * Math.PI * 0.9)) * (1 - t * 0.35) * (0.4 + a * 0.6);
      l.push([o.x - ww + wob, y]); r.unshift([o.x + ww + wob, y]);
    }
    shape(g, l.concat(r), c, k * a * up);
  }
  for (let i = 0; i < 12; i++) { const t = (o.p * 2.4 + o.R(i)) % 1, side = i % 2 ? 1 : -1; flame(g, o.x + side * (30 + o.R(i + 9) * 20) * o.s, o.foot - t * tall * 0.8 * up, 13 * o.s, 54 * o.s * (1 - t * 0.5), side * 10 * o.s, i % 3 ? main : deep, a * (1 - t) * up); }
  each(o, 26, 0.55, 0.4, (i, t) => glow(g, o.x + (o.R(i + 330) - 0.5) * 120 * o.s + Math.sin(t * 7 + i) * 12 * o.s, o.foot - out(t) * tall * 0.9, (3 + o.R(i) * 4) * o.s, i % 3 ? main : pale, 1 - t), 60, 0.1);
  impact(g, o, part(o.p, 0.1, 0.46), main, 74);
}
function firering(g: G, o: Shot): void {
  const [deep, main, pale] = flames(o), close = part(o.p, 0.1, 0.52), r = mix(118, 26, close * close) * o.s, a = swell(o.p, 0.12, 0.22), burst = part(o.p, 0.5, 1);
  light(g);
  pool(g, o, 116, deep, a * 0.8);
  if (burst < 0.24) for (const half of [0, 1]) for (let i = 0; i < 20; i++) { // the far side first
    const q = (i * TAU) / 20 + o.p * 5; if ((Math.sin(q) > 0 ? 1 : 0) !== half) continue;
    const x = o.x + Math.cos(q) * r, y = o.foot + Math.sin(q) * r * 0.36, h = (38 + o.R(i) * 20) * o.s * (0.7 + close * 0.7), sway = Math.sin(o.p * 30 + i * 2) * 6 * o.s;
    flame(g, x, y, 15 * o.s, h, sway, deep, a * 0.9); flame(g, x, y, 10 * o.s, h * 0.72, sway * 0.7, main, a); flame(g, x, y, 5 * o.s, h * 0.42, sway * 0.4, pale, a);
  }
  if (burst > 0) {
    for (let i = 0; i < 13; i++) { const t = part(burst, 0, 0.9), u = (i / 12) * 2 - 1, h = 180 * o.s * Math.sin(Math.PI * Math.min(1, t * 0.8 + 0.16)) * (1 - u * u * 0.6) * (0.8 + o.R(i) * 0.4); for (const [k, c] of [[1, deep], [0.72, main], [0.42, pale]] as const) flame(g, o.x + u * 46 * o.s, o.foot, 20 * o.s * k, h * k, Math.sin(o.p * 30 + i) * 10 * o.s, c, (1 - t) * 0.9); }
    impact(g, o, part(o.p, 0.5, 0.86), main, 92); sparks(g, o, burst, 24, 110, [pale, main, deep], 12, -60);
  }
}
function phoenix(g: G, o: Shot): void {
  const [deep, main, pale] = flames(o), side = sideOf(o), rise = part(o.p, 0, 0.3), dive = part(o.p, 0.3, 0.46), after = part(o.p, 0.45, 1);
  light(g, false); glow(g, o.x, o.y, 130 * o.s, shade(deep, -0.7), swell(o.p, 0.2, 0.4) * 0.45);
  if (dive < 1) {
    const e = dive * dive, x = o.x + side * mix(mix(120, 96, out(rise)), 0, e) * o.s, y = o.y - mix(mix(20, 118, out(rise)), 6, e) * o.s, size = (96 + 44 * rise) * o.s, flap = 1 - 0.18 * Math.sin(o.p * 60);
    light(g);
    for (let i = 0; i < 22; i++) { const b = i / 22, u = Math.max(0, o.p - b * 0.09), d2 = part(u, 0.3, 0.46), r2 = part(u, 0, 0.3), q2 = d2 * d2; glow(g, o.x + side * mix(mix(120, 96, out(r2)), 0, q2) * o.s + (o.R(i) - 0.5) * 56 * o.s, o.y - mix(mix(20, 118, out(r2)), 6, q2) * o.s + b * 34 * o.s, 24 * o.s * (1 - b * 0.5), i % 3 ? deep : main, (1 - b) * 0.6 * part(o.p, 0, 0.08)); }
    glow(g, x, y, size * 0.8, main, 0.6);
    light(g, false); picture(g, "phoenix", x, y, size, { turn: side * e * 1.1, wide: flap, a: part(o.p, 0, 0.1), tint: main === FLAMES[1] ? undefined : main });
  }
  if (after > 0) {
    light(g);
    impact(g, o, part(o.p, 0.45, 0.8), main, 104);
    for (const s of [-1, 1]) for (let i = 0; i < 7; i++) { const t = part(after, 0, 0.85), q = -0.1 - i * 0.2, len = (150 - i * 13) * o.s * out(t); streak(g, o.x, o.y + 20 * o.s, o.x + s * Math.cos(q) * len, o.y + 20 * o.s + Math.sin(q) * len, 24 * o.s * (1 - t * 0.5), i % 2 ? main : pale, (1 - t) * 0.85); }
    for (let i = 0; i < 11; i++) { const u = (i / 10) * 2 - 1, h = 120 * o.s * Math.sin(Math.PI * Math.min(1, after * 0.8 + 0.18)) * (1 - u * u * 0.5); flame(g, o.x + u * 56 * o.s, o.foot, 17 * o.s, h, Math.sin(o.p * 30 + i) * 8 * o.s, i % 2 ? deep : main, (1 - after) * 0.9); flame(g, o.x + u * 50 * o.s, o.foot, 9 * o.s, h * 0.6, 0, pale, (1 - after) * 0.8); }
    each(o, 12, 0.2, 0.4, (i, t) => { light(g, false); picture(g, "feather", o.x + (o.R(i + 10) - 0.5) * 170 * o.s + Math.sin(t * 7 + i) * 14 * o.s, o.y - 70 * o.s + t * 120 * o.s, 26 * o.s, { turn: Math.sin(t * 7 + i), tint: main, a: swell(t) }); }, 20, 0.45);
  }
}
/** A dragon's head beside the attacker, breathing fire over the target. */
function dragonfire(g: G, o: Shot): void {
  const [deep, main, pale] = flames(o), side = sideOf(o), a = swell(o.p, 0.12, 0.16), hx = o.x + side * 128 * o.s, hy = o.y - 34 * o.s, blow = part(o.p, 0.2, 0.28) * (1 - part(o.p, 0.72, 0.84)), mx = hx - side * 48 * o.s, my = hy + 16 * o.s;
  light(g, false); glow(g, hx, hy, 92 * o.s, shade(deep, -0.75), a * 0.7);
  picture(g, "dragon", hx + side * mix(40, 0, out(part(o.p, 0, 0.18))) * o.s + Math.sin(o.p * 80) * 1.6 * blow * o.s, hy, 150 * o.s, { flip: side < 0, a, tint: main === FLAMES[1] ? undefined : main });
  light(g);
  pool(g, o, 110, deep, blow * 0.9);
  if (blow > 0) for (let i = 0; i < 46; i++) {
    const t = (o.p * 3.2 + o.R(i)) % 1, off = (o.R(i + 60) - 0.5) * 2, x = mix(mx, o.x - side * 40 * o.s, t), y = mix(my, o.y + 18 * o.s, t) + off * 40 * o.s * t, r = (8 + 32 * t) * o.s;
    glow(g, x, y, r, t < 0.3 ? pale : i % 3 ? main : deep, blow * (1 - t * t) * 0.85);
  }
  glow(g, mx, my, 24 * o.s, "#ffffff", blow * 0.9);
  for (let i = 0; i < 9; i++) { const u = (i / 8) * 2 - 1, k = part(o.p, 0.3, 0.42) * (1 - part(o.p, 0.78, 1)), h = (70 + o.R(i) * 46 + Math.sin(o.p * 36 + i * 2) * 14) * o.s * k; flame(g, o.x + u * 50 * o.s, o.foot, 15 * o.s, h, Math.sin(o.p * 26 + i) * 9 * o.s, i % 2 ? deep : main, 0.85 * k); flame(g, o.x + u * 44 * o.s, o.foot, 8 * o.s, h * 0.6, 0, pale, 0.8 * k); }
  sparks(g, o, part(o.p, 0.3, 0.7), 18, 96, [pale, main, deep], 9, -40); sparks(g, o, part(o.p, 0.55, 1), 18, 104, [pale, main, deep], 70, -40);
}
function eruption(g: G, o: Shot): void { // lava bursting out of the ground
  const [deep, main, pale] = flames(o), a = swell(o.p, 0.1, 0.25), k = part(o.p, 0.2, 0.3) * (1 - part(o.p, 0.7, 0.92));
  cracks(g, o, out(part(o.p, 0, 0.24)), 116, a, main);
  light(g); pool(g, o, 130, deep, a);
  for (let i = 0; i < 40; i++) { // gobs of lava, thrown in arcs
    const s0 = 0.18 + o.R(i) * 0.42, t = part(o.p, s0, s0 + 0.36); if (t <= 0 || t >= 1) continue;
    const dx = (o.R(i + 50) - 0.5) * 210 * o.s, x = o.x + dx * t, y = o.foot - (110 + o.R(i + 90) * 100) * o.s * Math.sin(t * Math.PI) - 4, r = (6 + o.R(i + 120) * 8) * o.s;
    glow(g, x, y, r * 2, deep, 0.8 * (1 - t)); glow(g, x, y, r, i % 3 ? main : pale, 1 - t * 0.6);
  }
  for (const [w, c, h] of [[30, deep, 150], [20, main, 130], [9, pale, 104]] as const) for (let i = -1; i <= 1; i++) flame(g, o.x + i * 22 * o.s, o.foot + 4 * o.s, w * o.s, (h - Math.abs(i) * 34) * o.s * k * (1 + 0.1 * Math.sin(o.p * 50 + i)), i * 16 * o.s, c, 0.85 * k);
  light(g, false);
  each(o, 10, 0.3, 0.45, (i, t) => rock(g, o, o.x + (o.R(i + 8) - 0.5) * 200 * o.s * t, o.foot - (80 + o.R(i + 14) * 80) * o.s * Math.sin(t * Math.PI), (5 + o.R(i) * 6) * o.s, t * 9, i * 8, 1 - part(t, 0.8, 1), "#4a3230", "#a8583a"), 200, 0.18);
  puffs(g, o, part(o.p, 0.25, 1), 10, "#4a3a38", 0.6, 90, 70, o.foot - 20 * o.s, 77);
  light(g); impact(g, o, part(o.p, 0.18, 0.5), main, 78);
}

// ---------- ice and water ----------

function blizzard(g: G, o: Shot): void {
  const a = swell(o.p, 0.14, 0.25), side = sideOf(o);
  light(g, false); glow(g, o.x, o.y, 150 * o.s, "#dcefff", a * 0.35, 110 * o.s);
  light(g); pool(g, o, 124, "#6cc4ff", a * 0.7);
  for (let i = 0; i < 34; i++) { // wind
    const t = (o.p * (1.7 + o.R(i) * 0.8) + o.R(i + 40)) % 1, x = o.x + side * mix(170, -170, t) * o.s, y = o.y + ((o.R(i + 80) - 0.5) * 210 + t * 46) * o.s, len = (40 + o.R(i) * 50) * o.s;
    streak(g, x + side * len, y - len * 0.24, x, y, (2 + o.R(i + 9) * 4) * o.s, i % 3 ? "#cfeaff" : "#ffffff", a * swell(t, 0.2, 0.3) * 0.8);
  }
  light(g, false);
  for (let i = 0; i < 24; i++) { const t = (o.p * (1.2 + o.R(i + 5) * 0.7) + o.R(i + 140)) % 1, k = 14 + o.R(i + 180) * 22; picture(g, "snowflake", o.x + side * mix(160, -160, t) * o.s, o.y + ((o.R(i + 160) - 0.5) * 200 + t * 60) * o.s + Math.sin(t * 9 + i) * 8, k * o.s, { turn: t * 6 + i, a: a * swell(t, 0.15, 0.2) }); }
  const frost = part(o.p, 0.35, 0.6) * (1 - part(o.p, 0.8, 1));
  for (let i = 0; i < 11; i++) { const u = (i / 10) * 2 - 1; shape(g, [[o.x + u * 84 * o.s - 9 * o.s, o.foot + 4 * o.s], [o.x + (u * 84 + u * 6) * o.s, o.foot - (18 + o.R(i) * 26) * frost * o.s], [o.x + u * 84 * o.s + 9 * o.s, o.foot + 4 * o.s]], i % 2 ? "#d8f4ff" : "#8fd0fa", frost * 0.95); }
  light(g); impact(g, o, part(o.p, 0.3, 0.62), "#a8e4ff", 70); impact(g, o, part(o.p, 0.55, 0.9), "#a8e4ff", 86);
}
function icicles(g: G, o: Shot): void {
  light(g); pool(g, o, 110, "#6cc4ff", swell(o.p, 0.1, 0.35) * 0.8);
  for (let i = 0; i < 8; i++) {
    const t0 = 0.04 + i * 0.062, hang = part(o.p, t0 - 0.04, t0 + 0.08), fall = part(o.p, t0 + 0.08, t0 + 0.17), broke = part(o.p, t0 + 0.17, t0 + 0.48), u = ((i * 3) % 8) / 7 * 2 - 1, x = o.x + u * 64 * o.s, size = (74 + o.R(i) * 34) * o.s, top = o.y - 118 * o.s, base = o.foot - size * 0.42;
    if (fall < 1 && hang > 0) { light(g); streak(g, x, mix(top, base, fall * fall) - 90 * o.s * fall, x, mix(top, base, fall * fall), 14 * o.s, "#a8e4ff", fall * 0.6); light(g, false); picture(g, "icicle", x, mix(top, base, fall * fall), size, { a: hang, tall: hang }); }
    if (broke > 0 && broke < 1) { light(g, false); shards(g, { ...o, x, y: o.foot - 12 * o.s }, broke, 7, 46, 46, ["#dff7ff", "#7cc4f8", "#ffffff"], i * 20, 7); light(g); glow(g, x, o.foot, 40 * o.s, "#a8e4ff", 1 - broke, 16 * o.s); }
  }
  light(g); impact(g, o, part(o.p, 0.3, 0.6), "#a8e4ff", 56);
}
/** A block of ice closing round the target, then bursting. */
function frozen(g: G, o: Shot): void {
  const grow = out(part(o.p, 0.06, 0.26)), burst = part(o.p, 0.72, 1), w = Math.max(o.w * 0.62, 44 * o.s) * grow, h = Math.max(o.h, 84 * o.s) * 1.16 * grow, y0 = o.foot + 8 * o.s;
  light(g); pool(g, o, 112, "#6cc4ff", swell(o.p, 0.1, 0.3) * 0.9);
  if (burst <= 0.02 && grow > 0.02) {
    const L = o.x - w, Rr = o.x + w, T = y0 - h, c = w * 0.34;
    light(g, false);
    shape(g, [[L, y0 - c * 0.3], [L + c * 0.4, T + c], [L + c * 1.3, T], [Rr - c * 1.1, T + c * 0.1], [Rr - c * 0.2, T + c * 1.1], [Rr, y0 - c * 0.3], [Rr - c * 0.7, y0], [L + c * 0.7, y0]], "#8fd4ff", 0.62);
    shape(g, [[L, y0 - c * 0.3], [L + c * 0.4, T + c], [L + c * 1.3, T], [L + c * 1.6, y0]], "#e4f8ff", 0.6); shape(g, [[Rr, y0 - c * 0.3], [Rr - c * 0.2, T + c * 1.1], [Rr - c * 1.1, T + c * 0.1], [Rr - c * 1.3, y0]], "#4a98e4", 0.5);
    light(g);
    const shine = part(o.p, 0.34, 0.6); if (shine > 0 && shine < 1) streak(g, mix(L, Rr, shine) - 20 * o.s, y0 - 4, mix(L, Rr, shine) + 26 * o.s, T + 6, 20 * o.s, "#ffffff", swell(shine) * 0.9);
    for (let i = 0; i < 6; i++) twinkle(g, o.x + (o.R(i) - 0.5) * w * 1.8, y0 - o.R(i + 9) * h, 14 * o.s * swell((o.p * 2.4 + o.R(i + 20)) % 1), "#ffffff", 0.9);
    const crack = part(o.p, 0.6, 0.72); if (crack > 0) jagged(g, { ...o, s: o.s * 0.6 }, o.x - w * 0.5, T + h * 0.1, mix(o.x - w * 0.5, o.x + w * 0.4, crack), mix(T + h * 0.1, y0 - h * 0.1, crack), 1.6, "#ffffff", 0.9, 9);
  }
  light(g, false); shards(g, o, burst, 34, 128, 66, ["#dff7ff", "#7cc4f8", "#ffffff", "#4a98e4"], 30, 13);
  light(g); impact(g, o, part(o.p, 0.71, 0.96), "#c8f0ff", 96); impact(g, o, part(o.p, 0.06, 0.34), "#a8e4ff", 50);
  light(g, false); each(o, 12, 0.5, 0.4, (i, t) => picture(g, "snowflake", o.x + (o.R(i + 9) - 0.5) * 150 * o.s, o.y - 70 * o.s + t * 120 * o.s, 20 * o.s, { a: swell(t), turn: t * 3 }), 7);
}
/** A breaker rolling in from the attacker's side, its lip curling over the target. */
function wave(g: G, o: Shot): void {
  const side = sideOf(o), t = part(o.p, 0.02, 0.88), cx = o.x + side * mix(190, -170, t) * o.s, a = swell(t, 0.16, 0.24), H = (0.7 + 0.42 * Math.sin(Math.min(1, t * 1.35) * Math.PI)) * o.s, base = o.foot + 10 * o.s, over = part(t, 0.1, 0.75);
  // Points are [towards the target, up]; `over` bends the lip forward and down.
  const at = ([u, v]: number[]) => [cx - side * u * o.s, base - v * H];
  const back = [[-150, 0], [-112, 16], [-74, 52], [-38, 104], [2, 140]], lip = [[34 + 8 * over, 144 - 6 * over], [62 + 16 * over, 126 - 16 * over], [74 + 18 * over, 100 - 26 * over]], inside = [[54 + 10 * over, 112 - 14 * over], [32, 104], [14, 78], [14, 44], [34, 14], [64, 0]];
  light(g); pool(g, o, 150, "#3a9cf0", swell(o.p, 0.2, 0.3) * 0.7);
  light(g, false);
  shape(g, smooth(back.concat(lip, inside)).map(at), "#1a5cc0", a * 0.92);
  for (const [k, c, al] of [[0.16, "#2f86dc", 0.9], [0.36, "#58b4f0", 0.75], [0.6, "#a4e0fa", 0.6]] as const) { // bands of light following the curl
    const edge = back.concat(lip), core = [[-150, 0], [-96, 6], [-52, 34], [-16, 76], [14, 110], [38, 120 - 4 * over], [58 + 10 * over, 114 - 14 * over], [74 + 18 * over, 100 - 26 * over]];
    const line = (m: number) => edge.map(([u, v], i) => [mix(u, core[i][0], m), mix(v, core[i][1], m)]);
    shape(g, smooth(line(k)).concat(smooth(line(k + 0.13)).reverse()).map(at), c, al * a);
  }
  const crest = smooth(back.slice(2).concat(lip)).map(at);
  crest.forEach(([x, y], i) => { const b = i / crest.length; glow(g, x + Math.sin(i * 2.7 + o.p * 40) * 3 * o.s, y + Math.cos(i * 1.9 + o.p * 34) * 3 * o.s, (7 + 13 * b) * o.s, "#f4fcff", a * (0.35 + b * 0.6)); });
  for (let i = 0; i < 26; i++) glow(g, cx - side * mix(-150, 84, i / 25) * o.s, base + Math.sin(i * 3 + o.p * 40) * 4 * o.s, (13 + o.R(i) * 9) * o.s, "#e6f8ff", a * 0.8, 9 * o.s);
  light(g);
  for (let i = 0; i < 40; i++) { const s0 = o.R(i) * 0.7, u = part(o.p, s0, s0 + 0.28); if (u <= 0 || u >= 1) continue; const x0 = o.x + side * (mix(190, -170, part(s0, 0.02, 0.88)) - 60) * o.s; glow(g, x0 - side * (o.R(i + 40) * 130) * u * o.s, base - 120 * H - 60 * o.s * Math.sin(u * Math.PI) * o.R(i + 60) + 130 * u * u * o.s, (4 + o.R(i + 80) * 5) * o.s, i % 3 ? "#8cd0ff" : "#ffffff", 1 - u); }
  impact(g, o, part(o.p, 0.4, 0.74), "#9ad8ff", 78);
}
function bubbles(g: G, o: Shot): void {
  light(g); pool(g, o, 90, "#5ab4ff", swell(o.p, 0.2, 0.4) * 0.7);
  each(o, 24, 0.55, 0.42, (i, t) => {
    const x = o.x + (o.R(i + 30) - 0.5) * 130 * o.s + Math.sin(t * 8 + i) * 9 * o.s, y = o.foot - t * (80 + o.R(i + 60) * 100) * o.s, r = (16 + o.R(i + 90) * 30) * o.s * Math.min(1, t * 4), pop = part(t, 0.86, 1);
    light(g, false); if (pop <= 0) picture(g, "bubble", x, y, r, { a: 0.95, tint: i % 4 === 0 ? o.color : undefined }); else { light(g); ring(g, x, y, r * (0.5 + pop * 0.4), r * (0.5 + pop * 0.4), 2.4 * o.s * (1 - pop), "#ffffff", 1 - pop); for (let k = 0; k < 5; k++) { const q = (k * TAU) / 5 + i; glow(g, x + Math.cos(q) * r * (0.5 + pop * 0.6), y + Math.sin(q) * r * (0.5 + pop * 0.6), 4 * o.s, "#c8ecff", 1 - pop); } }
  });
  light(g); impact(g, o, part(o.p, 0.4, 0.8), "#9ad8ff", 60);
}
function geyser(g: G, o: Shot): void { // steam under pressure
  const k = part(o.p, 0.16, 0.24) * (1 - part(o.p, 0.66, 0.9)), tall = 220 * o.s;
  cracks(g, o, out(part(o.p, 0, 0.16)), 60, swell(o.p, 0.1, 0.3), "#9ad8ff");
  light(g, false);
  for (let i = 0; i < 40; i++) { const t = (o.p * 2.6 + o.R(i)) % 1, off = (o.R(i + 60) - 0.5) * 2; glow(g, o.x + off * (10 + 60 * t * t) * o.s, o.foot - out(t) * tall, (12 + 28 * t) * o.s, i % 3 ? "#e8f4fa" : "#a8c8dc", k * (1 - t) * 0.75); }
  light(g);
  for (let i = 0; i < 24; i++) { const t = (o.p * 3 + o.R(i + 100)) % 1, off = (o.R(i + 130) - 0.5) * 2; streak(g, o.x + off * 12 * o.s, o.foot, o.x + off * (16 + 26 * t) * o.s, o.foot - t * tall * 0.9, 9 * o.s, i % 2 ? "#ffffff" : "#8cd0ff", k * (1 - t)); }
  pool(g, o, 110, "#8cd0ff", swell(o.p, 0.15, 0.4)); impact(g, o, part(o.p, 0.16, 0.5), "#d8f2ff", 66);
  for (const d of [0.16, 0.34, 0.5]) { const t = part(o.p, d, d + 0.34); if (t > 0 && t < 1) ring(g, o.x, o.foot, 104 * out(t) * o.s, 34 * out(t) * o.s, 6 * o.s * (1 - t), "#e4f6ff", 1 - t); }
}

// ---------- thunder and wind ----------

function storm(g: G, o: Shot): void {
  const a = swell(o.p, 0.12, 0.2), top = Math.max(o.sky + 50 * o.s, o.y - 170 * o.s);
  light(g, false); glow(g, o.x, o.y, 170 * o.s, "#141a34", a * 0.55, 150 * o.s);
  light(g);
  for (let i = 0; i < 40; i++) { const t = (o.p * 4 + o.R(i)) % 1, x = o.x + (o.R(i + 50) - 0.5) * 230 * o.s, y = mix(top, o.foot + 10 * o.s, t); streak(g, x + 7 * o.s, y - 32 * o.s, x, y, 2.4 * o.s, "#a8c8f0", a * 0.6); }
  const strikes = o.calm ? [[0.24, 0]] : [[0.2, -40], [0.36, 34], [0.5, -8], [0.62, 12]];
  let flash = 0;
  strikes.forEach(([at, dx], i) => {
    const t = part(o.p, at, at + 0.2); if (t <= 0 || t >= 1) return;
    const k = 1 - t * t, x1 = o.x + dx * o.s, seed = i * 70 + (o.calm ? 0 : Math.floor(t * 3) * 25); flash = Math.max(flash, k);
    const pts = jagged(g, o, x1 + (o.R(i) - 0.5) * 70 * o.s, top, x1, o.foot - 4 * o.s, 4.6 * (1 - t * 0.5), o.color, k, seed);
    for (const n of [3, 5, 6]) jagged(g, o, pts[n][0], pts[n][1], pts[n][0] + (o.R(seed + n) - 0.5) * 120 * o.s, pts[n][1] + 44 * o.s, 1.6 * (1 - t), o.color, k * 0.8, seed + n * 11);
    glow(g, x1, o.foot - 8 * o.s, 90 * o.s, o.color, k); glow(g, x1, o.foot - 8 * o.s, 40 * o.s, "#ffffff", k); ring(g, x1, o.foot, 90 * out(t) * o.s, 28 * out(t) * o.s, 5 * o.s * (1 - t), "#ffffff", k);
  });
  light(g, false);
  [[-66, 8, 118], [64, 2, 124], [0, -10, 158], [-26, 16, 110], [34, 18, 104]].forEach(([dx, dy, size], i) => picture(g, "cloud", o.x + (dx + Math.sin(o.p * 5 + i) * 6) * o.s, top + dy * o.s, size * o.s, { a }));
  light(g); glow(g, o.x, top, 130 * o.s, o.color, flash * 0.6, 56 * o.s);
}
function orb(g: G, o: Shot): void { // ball lightning
  const grow = out(part(o.p, 0, 0.3)), burst = part(o.p, 0.58, 1), r = 40 * o.s * grow * (burst > 0 ? 1 + burst * 0.4 : 1 + 0.06 * Math.sin(o.p * 60)), a = 1 - part(o.p, 0.58, 0.68), tick = o.calm ? 0 : Math.floor(o.p * 24);
  light(g, false); glow(g, o.x, o.y, 96 * o.s, "#141034", swell(o.p, 0.2, 0.4) * 0.6);
  light(g); pool(g, o, 100, o.color, swell(o.p, 0.2, 0.4) * 0.7);
  if (a > 0) {
    glow(g, o.x, o.y, r * 2.2, o.color, a * 0.8); glow(g, o.x, o.y, r * 1.1, "#ffffff", a);
    ring(g, o.x, o.y, r, r, 3 * o.s, "#ffffff", a * 0.7);
    for (let i = 0; i < 7; i++) { const q = o.R(tick * 7 + i) * TAU, d = r + (24 + o.R(tick + i + 40) * 50) * o.s * grow; jagged(g, { ...o, s: o.s * 0.55 }, o.x + Math.cos(q) * r * 0.6, o.y + Math.sin(q) * r * 0.6, o.x + Math.cos(q) * d, o.y + Math.sin(q) * d, 2.4, o.color, a, tick * 11 + i * 30); }
  }
  if (burst > 0 && burst < 1) {
    impact(g, o, part(o.p, 0.58, 0.92), o.color, 110);
    for (let i = 0; i < 10; i++) { const q = (i * TAU) / 10 + o.R(i), e = out(burst), d = 130 * o.s; jagged(g, o, o.x + Math.cos(q) * d * e * 0.5, o.y + Math.sin(q) * d * e * 0.5, o.x + Math.cos(q) * d * e, o.y + Math.sin(q) * d * e, 2.6 * (1 - burst), o.color, 1 - burst, i * 23); }
    sparks(g, o, burst, 24, 120, ["#ffffff", o.color, "#8adfff"], 7);
  }
}
function gale(g: G, o: Shot): void { // blades of air from the attacker's side
  const side = sideOf(o);
  light(g, false); puffs(g, o, part(o.p, 0.05, 0.95), 9, "#c9d0b4", 0.45, 86, 22, o.foot, 11);
  light(g);
  for (let i = 0; i < 26; i++) { const t = (o.p * 2.2 + o.R(i)) % 1, x = o.x + side * mix(160, -160, t) * o.s, y = o.y + (o.R(i + 40) - 0.5) * 170 * o.s; streak(g, x + side * 60 * o.s, y, x, y, 3 * o.s, "#d8ffe8", swell(o.p, 0.12, 0.3) * swell(t) * 0.7); }
  for (let i = 0; i < 6; i++) {
    const t = part(o.p, i * 0.11, i * 0.11 + 0.36); if (t <= 0 || t >= 1) continue;
    const x = o.x + side * mix(150, -120, t) * o.s, y = o.y + (o.R(i + 9) - 0.5) * 76 * o.s, turn = side > 0 ? Math.PI : 0, a = swell(t, 0.15, 0.4), R = (54 + o.R(i) * 20) * o.s;
    crescent(g, x, y, R * 0.7, R, turn + (o.R(i + 3) - 0.5) * 0.7, -1.3, 1.3, 26 * o.s, o.color, a * 0.6); crescent(g, x, y, R * 0.7, R, turn + (o.R(i + 3) - 0.5) * 0.7, -1.2, 1.2, 11 * o.s, "#ffffff", a);
    const hit = part(o.p, i * 0.11 + 0.18, i * 0.11 + 0.36); if (hit > 0 && hit < 1) glow(g, o.x, y, 40 * o.s, o.color, (1 - hit) * 0.7);
  }
  light(g, false);
  each(o, 14, 0.6, 0.36, (i, t) => picture(g, "leaf", o.x + side * mix(140, -150, t) * o.s, o.y + (o.R(i + 70) - 0.5) * 150 * o.s + Math.sin(t * 9 + i) * 14 * o.s, 22 * o.s, { turn: t * 12 + i, a: swell(t) }), 90);
  light(g); sparks(g, o, part(o.p, 0.2, 0.9), 18, 90, ["#ffffff", o.color], 23);
}

// ---------- earth and nature ----------

function quake(g: G, o: Shot): void {
  const a = 1 - part(o.p, 0.78, 1);
  cracks(g, o, out(part(o.p, 0.02, 0.4)), 150, a, "#ffa040");
  light(g, false);
  puffs(g, o, part(o.p, 0.06, 0.7), 12, "#b8a07c", 0.75, 120, 50, o.foot, 3); puffs(g, o, part(o.p, 0.34, 1), 12, "#b8a07c", 0.75, 130, 60, o.foot, 63);
  for (let i = 0; i < 9; i++) { // slabs tipping up
    const u = (i / 8) * 2 - 1, t = part(o.p, 0.05 + o.R(i) * 0.2, 0.95), up = Math.sin(Math.min(1, t * 1.1) * Math.PI) * (28 + o.R(i + 9) * 40) * o.s, x = o.x + u * 104 * o.s, y = o.foot + (1 - u * u) * 14 * o.s, w = (15 + o.R(i + 4) * 10) * o.s, lean = u * 14 * o.s;
    if (t <= 0 || up < 1) continue;
    shape(g, [[x - w - 2, y + 3], [x - w * 0.8 + lean, y - up - 2], [x + w * 0.9 + lean, y - up * 0.8 - 2], [x + w + 2, y + 3]], "#38281e", a); shape(g, [[x - w, y + 1], [x - w * 0.75 + lean, y - up], [x + w * 0.2 + lean, y - up * 0.92], [x + w * 0.1, y + 2]], "#a88458", a); shape(g, [[x + w * 0.1, y + 2], [x + w * 0.2 + lean, y - up * 0.92], [x + w * 0.84 + lean, y - up * 0.8], [x + w, y + 1]], "#6e5038", a); shape(g, [[x - w * 0.75 + lean, y - up], [x + w * 0.84 + lean, y - up * 0.8], [x + w * 0.5 + lean, y - up * 0.72], [x - w * 0.6 + lean, y - up * 0.84]], "#d8b884", a);
  }
  each(o, 24, 0.5, 0.42, (i, t) => rock(g, o, o.x + (o.R(i + 25) - 0.5) * 260 * o.s * (0.5 + t * 0.5), o.foot - (50 + o.R(i + 45) * 90) * o.s * Math.sin(t * Math.PI), (4 + o.R(i) * 7) * o.s, t * 8 + i, i * 8, 1 - part(t, 0.85, 1)), 100);
  light(g);
  for (const d of [0.04, 0.3, 0.54]) { const t = part(o.p, d, d + 0.36); if (t > 0 && t < 1) ring(g, o.x, o.foot, 160 * out(t) * o.s, 52 * out(t) * o.s, 8 * o.s * (1 - t), "#ffd89a", 1 - t); }
}
function boulder(g: G, o: Shot): void {
  const fall = part(o.p, 0.04, 0.3), k = fall * fall, split = part(o.p, 0.5, 1), size = 118 * o.s, y = mix(o.sky - size, o.foot - size * 0.42, k);
  light(g, false);
  glow(g, o.x, o.foot, 70 * o.s * (0.3 + k * 0.7), "#120a0a", k * 0.7 * (1 - split), 22 * o.s);
  puffs(g, o, part(o.p, 0.3, 0.9), 13, "#b8a07c", 0.85, 104, 40, o.foot, 5);
  if (fall > 0 && split < 0.05) picture(g, "stone", o.x, y + (fall >= 1 ? Math.sin(part(o.p, 0.3, 0.38) * Math.PI) * -7 * o.s : 0), size, { turn: k * 1.6 });
  if (split > 0) for (let i = 0; i < 16; i++) { const q = (i * TAU) / 16 + o.R(i), e = out(split), d = (16 + 74 * e * (0.5 + o.R(i + 9))) * o.s; rock(g, o, o.x + Math.cos(q) * d, o.foot - 46 * o.s + Math.sin(q) * d * 0.6 - 30 * o.s * Math.sin(split * Math.PI) + 60 * split * split * o.s, (9 + o.R(i + 20) * 11) * o.s, split * 5 + i, i * 8, 1 - part(split, 0.6, 1), "#8a7a6a", "#c0b0a0"); }
  light(g);
  impact(g, o, part(o.p, 0.29, 0.6), "#ffd89a", 90); for (const d of [0.29, 0.36]) { const t = part(o.p, d, d + 0.36); if (t > 0 && t < 1) ring(g, o.x, o.foot, 140 * out(t) * o.s, 44 * out(t) * o.s, 9 * o.s * (1 - t), "#ffe0b0", 1 - t); }
}
function vines(g: G, o: Shot): void {
  const grow = out(part(o.p, 0.04, 0.42)), a = 1 - part(o.p, 0.78, 0.98), up = Math.max(o.h, 84 * o.s) * 1.12;
  light(g); pool(g, o, 100, "#58d068", swell(o.p, 0.2, 0.35) * 0.7);
  light(g, false);
  for (const front of [false, true]) for (let v = 0; v < 3; v++) {
    const n = 56, at = (t: number) => { const q = t * 8.6 + v * 2.1, r = (62 - 26 * t) * o.s * (1 - 0.14 * part(o.p, 0.4, 0.55)); return [o.x + Math.cos(q) * r, o.foot + 6 * o.s - t * up + Math.sin(q) * r * 0.24, Math.sin(q)]; };
    // The whole outline first, then the stem, then its light, so the joints never show.
    g.lineCap = "round";
    for (const [add, thick, c] of [[3.4, 1, "#17301c"], [0, 1, front ? "#4a9a3c" : "#2f6e34"], [0, 0.34, front ? "#a4dc6c" : "#4a9a3c"]] as const) for (let i = 0; i < n * grow; i++) {
      const t = i / n, [x0, y0, z] = at(t), [x1, y1] = at(Math.min(grow, t + 1 / n)); if ((z > 0) !== front) continue;
      g.globalAlpha = a; g.strokeStyle = c; g.lineWidth = Math.max(0.1, ((9 - 5.6 * t) * thick + add) * o.s); g.beginPath(); g.moveTo(x0, y0 - (thick < 1 ? 1.4 * o.s : 0)); g.lineTo(x1, y1 - (thick < 1 ? 1.4 * o.s : 0)); g.stroke();
    }
    for (let i = 0; i < n * grow; i++) {
      const [x0, y0, z] = at(i / n); if ((z > 0) !== front) continue;
      if (i % 7 === 2) shape(g, [[x0 - 4 * o.s, y0], [x0 + (i % 14 < 7 ? 5 : -5) * o.s, y0 - 12 * o.s], [x0 + 4 * o.s, y0]], "#e8dca8", a);
      if (i % 10 === 5 && z > 0) picture(g, "leaf", x0, y0 - 9 * o.s, 24 * o.s, { turn: v + i, a });
    }
  }
  for (let i = 0; i < 5; i++) { const k = out(part(o.p, 0.4 + i * 0.04, 0.54 + i * 0.04)), q = i * 1.9 + 0.6; picture(g, "rose", o.x + Math.cos(q) * 40 * o.s, o.foot - up * (0.18 + i * 0.17), 38 * o.s * k, { a, turn: Math.cos(q) * 0.5 }); }
  light(g); impact(g, o, part(o.p, 0.36, 0.7), "#9af07c", 62); sparks(g, o, part(o.p, 0.36, 0.9), 16, 80, ["#e4ffb8", "#7cd858", "#ff88a8"], 40);
}
/** Light things whirling round the target on the wind. */
const swirl = (key: string, n: number, size: number, glowing: string, bloom: string) => (g: G, o: Shot): void => {
  const a = swell(o.p, 0.14, 0.26), up = Math.max(o.h, 84 * o.s) * 1.5, col = o.color;
  light(g); pool(g, o, 104, glowing, a * 0.6); glow(g, o.x, o.y, 84 * o.s, glowing, a * 0.3);
  for (const front of [false, true]) {
    light(g);
    for (let i = 0; i < 9; i++) { const k = i / 8, q = o.p * 15 + i * 1.3, r = (40 + 46 * k) * o.s, y = o.foot - up * k; if (front) crescent(g, o.x, y, r, r * 0.3, 0, q, q + 2.6, 5 * o.s, "#ffffff", a * 0.35); }
    light(g, false);
    for (let i = 0; i < n; i++) { const k = (o.R(i) + o.p * 0.9) % 1, q = o.p * (13 + o.R(i + 7) * 5) + i * 2.4, r = (30 + 62 * k + o.R(i + 60) * 16) * o.s, z = Math.sin(q); if ((z > 0) !== front) continue; picture(g, key, o.x + Math.cos(q) * r, o.foot - up * k + z * r * 0.32, (size + o.R(i + 80) * size * 0.6) * o.s * (z > 0 ? 1.1 : 0.8), { turn: q * 1.4 + i, a: a * swell(k, 0.08, 0.15), wide: 0.55 + 0.45 * Math.abs(Math.sin(q * 1.7 + i)) }); }
  }
  light(g); impact(g, o, part(o.p, 0.4, 0.76), bloom || col, 74); sparks(g, o, part(o.p, 0.42, 0.95), 18, 90, ["#ffffff", bloom || col], 14, 10);
};
function sandstorm(g: G, o: Shot): void {
  const a = swell(o.p, 0.16, 0.26), side = sideOf(o);
  light(g, false);
  for (let i = 0; i < 46; i++) { const t = (o.p * (1.3 + o.R(i) * 0.7) + o.R(i + 50)) % 1, y = o.foot - o.R(i + 90) * 170 * o.s; glow(g, o.x + side * mix(170, -170, t) * o.s, y + Math.sin(t * 7 + i) * 12 * o.s, (22 + o.R(i + 130) * 24) * o.s, i % 3 ? "#d8b478" : "#a8824c", a * swell(t, 0.2, 0.3) * 0.62, 16 * o.s); }
  light(g);
  for (let i = 0; i < 40; i++) { const t = (o.p * (2.4 + o.R(i)) + o.R(i + 170)) % 1, x = o.x + side * mix(170, -170, t) * o.s, y = o.foot - o.R(i + 200) * 180 * o.s; streak(g, x + side * 44 * o.s, y - 5 * o.s, x, y, 2.6 * o.s, "#ffe8b8", a * swell(t) * 0.8); }
  light(g, false); each(o, 12, 0.5, 0.4, (i, t) => rock(g, o, o.x + side * mix(150, -150, t) * o.s, o.y + (o.R(i + 9) - 0.4) * 110 * o.s, (3 + o.R(i) * 5) * o.s, t * 12, i * 8, swell(t)), 240);
  light(g); impact(g, o, part(o.p, 0.3, 0.6), "#ffdc9a", 62); impact(g, o, part(o.p, 0.55, 0.88), "#ffdc9a", 72);
}
function spores(g: G, o: Shot): void {
  const a = 1 - part(o.p, 0.8, 1);
  light(g, false);
  glow(g, o.x, o.foot, 100 * o.s, "#3a1a50", swell(o.p, 0.15, 0.35) * 0.7, 34 * o.s);
  for (let i = 0; i < 7; i++) { const u = (i / 6) * 2 - 1, t = part(o.p, 0.04 + o.R(i) * 0.14, 0.26 + o.R(i) * 0.14), k = out(t) * (1 + 0.24 * Math.sin(t * Math.PI)), puff = 1 + 0.1 * Math.sin(o.p * 26 + i), size = (46 + o.R(i + 9) * 34) * o.s * k; picture(g, "mushroom", o.x + u * 74 * o.s, o.foot + (1 - u * u) * 9 * o.s - size * 0.4, size, { a, tall: puff, wide: 2 - puff }); }
  each(o, 34, 0.5, 0.45, (i, t) => glow(g, o.x + (o.R(i + 40) - 0.5) * 150 * o.s + Math.sin(t * 6 + i) * 14 * o.s, o.foot - 24 * o.s - out(t) * (50 + o.R(i + 80) * 90) * o.s, (8 + o.R(i + 120) * 14) * o.s, i % 3 ? "#b868e0" : "#8ad060", swell(t) * 0.6), 11, 0.16);
  light(g); each(o, 30, 0.55, 0.36, (i, t) => glow(g, o.x + (o.R(i + 240) - 0.5) * 140 * o.s, o.foot - 20 * o.s - t * 120 * o.s, 4 * o.s, i % 2 ? "#f4c8ff" : "#d0ff9a", swell(t)), 200, 0.14);
  impact(g, o, part(o.p, 0.32, 0.64), "#d08aff", 58);
}

// ---------- light ----------

function starfall(g: G, o: Shot): void {
  const side = sideOf(o);
  light(g, false); glow(g, o.x, o.y, 160 * o.s, "#0c1038", swell(o.p, 0.2, 0.35) * 0.5, 140 * o.s);
  light(g); pool(g, o, 116, "#ffe48a", swell(o.p, 0.2, 0.35) * 0.6);
  for (let i = 0; i < 9; i++) {
    const t0 = 0.03 + i * 0.07, t = part(o.p, t0, t0 + 0.2), hit = part(o.p, t0 + 0.2, t0 + 0.46), hx = o.x + (((i * 4) % 9) / 8 - 0.5) * 128 * o.s, hy = o.foot - o.R(i) * 60 * o.s;
    if (t > 0 && t < 1) { const x = hx + side * 150 * (1 - t) * o.s, y = hy - 230 * (1 - t) * o.s; light(g); streak(g, x + side * 66 * o.s, y - 100 * o.s, x, y, 22 * o.s, i % 2 ? "#ffd84a" : "#9ac8ff", 0.8); glow(g, x, y, 34 * o.s, "#fff0a0", 0.7); light(g, false); picture(g, "star", x, y, 42 * o.s, { turn: t * 9 }); }
    if (hit > 0 && hit < 1) { light(g); twinkle(g, hx, hy, 52 * o.s * swell(hit, 0.15, 0.8), "#ffffff", 1 - hit, Math.PI / 4); glow(g, hx, hy, 44 * o.s, "#ffe48a", 1 - hit); for (let k = 0; k < 6; k++) { const q = (k * TAU) / 6 + i; twinkle(g, hx + Math.cos(q) * 46 * out(hit) * o.s, hy + Math.sin(q) * 46 * out(hit) * o.s, 8 * o.s, k % 2 ? "#ffd84a" : "#b8d8ff", 1 - hit, hit * 4); } }
  }
}
function sunburst(g: G, o: Shot): void {
  const rise = out(part(o.p, 0, 0.36)), a = swell(o.p, 0.12, 0.26), sy = o.y - (40 + 56 * rise) * o.s, hot = part(o.p, 0.36, 0.46) * (1 - part(o.p, 0.7, 0.95));
  light(g);
  glow(g, o.x, sy, 170 * o.s, "#ffb030", a * 0.55);
  for (let i = 0; i < 14; i++) { const q = (i * TAU) / 14 + o.p * 1.4, len = (110 + (i % 2) * 50 + hot * 70) * o.s; shape(g, [[o.x + Math.cos(q - 0.09) * 30 * o.s, sy + Math.sin(q - 0.09) * 30 * o.s], [o.x + Math.cos(q) * len, sy + Math.sin(q) * len], [o.x + Math.cos(q + 0.09) * 30 * o.s, sy + Math.sin(q + 0.09) * 30 * o.s]], i % 2 ? "#ffd860" : "#ff9a30", a * 0.5); }
  pillar(g, { ...o, sky: sy }, 70 * hot, "#ffc040", hot); pool(g, o, 130, "#ffb840", hot);
  light(g, false); picture(g, "sun", o.x, sy, (70 + 34 * rise + Math.sin(o.p * 40) * 3 * hot) * o.s, { turn: o.p * 1.4, a });
  light(g); glow(g, o.x, sy, 46 * o.s, "#ffffff", hot * 0.8); impact(g, o, part(o.p, 0.4, 0.78), "#ffd060", 96);
  each(o, 24, 0.4, 0.34, (i, t) => glow(g, o.x + (o.R(i + 9) - 0.5) * 130 * o.s, o.foot - out(t) * 110 * o.s, (4 + o.R(i) * 5) * o.s, i % 2 ? "#ffd860" : "#fff4c8", 1 - t), 5, 0.36);
}
function moonlight(g: G, o: Shot): void {
  const a = swell(o.p, 0.14, 0.28), my = Math.max(o.sky + 46 * o.s, o.y - 140 * o.s), ray = part(o.p, 0.24, 0.42) * (1 - part(o.p, 0.74, 0.95));
  light(g, false); glow(g, o.x, o.y - 30 * o.s, 170 * o.s, "#0a1038", a * 0.6);
  light(g); glow(g, o.x, my, 110 * o.s, o.color, a * 0.6);
  for (const [w, k] of [[62, 0.26], [40, 0.34], [16, 0.46]]) { // a ray that starts softly inside the moon
    const c = k > 0.4 ? "#ffffff" : o.color, f = g.createLinearGradient(0, my, 0, o.foot);
    f.addColorStop(0, c + "00"); f.addColorStop(0.42, c); f.addColorStop(1, c);
    g.globalAlpha = ray * k; g.fillStyle = f; g.beginPath(); g.moveTo(o.x - 10 * o.s, my); g.lineTo(o.x + 10 * o.s, my); g.lineTo(o.x + w * o.s, o.foot); g.ellipse(o.x, o.foot, w * o.s, w * 0.24 * o.s, 0, 0, Math.PI); g.closePath(); g.fill();
  }
  pool(g, o, 116, o.color, ray);
  light(g, false); picture(g, "moon", o.x, my, 92 * o.s, { a, turn: -0.2 + o.p * 0.3 });
  light(g);
  each(o, 28, 0.6, 0.36, (i, t) => twinkle(g, o.x + (o.R(i + 30) - 0.5) * 170 * o.s, mix(my, o.foot, o.R(i + 60)) + t * 20 * o.s, (5 + o.R(i) * 9) * o.s, i % 3 ? "#ffffff" : o.color, swell(t), t), 3, 0.06);
  impact(g, o, part(o.p, 0.38, 0.74), o.color, 70);
  light(g, false); each(o, 5, 0.3, 0.5, (i, t) => picture(g, "butterfly", o.x + (o.R(i + 9) - 0.5) * 120 * o.s + Math.sin(t * 6 + i) * 20 * o.s, o.foot - 20 * o.s - t * 90 * o.s, 22 * o.s, { a: swell(t), wide: 0.4 + 0.6 * Math.abs(Math.sin(t * 26 + i)) }), 70, 0.2);
}
function judgement(g: G, o: Shot): void { // one great sword of light from above
  const fall = part(o.p, 0.2, 0.36), k = fall * fall, a = 1 - part(o.p, 0.72, 0.95), size = 190 * o.s, hang = part(o.p, 0, 0.18), gy = o.foot - size * 0.42, y = mix(gy - 150 * o.s, gy, k), open = part(o.p, 0.36, 0.46) * (1 - part(o.p, 0.72, 1));
  light(g);
  pillar(g, o, 34 * hang + 46 * open, o.color, (hang * 0.5 + open * 0.6) * a);
  sigil(g, o.x, o.foot, 92 * o.s * out(hang), o.p * 2, o.color, a * hang); pool(g, o, 124, o.color, a * hang * 0.8);
  glow(g, o.x, y, size * 0.6, o.color, hang * a * 0.6);
  light(g, false); picture(g, "holysword", o.x, y, size, { turn: Math.PI, a: hang * a });
  light(g);
  if (fall > 0 && fall < 1) streak(g, o.x, y - size, o.x, y, 40 * o.s, "#ffffff", 0.5);
  impact(g, o, part(o.p, 0.35, 0.72), o.color, 110); for (const d of [0.35, 0.43]) { const t = part(o.p, d, d + 0.38); if (t > 0 && t < 1) ring(g, o.x, o.foot, 150 * out(t) * o.s, 50 * out(t) * o.s, 9 * o.s * (1 - t), "#fff4c8", 1 - t); }
  sparks(g, o, part(o.p, 0.36, 0.95), 28, 124, ["#ffffff", o.color, "#ffd870"], 19, -30);
}
function grandcross(g: G, o: Shot): void {
  const open = out(part(o.p, 0.16, 0.36)) * (1 - part(o.p, 0.74, 0.98)), a = swell(o.p, 0.1, 0.26), cy = o.y - 6 * o.s;
  light(g); glow(g, o.x, cy, 140 * o.s, o.color, a * 0.5);
  for (const [w, c, k] of [[30, o.color, 0.5], [18, shade(o.color, 0.5), 0.7], [7, "#ffffff", 1]] as const) for (const [lx, ly] of [[w, 170], [112, w]]) { const x = lx * o.s * (lx === w ? 1 : open), y = ly * o.s * (ly === w ? 1 : open), t = w * o.s * open; shape(g, lx === w ? [[o.x, cy - y], [o.x + t, cy], [o.x, cy + y], [o.x - t, cy]] : [[o.x - x, cy - 30 * o.s], [o.x, cy - 30 * o.s - t], [o.x + x, cy - 30 * o.s], [o.x, cy - 30 * o.s + t]], c, k * a); }
  light(g, false); picture(g, "cross", o.x, cy - 14 * o.s, 106 * o.s * out(part(o.p, 0, 0.2)), { a: a * (1 - part(o.p, 0.6, 0.9)) });
  light(g); impact(g, o, part(o.p, 0.28, 0.7), o.color, 104);
  each(o, 26, 0.5, 0.38, (i, t) => twinkle(g, o.x + (o.R(i + 30) - 0.5) * 190 * o.s, cy + (o.R(i + 60) - 0.5) * 190 * o.s - t * 30 * o.s, (6 + o.R(i) * 9) * o.s, i % 2 ? "#ffffff" : o.color, swell(t), t * 2), 8, 0.12);
}
function prism(g: G, o: Shot): void {
  const cols = ["#ff5a6a", "#ff9a3c", "#ffe04a", "#6ae06a", "#4ac8f0", "#6a7cf8", "#c86af0"], a = swell(o.p, 0.12, 0.26), open = out(part(o.p, 0.08, 0.4));
  light(g);
  for (let i = 0; i < 21; i++) { const q = (i * TAU) / 21 + o.p * 2.4, len = 150 * o.s * open * (0.8 + 0.2 * Math.sin(i * 5 + o.p * 20)); shape(g, [[o.x, o.y], [o.x + Math.cos(q - 0.08) * len, o.y + Math.sin(q - 0.08) * len], [o.x + Math.cos(q + 0.08) * len, o.y + Math.sin(q + 0.08) * len]], cols[i % 7], a * 0.6); }
  for (let i = 0; i < 7; i++) { const t = part(o.p, 0.3 + i * 0.035, 0.75 + i * 0.035); if (t > 0 && t < 1) ring(g, o.x, o.y, 130 * out(t) * o.s, 130 * out(t) * o.s, 7 * o.s * (1 - t), cols[i], 1 - t); }
  glow(g, o.x, o.y, 60 * o.s, "#ffffff", a * 0.8);
  light(g, false); picture(g, "gem", o.x, o.y, 64 * o.s * out(part(o.p, 0, 0.2)), { a: 1 - part(o.p, 0.4, 0.56), wide: Math.cos(o.p * 14) });
  light(g); each(o, 28, 0.2, 0.5, (i, t) => { const q = o.R(i + 9) * TAU, d = out(t) * 130 * o.s; twinkle(g, o.x + Math.cos(q) * d, o.y + Math.sin(q) * d, 10 * o.s, cols[i % 7], 1 - t, t * 3); }, 40, 0.3); impact(g, o, part(o.p, 0.36, 0.7), "#ffffff", 80);
}
function feathers(g: G, o: Shot): void {
  const a = swell(o.p, 0.16, 0.3);
  light(g); pillar(g, o, 60 * out(part(o.p, 0, 0.3)), o.color, a * 0.6); pool(g, o, 100, o.color, a);
  light(g, false);
  each(o, 22, 0.5, 0.5, (i, t) => { const sway = Math.sin(t * 8 + i); light(g); glow(g, o.x + (o.R(i + 9) - 0.5) * 160 * o.s + sway * 20 * o.s, mix(o.y - 130 * o.s, o.foot, t), 18 * o.s, o.color, swell(t) * 0.5); light(g, false); picture(g, "feather", o.x + (o.R(i + 9) - 0.5) * 160 * o.s + sway * 20 * o.s, mix(o.y - 130 * o.s, o.foot, t), (26 + o.R(i) * 20) * o.s, { turn: 0.6 + sway * 0.9, a: swell(t) }); });
  light(g); each(o, 16, 0.6, 0.3, (i, t) => twinkle(g, o.x + (o.R(i + 90) - 0.5) * 130 * o.s, o.foot - o.R(i + 120) * 130 * o.s, 10 * o.s * swell(t), "#ffffff", 0.9), 60); impact(g, o, part(o.p, 0.42, 0.8), o.color, 60);
}

// ---------- shadow ----------

function blackhole(g: G, o: Shot): void {
  const grow = out(part(o.p, 0, 0.28)), end = part(o.p, 0.72, 0.84), r = 38 * o.s * grow * (1 - end * end), a = swell(o.p, 0.1, 0.14), cols = palette(o.color, "#9a5cff", ["#5a2ac0", "#b070ff", "#ffc8f0"], [-0.4, 0.1, 0.7]);
  light(g, false); glow(g, o.x, o.y, 170 * o.s, "#06020e", a * 0.75);
  for (const front of [false, true]) {
    light(g);
    for (let i = 0; i < 9; i++) { const k = 1.5 + i * 0.26, q = o.p * (24 - i * 1.6) + i * 1.7, from = front ? 0 : Math.PI; for (let n = 0; n < 2; n++) { const s = ((q + n * Math.PI) % TAU + TAU) % TAU, b = Math.max(from, s - 1.1), e = Math.min(from + Math.PI, s + 1.1); if (e > b) crescent(g, o.x, o.y, r * k, r * k * 0.3, -0.24, b, e, 8 * o.s * (1.2 - i * 0.07), cols[(i + n) % 3], a * (0.95 - i * 0.07)); } }
    if (!front && r > 0.5) { glow(g, o.x, o.y, r * 1.5, cols[1], a * 0.9); light(g, false); g.globalAlpha = a; g.fillStyle = "#030108"; g.beginPath(); g.arc(o.x, o.y, r, 0, TAU); g.fill(); light(g); ring(g, o.x, o.y, r, r, 2.4 * o.s, cols[2], a); }
  }
  each(o, 40, 0.5, 0.24, (i, t) => { const at = (k: number) => { const q = o.R(i + 30) * TAU + k * 2.6, d = (1 - k * k) * 150 * o.s; return [o.x + Math.cos(q) * d, o.y + Math.sin(q) * d * 0.7]; }, [x0, y0] = at(Math.max(0, t - 0.14)), [x1, y1] = at(t); streak(g, x0, y0, x1, y1, 6 * o.s, cols[i % 3], swell(t)); });
  light(g); if (end > 0) { const t = part(o.p, 0.8, 1); glow(g, o.x, o.y, 110 * o.s * (1 - end), "#ffffff", end); impact(g, o, t, cols[1], 124); sparks(g, o, t, 30, 150, cols, 60, 0); }
}
/** Lights drawn out of the target and into the attacker (o.to). */
function drain(g: G, o: Shot): void {
  const a = swell(o.p, 0.12, 0.3), pale = shade(o.color, 0.55);
  light(g, false); glow(g, o.x, o.y, 80 * o.s, shade(o.color, -0.8), a * 0.7);
  light(g); glow(g, o.x, o.y, 54 * o.s, o.color, a * 0.7);
  each(o, 34, 0.5, 0.42, (i, t) => {
    const bend = (o.R(i + 40) - 0.5) * 130 * o.s, sx = o.x + (o.R(i + 80) - 0.5) * 60 * o.s, sy = o.y + (o.R(i + 120) - 0.5) * 80 * o.s;
    const at = (k: number) => { const e = k * k * (3 - 2 * k); return [mix(sx, o.to.x, e), mix(sy, o.to.y, e) + Math.sin(e * Math.PI) * bend]; };
    for (let n = 0; n < 5; n++) { const [x, y] = at(Math.max(0, t - n * 0.03)); glow(g, x, y, (13 - n * 2) * o.s, n ? o.color : pale, swell(t, 0.15, 0.12) * (1 - n / 5)); }
  });
  const got = part(o.p, 0.4, 1); glow(g, o.to.x, o.to.y, 50 * o.s, o.color, swell(got, 0.4, 0.4) * 0.8); ring(g, o.to.x, o.to.y, 56 * o.s * out(got), 56 * o.s * out(got), 4 * o.s * (1 - got), pale, 1 - got);
  impact(g, o, part(o.p, 0.08, 0.4), o.color, 52);
}
function curse(g: G, o: Shot): void {
  const a = swell(o.p, 0.14, 0.24), loom = out(part(o.p, 0.1, 0.5)), cy = o.y - 28 * o.s, bang = part(o.p, 0.56, 0.96);
  light(g, false); glow(g, o.x, o.y, 140 * o.s, "#12061e", a * 0.8);
  light(g); sigil(g, o.x, o.foot, 88 * o.s * out(part(o.p, 0, 0.3)), -o.p * 5, o.color, a);
  for (let i = 0; i < 9; i++) { const q = (i * TAU) / 9 + Math.sin(o.p * 5 + i) * 0.2, h = (60 + Math.sin(o.p * 30 + i * 2) * 16) * o.s; flame(g, o.x + Math.cos(q) * 84 * o.s, o.foot + Math.sin(q) * 28 * o.s, 11 * o.s, h, 0, i % 2 ? o.color : shade(o.color, -0.4), a * 0.75); }
  glow(g, o.x, cy, 80 * o.s, o.color, a * 0.6);
  light(g, false);
  for (let i = 0; i < 6; i++) { const q = (i * TAU) / 6 + o.p * 4; picture(g, "rune" + ((i % 4) + 1), o.x + Math.cos(q) * 88 * o.s, cy + Math.sin(q) * 40 * o.s, 28 * o.s, { a: a * 0.9, tint: o.color }); }
  picture(g, "skull", o.x, cy, (70 + 40 * loom + bang * 60) * o.s, { a: a * (1 - out(bang)) * loom, turn: Math.sin(o.p * 34) * 0.05 });
  light(g); impact(g, o, part(o.p, 0.55, 0.92), o.color, 104); sparks(g, o, part(o.p, 0.56, 1), 22, 110, ["#ffffff", o.color, shade(o.color, 0.4)], 31, -50);
}
/** A swarm of creatures circling in and rushing the target. */
const swarm = (key: string, n: number, size: number, dark: string, flap: number) => (g: G, o: Shot): void => {
  const a = swell(o.p, 0.12, 0.2), side = sideOf(o);
  light(g, false); glow(g, o.x, o.y, 130 * o.s, dark, a * 0.6);
  for (let i = 0; i < n; i++) {
    const t = part(o.p, i * (0.5 / n), i * (0.5 / n) + 0.5); if (t <= 0 || t >= 1) continue;
    const q0 = o.R(i) * TAU, at = (k: number) => { const q = q0 + k * 7.6, d = (30 + 96 * Math.abs(1 - k * 2)) * o.s; return [o.x + Math.cos(q) * d, o.y - 8 * o.s + Math.sin(q) * d * 0.62]; }, [x, y] = at(t), [bx, by] = at(Math.max(0, t - 0.03));
    light(g); for (let m = 1; m < 6; m++) { const [u, v] = at(Math.max(0, t - m * 0.022)); glow(g, u, v, size * 0.4 * o.s * (1 - m / 7), o.color, swell(t, 0.15, 0.2) * (0.5 - m * 0.08)); }
    light(g, false); picture(g, key, x, y, (size + o.R(i + 9) * 14) * o.s, { a: swell(t, 0.12, 0.18), flip: (x < bx) !== (side < 0 && false), tall: flap ? 0.72 + 0.28 * Math.abs(Math.sin(o.p * flap + i)) : 1, turn: Math.max(-0.5, Math.min(0.5, (y - by) * 0.02)) });
    const hit = part(t, 0.46, 0.66); light(g); if (hit > 0 && hit < 1) glow(g, x, y, 34 * o.s, o.color, 1 - hit);
  }
  light(g); impact(g, o, part(o.p, 0.24, 0.52), o.color, 48); impact(g, o, part(o.p, 0.5, 0.84), o.color, 70); sparks(g, o, part(o.p, 0.3, 0.9), 18, 90, ["#ffffff", o.color], 44);
};
function grasp(g: G, o: Shot): void {
  const a = swell(o.p, 0.1, 0.2), pull = part(o.p, 0.42, 0.62);
  light(g, false); glow(g, o.x, o.foot, 118 * o.s, "#0a0414", a, 40 * o.s); glow(g, o.x, o.foot, 118 * o.s, "#0a0414", a, 40 * o.s);
  light(g); for (let i = 0; i < 3; i++) crescent(g, o.x, o.foot, (100 - i * 24) * o.s, (34 - i * 8) * o.s, 0, o.p * 9 + i * 2, o.p * 9 + i * 2 + 3, 5 * o.s, o.color, a * 0.8);
  light(g, false);
  g.save(); g.beginPath(); g.rect(o.x - 200 * o.s, o.foot - 330 * o.s, 400 * o.s, 348 * o.s); g.clip();
  for (let i = 0; i < 6; i++) { const kk = [0, 5, 1, 4, 2, 3][i], u = kk / 5 * 2 - 1, up = out(part(o.p, 0.08 + o.R(i) * 0.14, 0.34 + o.R(i) * 0.14)) * (1 - part(o.p, 0.74, 0.95)), size = (104 - Math.abs(u) * 14 + (i % 2) * 16) * o.s, y = o.foot + 14 * o.s + size * 0.5 - size * up * (0.92 - pull * 0.18); picture(g, "hand", o.x + (u * 104 * (1 - pull * 0.42) + Math.sin(o.p * 16 + i * 2) * 4) * o.s, y + (1 - u * u) * 8 * o.s, size, { turn: -u * 0.4 * (1 + pull * 0.6) + Math.sin(o.p * 18 + i) * 0.08, flip: u > 0, tint: o.color === "#9a5cff" ? undefined : o.color }); }
  g.restore();
  light(g); impact(g, o, part(o.p, 0.46, 0.86), o.color, 78); each(o, 22, 0.5, 0.4, (i, t) => glow(g, o.x + (o.R(i + 9) - 0.5) * 180 * o.s, o.foot - out(t) * 110 * o.s, (4 + o.R(i) * 6) * o.s, i % 3 ? o.color : "#e8c8ff", swell(t)), 90, 0.05);
}

// ---------- stars, time and magic ----------

function meteors(g: G, o: Shot): void {
  const side = sideOf(o), [deep, main, pale] = flames(o);
  light(g, false); glow(g, o.x, o.y, 170 * o.s, "#200a10", swell(o.p, 0.16, 0.3) * 0.5); light(g); pool(g, o, 140, deep, swell(o.p, 0.2, 0.3) * 0.9);
  for (let i = 0; i < 9; i++) {
    const t0 = 0.02 + i * 0.066, t = part(o.p, t0, t0 + 0.17), hit = part(o.p, t0 + 0.17, t0 + 0.43), hx = o.x + (((i * 4) % 9) / 8 - 0.5) * 164 * o.s, hy = o.foot - o.R(i) * 22 * o.s, r = (9 + o.R(i + 5) * 9) * o.s;
    if (t > 0 && t < 1) { const x = hx + side * 160 * (1 - t) * o.s, y = hy - 270 * (1 - t) * o.s; light(g); for (let b = 9; b >= 0; b--) glow(g, x + side * b * 9 * o.s, y - b * 15 * o.s, r * (2 - b * 0.12), b % 3 ? deep : main, (1 - b / 10) * 0.7); light(g, false); rock(g, o, x, y, r, t * 8, i * 7, 1, "#7a4632", "#e08a4a"); light(g); glow(g, x, y, r, pale, 0.7); }
    if (hit > 0 && hit < 1) { light(g, false); shards(g, { ...o, x: hx, y: hy }, hit, 5, 50, 46, ["#7a4632", "#3a2a22"], i * 9, 7); light(g); glow(g, hx, hy, 62 * o.s * (0.6 + hit), main, 1 - hit); glow(g, hx, hy, 26 * o.s, "#ffffff", 1 - hit * 1.4); ring(g, hx, hy, 66 * out(hit) * o.s, 22 * out(hit) * o.s, 6 * o.s * (1 - hit), pale, 1 - hit); for (const u of [-1, 0, 1]) flame(g, hx + u * 14 * o.s, hy, 12 * o.s, (62 - Math.abs(u) * 18) * o.s * Math.sin(Math.min(1, hit + 0.2) * Math.PI), u * 7 * o.s, u ? deep : main, 1 - hit); }
  }
  light(g, false); puffs(g, o, part(o.p, 0.3, 1), 12, "#5a4238", 0.6, 120, 60, o.foot, 60);
}
function nova(g: G, o: Shot): void {
  const load = part(o.p, 0, 0.42), burst = part(o.p, 0.4, 1), cols = ["#ffffff", o.color, "#ff9ae0", "#8adfff"];
  light(g, false); glow(g, o.x, o.y, 190 * o.s, "#060418", swell(o.p, 0.16, 0.3) * 0.85);
  light(g); each(o, 40, 0.8, 0.2, (i, t) => twinkle(g, o.x + (o.R(i + 40) - 0.5) * 330 * o.s, o.y + (o.R(i + 80) - 0.5) * 240 * o.s, (3 + o.R(i) * 6) * o.s, cols[i % 4], swell(t)), 300);
  if (load < 1) { each(o, 34, 0.26, 0.16, (i, t) => { const q = o.R(i + 20) * TAU, d = (1 - t) * 170 * o.s; streak(g, o.x + Math.cos(q) * (d + 34 * o.s), o.y + Math.sin(q) * (d + 34 * o.s), o.x + Math.cos(q) * d, o.y + Math.sin(q) * d, 5 * o.s, cols[i % 4], swell(t)); }); glow(g, o.x, o.y, (14 + 40 * load * load) * o.s, o.color, load); glow(g, o.x, o.y, (6 + 18 * load) * o.s, "#ffffff", load); }
  if (burst > 0 && burst < 1) {
    const e = out(burst); glow(g, o.x, o.y, 180 * o.s * (0.4 + e * 0.6), o.color, (1 - burst) * 0.9); glow(g, o.x, o.y, 90 * o.s, "#ffffff", 1 - part(burst, 0, 0.5));
    for (const [d, rx, ry, turn] of [[0, 170, 50, -0.3], [0.08, 150, 150, 0], [0.16, 190, 40, 0.5]]) { const t = part(burst, d, d + 0.7); if (t > 0 && t < 1) { g.save(); g.translate(o.x, o.y); g.rotate(turn); ring(g, 0, 0, rx * out(t) * o.s, ry * out(t) * o.s, 11 * o.s * (1 - t), cols[Math.round(d * 12) + 1] || o.color, 1 - t); g.restore(); } }
    for (let i = 0; i < 20; i++) { const q = (i * TAU) / 20 + o.R(i) * 0.3, d = 170 * o.s * e; streak(g, o.x + Math.cos(q) * d * 0.3, o.y + Math.sin(q) * d * 0.3, o.x + Math.cos(q) * d, o.y + Math.sin(q) * d, 12 * o.s * (1 - burst), cols[i % 4], 1 - burst); }
    light(g, false); for (let i = 0; i < 10; i++) { const q = (i * TAU) / 10 + 0.3, d = (30 + 120 * e) * o.s; picture(g, "star", o.x + Math.cos(q) * d, o.y + Math.sin(q) * d, 30 * o.s, { turn: burst * 7 + i, a: 1 - part(burst, 0.5, 1) }); }
  }
}
function runes(g: G, o: Shot): void {
  const a = swell(o.p, 0.1, 0.22), open = out(part(o.p, 0, 0.26)), n = 8, light1 = part(o.p, 0.2, 0.6), bang = part(o.p, 0.6, 1);
  light(g); pool(g, o, 110, o.color, a * 0.7); sigil(g, o.x, o.foot, 104 * o.s * open, o.p * 2.4, o.color, a); sigil(g, o.x, o.foot, 62 * o.s * open, -o.p * 4, o.color, a * 0.9);
  if (light1 >= 1) pillar(g, o, 66 * (1 - bang), o.color, (1 - bang) * 0.9);
  for (const front of [false, true]) for (let i = 0; i < n; i++) { const q = (i * TAU) / n + o.p * 3, z = Math.sin(q); if ((z > 0) !== front) continue; const on = light1 * n > i ? 1 : 0, x = o.x + Math.cos(q) * 92 * o.s, y = o.y + z * 30 * o.s - bang * 60 * o.s; light(g); glow(g, x, y, 34 * o.s, o.color, a * on * 0.8); light(g, false); picture(g, "rune" + ((i % 4) + 1), x, y, (36 + z * 6) * o.s, { a: a * (on ? 1 : 0.35), tint: o.color === "#a894ff" ? undefined : o.color }); }
  light(g); impact(g, o, part(o.p, 0.6, 0.94), o.color, 104); sparks(g, o, part(o.p, 0.6, 1), 24, 110, ["#ffffff", o.color], 5, -30);
}
function gate(g: G, o: Shot): void { // a doorway to somewhere else
  const open = out(part(o.p, 0.08, 0.34)) * (1 - part(o.p, 0.78, 0.96)), a = swell(o.p, 0.08, 0.14), rx = 54 * o.s * open, ry = 88 * o.s * (0.3 + 0.7 * open), cy = o.foot - 84 * o.s, dark = shade(o.color, -0.8);
  light(g); pool(g, o, 116, o.color, a * 0.9); sigil(g, o.x, o.foot, 90 * o.s * out(part(o.p, 0, 0.2)), o.p * 4, o.color, a);
  if (open > 0.03) {
    light(g); glow(g, o.x, cy, rx * 2.2, o.color, a * 0.8, ry * 1.6);
    light(g, false); g.globalAlpha = a; g.fillStyle = dark; g.beginPath(); g.ellipse(o.x, cy, rx, ry, 0, 0, TAU); g.fill();
    light(g); for (let i = 0; i < 9; i++) { const k = ((i / 9 + o.p * 1.3) % 1), q = o.p * 12 + i * 2.3; crescent(g, o.x, cy, Math.max(1, rx * k), Math.max(1, ry * k), 0, q, q + 3, 9 * o.s * k, i % 3 ? o.color : "#ffffff", a * k * 0.8); }
    ring(g, o.x, cy, rx, ry, 7 * o.s, o.color, a); ring(g, o.x, cy, rx, ry, 2.6 * o.s, "#ffffff", a);
    each(o, 26, 0.5, 0.3, (i, t) => { const q = o.R(i + 30) * TAU, d = 1 + out(t) * 0.8; twinkle(g, o.x + Math.cos(q) * rx * d, cy + Math.sin(q) * ry * d, 9 * o.s, i % 2 ? "#ffffff" : o.color, 1 - t, t * 3); }, 60, 0.15);
  }
  const flash = part(o.p, 0.5, 0.82); impact(g, { ...o, y: cy }, flash, o.color, 92);
}
function time(g: G, o: Shot): void {
  const a = swell(o.p, 0.12, 0.24), size = 132 * o.s * out(part(o.p, 0, 0.22)), e = part(o.p, 0.12, 0.7), cy = o.y - 8 * o.s;
  light(g); glow(g, o.x, cy, 118 * o.s, o.color, a * 0.6);
  for (let i = 0; i < 4; i++) { const t = part(o.p, 0.1 + i * 0.16, 0.5 + i * 0.16); if (t > 0 && t < 1) ring(g, o.x, cy, (50 + 90 * out(t)) * o.s, (50 + 90 * out(t)) * o.s, 5 * o.s * (1 - t), o.color, 1 - t); }
  light(g, false);
  picture(g, "gear", o.x - 62 * o.s, cy + 44 * o.s, 62 * o.s, { turn: o.p * 6, a: a * 0.9 }); picture(g, "gear", o.x + 64 * o.s, cy - 38 * o.s, 50 * o.s, { turn: -o.p * 7.4, a: a * 0.9 });
  picture(g, "clock", o.x, cy, size, { a: a * 0.92 });
  const hand = (turn: number, len: number, w: number, c: string) => { const x = o.x + Math.sin(turn) * size * len, y = cy - Math.cos(turn) * size * len, nx = Math.cos(turn) * w * o.s, ny = Math.sin(turn) * w * o.s; shape(g, [[o.x - nx, cy - ny], [x, y], [o.x + nx, cy + ny]], c, a); };
  hand(e * e * TAU * 1.5, 0.22, 4.4, "#3a2a4a"); hand(e * e * TAU * 9, 0.34, 3.4, "#b03838");
  light(g); each(o, 20, 0.6, 0.34, (i, t) => { const q = o.R(i + 9) * TAU + t * 1.4, d = (62 + 50 * t) * o.s; twinkle(g, o.x + Math.cos(q) * d, cy + Math.sin(q) * d, 9 * o.s, i % 2 ? "#ffffff" : o.color, swell(t), t * 2); }); impact(g, o, part(o.p, 0.62, 0.96), o.color, 86);
}
function dream(g: G, o: Shot): void { // butterflies and soft light, for charms and illusions
  const a = swell(o.p, 0.16, 0.28), cols = [o.color, "#ffb8e8", "#a8d8ff"];
  light(g); for (let i = 0; i < 5; i++) { const q = o.p * 2.6 + (i * TAU) / 5; glow(g, o.x + Math.cos(q) * 52 * o.s, o.y + Math.sin(q) * 34 * o.s, 66 * o.s, cols[i % 3], a * 0.36); }
  for (let i = 0; i < 4; i++) { const t = part(o.p, i * 0.16, i * 0.16 + 0.46); if (t > 0 && t < 1) ring(g, o.x, o.y, 116 * out(t) * o.s, 88 * out(t) * o.s, 6 * o.s * (1 - t), cols[i % 3], (1 - t) * 0.8); }
  light(g, false);
  each(o, 11, 0.4, 0.56, (i, t) => { const q = i * 0.9 + t * 4, d = (24 + 80 * t) * o.s; picture(g, "butterfly", o.x + Math.cos(q) * d, o.y + 20 * o.s + Math.sin(q) * d * 0.5 - t * 60 * o.s, (26 + o.R(i) * 18) * o.s, { a: swell(t), wide: 0.35 + 0.65 * Math.abs(Math.sin(t * 30 + i)), turn: Math.sin(t * 6 + i) * 0.3 }); });
  light(g); each(o, 26, 0.6, 0.36, (i, t) => twinkle(g, o.x + (o.R(i + 60) - 0.5) * 170 * o.s, o.y + (o.R(i + 90) - 0.5) * 150 * o.s, (5 + o.R(i) * 7) * o.s, i % 2 ? "#ffffff" : cols[i % 3], swell(t), t * 2), 130);
}

export const MAGIC: Record<string, Effect> = {
  firepillar: { name: "Pillar of fire", group: FIRE, ms: 1400, hit: 0.16, color: "#ff8a30", draw: firepillar },
  firering: { name: "Ring of fire", group: FIRE, ms: 1450, hit: 0.52, color: "#ff8a30", draw: firering },
  phoenix: { name: "Firebird", group: FIRE, ms: 1900, hit: 0.46, color: "#ff8a30", draw: phoenix, art: ["phoenix", "feather"] },
  dragonfire: { name: "Dragon breath", group: FIRE, ms: 1800, hit: 0.34, color: "#ff8a30", draw: dragonfire, art: ["dragon"] },
  eruption: { name: "Lava burst", group: FIRE, ms: 1500, hit: 0.2, color: "#ff8a30", draw: eruption },
  blizzard: { name: "Blizzard", group: ICE, ms: 1700, hit: 0.34, color: "#8edcff", draw: blizzard, art: ["snowflake"] },
  icicles: { name: "Falling icicles", group: ICE, ms: 1350, hit: 0.22, color: "#8edcff", draw: icicles, art: ["icicle"] },
  frozen: { name: "Frozen solid", group: ICE, ms: 1700, hit: 0.72, color: "#8edcff", draw: frozen, art: ["snowflake"] },
  wave: { name: "Great wave", group: ICE, ms: 1500, hit: 0.44, color: "#5ab4ff", draw: wave },
  bubbles: { name: "Bubbles", group: ICE, ms: 1450, hit: 0.44, color: "#8ad0ff", draw: bubbles, art: ["bubble"] },
  geyser: { name: "Geyser", group: ICE, ms: 1300, hit: 0.2, color: "#8cd0ff", draw: geyser },
  storm: { name: "Thunderstorm", group: SKY, ms: 1700, hit: 0.24, color: "#fff06a", draw: storm, art: ["cloud"] },
  orb: { name: "Ball lightning", group: SKY, ms: 1350, hit: 0.6, color: "#8ab8ff", draw: orb },
  gale: { name: "Blades of wind", group: SKY, ms: 1250, hit: 0.2, color: "#a8f0cc", draw: gale, art: ["leaf"] },
  quake: { name: "Earthquake", group: LAND, ms: 1600, hit: 0.12, color: "#d8a868", draw: quake },
  boulder: { name: "Falling boulder", group: LAND, ms: 1350, hit: 0.3, color: "#d8a868", draw: boulder, art: ["stone"] },
  vines: { name: "Thorny vines", group: LAND, ms: 1500, hit: 0.4, color: "#7cd858", draw: vines, art: ["leaf", "rose"] },
  petals: { name: "Dance of petals", group: LAND, ms: 1450, hit: 0.44, color: "#ff9ac8", draw: swirl("petal", 34, 20, "#ff8ab8", "#ffc0dc"), art: ["petal"] },
  leaves: { name: "Storm of leaves", group: LAND, ms: 1350, hit: 0.44, color: "#8adc68", draw: swirl("leaf", 34, 22, "#58c868", "#d0ff9a"), art: ["leaf"] },
  sandstorm: { name: "Sandstorm", group: LAND, ms: 1500, hit: 0.34, color: "#e8c080", draw: sandstorm },
  spores: { name: "Mushroom spores", group: LAND, ms: 1500, hit: 0.36, color: "#b868e0", draw: spores, art: ["mushroom"] },
  sunburst: { name: "Blazing sun", group: HOLY, ms: 1600, hit: 0.42, color: "#ffc040", draw: sunburst, art: ["sun"] },
  moonlight: { name: "Moonlight", group: HOLY, ms: 1700, hit: 0.4, color: "#a8c4ff", draw: moonlight, art: ["moon", "butterfly"] },
  judgement: { name: "Sword of judgement", group: HOLY, ms: 1700, hit: 0.36, color: "#ffe48a", draw: judgement, art: ["holysword"] },
  grandcross: { name: "Great cross of light", group: HOLY, ms: 1500, hit: 0.3, color: "#ffe48a", draw: grandcross, art: ["cross"] },
  prism: { name: "Rainbow burst", group: HOLY, ms: 1400, hit: 0.38, color: "#ffffff", draw: prism, art: ["gem"] },
  feathers: { name: "Falling feathers", group: HOLY, ms: 1600, hit: 0.44, color: "#fff0b8", draw: feathers, art: ["feather"] },
  blackhole: { name: "Black hole", group: DARK, ms: 1900, hit: 0.82, color: "#9a5cff", draw: blackhole },
  drain: { name: "Draining", group: DARK, ms: 1500, hit: 0.14, color: "#ff5a7a", draw: drain },
  curse: { name: "Curse", group: DARK, ms: 1600, hit: 0.57, color: "#a45cff", draw: curse, art: ["skull", "rune1", "rune2", "rune3", "rune4"] },
  ghosts: { name: "Restless spirits", group: DARK, ms: 1650, hit: 0.3, color: "#9adcff", draw: swarm("ghost", 8, 58, "#0c1430", 0), art: ["ghost"] },
  bats: { name: "Swarm of bats", group: DARK, ms: 1450, hit: 0.28, color: "#b070ff", draw: swarm("bat", 13, 44, "#160a26", 46), art: ["bat"] },
  grasp: { name: "Grasping hands", group: DARK, ms: 1550, hit: 0.48, color: "#9a5cff", draw: grasp, art: ["hand"] },
  meteors: { name: "Meteor shower", group: STARS, ms: 1900, hit: 0.2, color: "#ff8a30", draw: meteors },
  starfall: { name: "Falling stars", group: STARS, ms: 1600, hit: 0.24, color: "#ffe48a", draw: starfall, art: ["star"] },
  nova: { name: "Exploding star", group: STARS, ms: 1900, hit: 0.42, color: "#8a9cff", draw: nova, art: ["star"] },
  runes: { name: "Circle of signs", group: STARS, ms: 1700, hit: 0.61, color: "#a894ff", draw: runes, art: ["rune1", "rune2", "rune3", "rune4"] },
  gate: { name: "Magic gate", group: STARS, ms: 1700, hit: 0.52, color: "#a07cff", draw: gate },
  time: { name: "Clockwork", group: STARS, ms: 1600, hit: 0.64, color: "#8ad0ff", draw: time, art: ["clock", "gear"] },
  dream: { name: "Dream butterflies", group: STARS, ms: 1600, hit: 0.4, color: "#d0a0ff", draw: dream, art: ["butterfly"] },
};
