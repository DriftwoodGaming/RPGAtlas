/* RPGAtlas — src/shared/effects-blows.ts
   Painted battle effects, part 2: weapons, fists, beasts and gunpowder.
   Each effect is a pure function of time, see battle-effects.ts.
   Copyright (C) 2026 RPGAtlas contributors — GPL-3.0-or-later (see LICENSE). */

import { picture } from "./effect-art.js";
import {
  TAU, cracks, crescent, each, glow, impact, jagged, light, mix, out, part, pool, puffs, ring, rock, shade, shape, sideOf, sigil, sparks, streak, swell, twinkle,
  type Effect, type G, type Shot,
} from "./effect-brushes.js";

const GROUP = "Blows and weapons";

/** One straight cut of light through (x, y). */
function gash(g: G, o: Shot, x: number, y: number, turn: number, len: number, wide: number, t: number, color: string): void {
  if (t <= 0 || t >= 1) return;
  const c = Math.cos(turn), s = Math.sin(turn), head = mix(-1, 1, out(part(t, 0, 0.35))), tail = mix(-1, 1, part(t, 0.3, 1)), a = 1 - part(t, 0.5, 1);
  if (head - tail < 0.02) return;
  const mid = (head + tail) / 2, L = len * o.s, W = wide * o.s * Math.min(1, head - tail);
  for (const [k, col, al] of [[1, color, 0.55], [0.62, shade(color, 0.35), 0.8], [0.3, "#ffffff", 1]] as const) {
    shape(g, [[x + c * L * tail, y + s * L * tail], [x + c * L * mid - s * W * k, y + s * L * mid + c * W * k], [x + c * L * head, y + s * L * head], [x + c * L * mid + s * W * k, y + s * L * mid - c * W * k]], col, a * al);
  }
}
/** A burst drawn like in a comic: a jagged star. */
function star(g: G, o: Shot, x: number, y: number, r: number, t: number, color: string, seed: number): void {
  if (t <= 0 || t >= 1) return;
  const pts: number[][] = [], n = 16, k = r * o.s * (0.55 + out(t) * 0.6);
  for (let i = 0; i < n; i++) { const q = (i * TAU) / n + seed, d = i % 2 ? k * 0.42 : k * (0.75 + o.R(seed + i) * 0.45); pts.push([x + Math.cos(q) * d, y + Math.sin(q) * d]); }
  shape(g, pts, color, (1 - t) * 0.85);
  shape(g, pts.map(([u, v]) => [mix(x, u, 0.6), mix(y, v, 0.6)]), "#ffffff", 1 - t);
}

function flurry(g: G, o: Shot): void {
  light(g);
  glow(g, o.x, o.y, 70 * o.s, o.color, swell(o.p, 0.2, 0.4) * 0.35);
  for (let i = 0; i < 8; i++) {
    const at = i * 0.085, turn = (i % 2 ? 0.75 : -0.75) + (o.R(i) - 0.5) * 0.9, x = o.x + (o.R(i + 20) - 0.5) * 40 * o.s, y = o.y + (o.R(i + 40) - 0.5) * 50 * o.s;
    gash(g, o, x, y, turn, 74, 9, part(o.p, at, at + 0.3), o.color);
    const t = part(o.p, at + 0.05, at + 0.22);
    if (t > 0 && t < 1) twinkle(g, x, y, 24 * o.s * swell(t), "#ffffff", 1 - t, i);
  }
  sparks(g, o, part(o.p, 0.1, 0.6), 14, 74, ["#ffffff", o.color, "#ffe9a8"], 3);
  sparks(g, o, part(o.p, 0.45, 1), 16, 86, ["#ffffff", o.color, "#ffe9a8"], 60);
  impact(g, o, part(o.p, 0.62, 0.95), o.color, 54);
}
function crosscut(g: G, o: Shot): void {
  light(g);
  gash(g, o, o.x, o.y, 0.8, 104, 14, part(o.p, 0, 0.72), o.color);
  gash(g, o, o.x, o.y, Math.PI - 0.8, 104, 14, part(o.p, 0.16, 0.88), o.color);
  const t = part(o.p, 0.3, 0.8);
  impact(g, o, t, o.color, 72);
  if (t > 0) twinkle(g, o.x, o.y, 84 * o.s * swell(t, 0.15, 0.8), "#ffffff", 1 - t, Math.PI / 4);
  sparks(g, o, part(o.p, 0.32, 1), 24, 100, ["#ffffff", o.color, "#ffe9a8"], 11);
}
function whirl(g: G, o: Shot): void { // a blade spun all the way round
  const a = swell(o.p, 0.1, 0.25), spin = out(o.p) * TAU * 2.6, rx = 86 * o.s, ry = 32 * o.s;
  light(g, false);
  puffs(g, o, part(o.p, 0.1, 0.95), 10, "#c9c0a4", 0.5, 86, 14, o.foot, 7);
  light(g);
  for (const [dy, k, d] of [[0, 1, 0], [-20, 0.8, 1.1], [16, 0.86, 2.4]]) {
    crescent(g, o.x, o.y + dy * o.s, rx * k, ry * k, 0, spin + d, spin + d + 3.4, 17 * o.s * k, o.color, a * 0.7);
    crescent(g, o.x, o.y + dy * o.s, rx * k * 0.97, ry * k * 0.94, 0, spin + d + 0.7, spin + d + 3.4, 7 * o.s * k, "#ffffff", a);
  }
  light(g, false);
  const q = spin + 3.5, behind = Math.sin(q) < 0;
  picture(g, "sword", o.x + Math.cos(q) * rx * 0.94, o.y + Math.sin(q) * ry * 0.94, 62 * o.s * (behind ? 0.85 : 1.1), { turn: q + Math.PI / 2 + 0.5, a: a * (behind ? 0.7 : 1) });
  light(g);
  sparks(g, o, part(o.p, 0.12, 0.6), 14, 90, ["#ffffff", o.color, "#ffe9a8"], 4);
  sparks(g, o, part(o.p, 0.4, 0.95), 14, 100, ["#ffffff", o.color, "#ffe9a8"], 70);
}
function rising(g: G, o: Shot): void {
  light(g, false);
  puffs(g, o, part(o.p, 0.02, 0.6), 8, "#c9b894", 0.7, 52, 18, o.foot, 9);
  light(g);
  const side = sideOf(o), t = part(o.p, 0, 0.75), head = mix(1.5, -1.9, out(part(t, 0, 0.5))), tail = mix(1.5, -1.7, part(t, 0.3, 1)), a = 1 - part(t, 0.55, 1);
  for (const [w, c, k] of [[34, o.color, 0.5], [20, shade(o.color, 0.3), 0.8], [9, "#ffffff", 1]] as const) {
    g.save(); g.translate(o.x + side * 44 * o.s, o.y); g.scale(-side, 1);
    crescent(g, 0, 0, 66 * o.s, 92 * o.s, 0, tail, head, w * o.s, c, a * k);
    g.restore();
  }
  each(o, 14, 0.4, 0.36, (i, u) => { const x = o.x + (o.R(i + 30) - 0.5) * 76 * o.s, y = o.foot - out(u) * 170 * o.s; streak(g, x, y + 46 * o.s, x, y, 5 * o.s, i % 2 ? "#ffffff" : o.color, 1 - u); });
  impact(g, o, part(o.p, 0.16, 0.6), o.color, 50);
  sparks(g, o, part(o.p, 0.18, 0.95), 18, 84, ["#ffffff", o.color, "#ffe9a8"], 15, -40);
}
function punches(g: G, o: Shot): void {
  const side = sideOf(o), n = 6;
  for (let i = 0; i < n; i++) {
    const last = i === n - 1, at = i * 0.105, t = part(o.p, at, at + (last ? 0.4 : 0.24));
    if (t <= 0 || t >= 1) continue;
    const hx = o.x + (last ? 0 : (o.R(i) - 0.5) * 56 * o.s), hy = o.y + (last ? 0 : (o.R(i + 9) - 0.5) * 64 * o.s), k = part(t, 0, 0.35), back = part(t, 0.55, 1), size = (last ? 86 : 54) * o.s;
    light(g);
    star(g, o, hx, hy, last ? 78 : 44, part(t, 0.28, 1), last ? "#ff9a3c" : "#ffd05a", i * 3);
    streak(g, hx + side * 100 * o.s, hy, hx + side * 14 * o.s, hy, 24 * o.s, "#ffffff", (1 - t) * 0.5);
    light(g, false);
    picture(g, "fist", hx + side * (mix(74, 12, k * k) + back * 26) * o.s, hy, size, { turn: (side < 0 ? 1 : -1) * Math.PI / 2, flip: side > 0, a: 1 - part(t, 0.7, 1) });
  }
  light(g);
  impact(g, o, part(o.p, 0.64, 0.98), "#ffb060", 74);
  sparks(g, o, part(o.p, 0.62, 1), 22, 104, ["#fff4cf", "#ffc85a", "#ef694f"], 41);
}
function bite(g: G, o: Shot): void {
  const shut = part(o.p, 0.08, 0.3), k = shut * shut, after = part(o.p, 0.3, 0.95), a = swell(o.p, 0.1, 0.28), gap = mix(66, 15, k) + Math.sin(after * 24) * 3 * (1 - after), size = 128 * o.s;
  light(g, false);
  glow(g, o.x, o.y, 92 * o.s, "#2a0818", a * 0.6);
  picture(g, "jaws", o.x, o.y - gap * o.s, size, { a });
  picture(g, "jaws", o.x, o.y + gap * o.s, size, { a, turn: Math.PI, flip: true });
  light(g);
  for (const dir of [-1, 1]) for (let i = 0; i < 4; i++) { const x = o.x + dir * (16 + i * 13) * o.s; streak(g, x, o.y - 26 * o.s, x + dir * 5 * o.s, o.y + 26 * o.s, 9 * o.s, o.color, part(o.p, 0.28, 0.3) * (1 - part(o.p, 0.36, 0.6))); }
  impact(g, o, part(o.p, 0.28, 0.66), o.color, 66);
  sparks(g, o, part(o.p, 0.29, 0.95), 22, 90, ["#ffffff", "#ffd9c0", o.color], 8);
}
function maul(g: G, o: Shot): void { // a great paw raking down
  const side = sideOf(o);
  for (let n = 0; n < 2; n++) {
    const t = part(o.p, n * 0.24, n * 0.24 + 0.6), dir = n ? -side : side;
    if (t <= 0 || t >= 1) continue;
    const k = out(part(t, 0, 0.42)), at = (u: number, off: number) => [o.x + dir * (mix(64, -46, u) + off * 0.5) * o.s, o.y + mix(-78, 56, u) * o.s + Math.abs(off) * 0.2 * o.s];
    light(g);
    for (const off of [-30, -10, 10, 30]) {
      const [x1, y1] = at(k, off), [x0, y0] = at(part(t, 0.3, 1) * 0.8, off), a = 1 - part(t, 0.5, 1);
      streak(g, x0, y0, x1, y1, 18 * o.s, o.color, a * 0.6); streak(g, x0, y0, x1, y1, 7 * o.s, "#ffffff", a);
    }
    light(g, false);
    const [px, py] = at(k, 0);
    picture(g, "claws", px, py - 6 * o.s, 78 * o.s, { turn: Math.PI + dir * 0.7, a: 1 - part(t, 0.36, 0.7) });
  }
  light(g);
  impact(g, o, part(o.p, 0.14, 0.5), o.color, 50); impact(g, o, part(o.p, 0.38, 0.78), o.color, 60);
  sparks(g, o, part(o.p, 0.16, 0.8), 18, 80, ["#ffd9c0", o.color, "#ffffff"], 5); sparks(g, o, part(o.p, 0.4, 1), 18, 90, ["#ffd9c0", o.color, "#ffffff"], 90);
}
function slam(g: G, o: Shot): void { // the war hammer comes down
  const side = sideOf(o), k = part(o.p, 0.02, 0.24), e = k * k * k, after = part(o.p, 0.24, 1), hx = o.x + side * 66 * o.s, hy = o.foot - 4 * o.s, turn = mix(side * 0.62, -side * 1.42, e) + side * 0.3 * Math.sin(k * Math.PI) * (1 - e);
  cracks(g, o, out(part(o.p, 0.24, 0.42)), 104, 1 - part(o.p, 0.7, 1), "#ffb050");
  light(g, false);
  puffs(g, o, part(o.p, 0.24, 1), 12, "#b7a488", 0.8, 96, 34, o.foot, 3);
  if (after < 0.7) {
    const a = 1 - part(after, 0.4, 0.7), len = 74 * o.s, s = Math.sin(turn), c = Math.cos(turn);
    light(g);
    if (k > 0.3 && after < 0.25) for (let i = 1; i < 7; i++) { const q = turn + side * i * 0.13; glow(g, hx + Math.sin(q) * len, hy - Math.cos(q) * len, 22 * o.s, "#ffd890", (1 - i / 7) * 0.4 * (1 - after * 4)); }
    light(g, false);
    picture(g, "hammer", hx + s * len * 0.62, hy - c * len * 0.62, 132 * o.s, { turn, a });
  }
  each(o, 14, 0.04, 0.6, (i, t) => { const q = -Math.PI * (0.08 + 0.84 * o.R(i + 70)), far = (60 + o.R(i + 80) * 60) * o.s; rock(g, o, o.x + Math.cos(q) * far * t * 1.4, o.foot + Math.sin(q) * far * 1.5 * Math.sin(t * Math.PI), (4 + o.R(i) * 6) * o.s, t * 8, i * 9, 1 - part(t, 0.75, 1)); }, 0, 0.23);
  light(g);
  star(g, o, o.x, o.foot - 22 * o.s, 88, part(o.p, 0.23, 0.56), "#ffc860", 2);
  for (const d of [0.23, 0.32]) { const t = part(o.p, d, d + 0.42); if (t > 0 && t < 1) ring(g, o.x, o.foot, 128 * out(t) * o.s, 42 * out(t) * o.s, 9 * o.s * (1 - t), "#ffd890", 1 - t); }
}
function cleave(g: G, o: Shot): void { // an axe, over the shoulder
  const side = sideOf(o), k = part(o.p, 0.04, 0.3), e = k * k, turn = mix(side * 0.95, -side * 1.9, e), px = o.x + side * 58 * o.s, py = o.y + 30 * o.s, L = 76 * o.s, a = 1 - part(o.p, 0.36, 0.56);
  light(g);
  if (k > 0) {
    const steps = 16;
    for (let i = 1; i < steps; i++) { const b = i / steps, q = mix(side * 0.95, turn, 1 - b * 0.7); glow(g, px + Math.sin(q) * L, py - Math.cos(q) * L, 26 * o.s * (1 - b * 0.6), o.color, (1 - b) * 0.35 * a); }
  }
  light(g, false);
  picture(g, "axe", px + Math.sin(turn) * L * 0.66, py - Math.cos(turn) * L * 0.66, 122 * o.s, { turn, a: a * part(o.p, 0, 0.08) });
  light(g);
  gash(g, o, o.x, o.y, Math.PI / 2 + side * 0.16, 100, 16, part(o.p, 0.2, 0.86), o.color);
  impact(g, o, part(o.p, 0.24, 0.66), "#ffd890", 66);
  sparks(g, o, part(o.p, 0.24, 1), 26, 100, ["#ffffff", "#ffc85a", o.color], 27);
  light(g, false);
  puffs(g, o, part(o.p, 0.26, 1), 8, "#b7a488", 0.6, 60, 18, o.foot, 50);
}
function impale(g: G, o: Shot): void { // spears out of the ground
  const n = 7;
  light(g, false);
  glow(g, o.x, o.foot, 88 * o.s, "#120a1a", swell(o.p, 0.1, 0.3) * 0.75, 26 * o.s);
  g.save(); g.beginPath(); g.rect(o.x - 220 * o.s, o.foot - 400 * o.s, 440 * o.s, 406 * o.s); g.clip();
  for (let i = 0; i < n; i++) {
    const kk = [0, 6, 1, 5, 2, 4, 3][i], u = kk / (n - 1) * 2 - 1, t0 = 0.08 + Math.abs(u) * 0.14, up = out(part(o.p, t0, t0 + 0.1)) * (1 - part(o.p, 0.72, 0.94)), size = (136 - Math.abs(u) * 34) * o.s;
    if (up > 0.02) picture(g, "spear", o.x + u * 50 * o.s, o.foot + (1 - up) * size * 0.9 - size * 0.4, size, { turn: u * 0.42 });
  }
  g.restore();
  light(g);
  impact(g, o, part(o.p, 0.1, 0.5), o.color, 56);
  sparks(g, o, part(o.p, 0.1, 0.8), 20, 88, ["#ffffff", o.color, "#ffe9a8"], 33);
  light(g, false);
  puffs(g, o, part(o.p, 0.06, 0.8), 10, "#b7a488", 0.7, 76, 24, o.foot, 13);
}
/** Weapons raining from the sky and sticking in the ground. */
const rain = (key: string, n: number, slant: number, size: number, glowing: boolean) => (g: G, o: Shot): void => {
  const side = sideOf(o);
  light(g, false);
  glow(g, o.x, o.foot, 96 * o.s, glowing ? shade(o.color, -0.6) : "#1a1420", swell(o.p, 0.15, 0.35) * 0.5, 30 * o.s);
  for (let i = 0; i < n; i++) {
    const t0 = 0.02 + (i / n) * 0.46 + o.R(i) * 0.03, fall = part(o.p, t0, t0 + 0.1), stuck = part(o.p, t0 + 0.1, t0 + 0.2), a = 1 - part(o.p, Math.max(0.72, t0 + 0.26), 0.97);
    if (fall <= 0 || a <= 0) continue;
    const gx = o.x + (((i * 5) % n) / Math.max(1, n - 1) * 2 - 1) * 78 * o.s, gy = o.foot + (o.R(i + 60) - 0.4) * 24 * o.s, S = size * o.s, dx = side * slant, tall = Math.min(o.foot - o.sky + 60, 420 * o.s);
    const x = gx + dx * tall * (1 - fall), y = gy - S * 0.4 - tall * (1 - fall), turn = Math.PI + Math.atan(dx) + Math.sin(stuck * 26) * 0.09 * (1 - stuck);
    light(g);
    if (fall < 1) streak(g, x + dx * 120 * o.s, y - 120 * o.s, x, y, 13 * o.s, o.color, 0.6);
    if (stuck > 0 && stuck < 1) { glow(g, gx, gy, 30 * o.s * (1 + stuck), glowing ? o.color : "#ffe2a0", 1 - stuck); ring(g, gx, gy, 32 * out(stuck) * o.s, 11 * out(stuck) * o.s, 4 * o.s * (1 - stuck), "#ffffff", 1 - stuck); }
    if (glowing) glow(g, x, y, S * 0.5, o.color, 0.3 * a);
    light(g, false);
    picture(g, key, x, y, S, { turn, a });
  }
  light(g);
  sparks(g, o, part(o.p, 0.12, 0.5), 14, 90, ["#ffffff", o.color, "#ffe9a8"], 22); sparks(g, o, part(o.p, 0.4, 0.85), 16, 96, ["#ffffff", o.color, "#ffe9a8"], 95);
};
function knives(g: G, o: Shot): void { // a fan of throwing knives
  const side = sideOf(o);
  for (let i = 0; i < 7; i++) {
    const t = part(o.p, i * 0.05, i * 0.05 + 0.24), u = i - 3, hx = o.x + (o.R(i) - 0.5) * 34 * o.s, hy = o.y + (o.R(i + 9) - 0.5) * 66 * o.s, hit = part(o.p, i * 0.05 + 0.24, i * 0.05 + 0.46);
    const at = (k: number) => [hx + side * 190 * (1 - k) * o.s, hy + u * 26 * (1 - k) * o.s];
    if (t > 0 && t < 1) {
      const [x, y] = at(t), [bx, by] = at(Math.max(0, t - 0.4)), turn = Math.atan2(hy - by, hx - bx) + Math.PI / 2;
      light(g); streak(g, bx, by, x, y, 10 * o.s, o.color, 0.7);
      light(g, false); picture(g, "dagger", x, y, 50 * o.s, { turn });
    }
    light(g);
    if (hit > 0 && hit < 1) { twinkle(g, hx, hy, 34 * o.s * swell(hit, 0.2, 0.7), "#ffffff", 1 - hit, i); glow(g, hx, hy, 26 * o.s, o.color, 1 - hit); }
  }
  light(g);
  impact(g, o, part(o.p, 0.5, 0.9), o.color, 52);
  sparks(g, o, part(o.p, 0.28, 0.95), 24, 82, ["#ffffff", o.color, "#ffe9a8"], 17);
}
function gunshot(g: G, o: Shot): void {
  const side = sideOf(o);
  for (let i = 0; i < 3; i++) {
    const at = i * 0.17, t = part(o.p, at, at + 0.12), hit = part(o.p, at + 0.05, at + 0.38), hx = o.x + (i - 1) * 15 * o.s, hy = o.y + [-14, 16, 0][i] * o.s;
    light(g);
    if (t > 0 && t < 1) { streak(g, hx + side * 240 * o.s, hy - 6 * o.s, hx, hy, 8 * o.s, "#ffe9a0", 1 - t); streak(g, hx + side * 240 * o.s, hy - 6 * o.s, hx, hy, 3 * o.s, "#ffffff", 1 - t); }
    star(g, o, hx, hy, i === 2 ? 58 : 38, hit, "#ffb040", i * 5);
    light(g, false);
    if (hit > 0 && hit < 1) for (let k = 0; k < 4; k++) glow(g, hx + (o.R(i * 9 + k) - 0.5) * 30 * o.s, hy - hit * 36 * o.s, (10 + 16 * hit) * o.s, "#8a8490", (1 - hit) * 0.5);
  }
  light(g);
  sparks(g, o, part(o.p, 0.05, 0.5), 14, 70, ["#fff4cf", "#ffc85a", "#ffffff"], 2); sparks(g, o, part(o.p, 0.38, 0.9), 20, 90, ["#fff4cf", "#ffc85a", "#ffffff"], 55);
}
function explosion(g: G, o: Shot): void {
  const cy = o.foot - 40 * o.s, t = part(o.p, 0.02, 0.6);
  light(g, false);
  each(o, 22, 0.16, 0.68, (i, u) => { // smoke, rolling up
    const q = o.R(i + 20) * TAU, d = out(u) * (34 + o.R(i + 40) * 62) * o.s;
    glow(g, o.x + Math.cos(q) * d, cy + Math.sin(q) * d * 0.7 - u * 56 * o.s, (22 + o.R(i + 60) * 22) * o.s * (0.6 + u), i % 3 ? "#30262c" : "#5a4a48", swell(u, 0.15, 0.6) * 0.85);
  }, 0, 0.1);
  light(g);
  pool(g, o, 130, "#ff7a28", swell(o.p, 0.05, 0.6));
  for (let i = 0; i < 16; i++) { // the ball of fire
    const q = (i * TAU) / 16 + o.R(i), d = out(t) * (28 + o.R(i + 10) * 34) * o.s, r = (30 + o.R(i + 30) * 18) * o.s * Math.sin(Math.PI * Math.min(1, t * 0.8 + 0.2));
    glow(g, o.x + Math.cos(q) * d, cy + Math.sin(q) * d * 0.8 - t * 18 * o.s, r, ["#ff4a18", "#ff8a28", "#ffc850"][i % 3], (1 - t) * 0.9);
  }
  glow(g, o.x, cy, 96 * o.s * (0.4 + out(t)), "#ffd070", (1 - t) * 0.8); glow(g, o.x, cy, 60 * o.s, "#ffffff", 1 - part(o.p, 0.02, 0.26));
  star(g, o, o.x, cy, 118, part(o.p, 0, 0.3), "#ffb040", 6);
  for (const d of [0, 0.08]) { const u = part(o.p, d, d + 0.42); if (u > 0 && u < 1) ring(g, o.x, o.foot, 150 * out(u) * o.s, 48 * out(u) * o.s, 10 * o.s * (1 - u), "#ffe0a0", 1 - u); }
  light(g, false);
  each(o, 12, 0.05, 0.62, (i, u) => { const q = -Math.PI * (0.05 + 0.9 * o.R(i + 170)), far = (80 + o.R(i + 180) * 70) * o.s; rock(g, o, o.x + Math.cos(q) * far * u * 1.4, cy + Math.sin(q) * far * 1.2 * Math.sin(u * 2.6) + 40 * u * u * o.s, (4 + o.R(i) * 5) * o.s, u * 10, i * 7, 1 - part(u, 0.7, 1), "#5a4a48", "#8a7468"); }, 200);
  light(g);
  sparks(g, o, part(o.p, 0.03, 0.7), 30, 140, ["#fff4cf", "#ffb840", "#ff6a28"], 44, 60);
}
function bombs(g: G, o: Shot): void {
  const side = sideOf(o), t = part(o.p, 0, 0.3);
  if (t < 1) {
    const x = o.x + side * 170 * (1 - t) * o.s, y = o.foot - 24 * o.s - Math.sin(t * Math.PI) * 110 * o.s;
    light(g, false); picture(g, "bomb", x, y, 58 * o.s, { turn: t * 7 * -side });
    light(g); glow(g, x, y - 26 * o.s, 20 * o.s, "#ffd060", 0.5 + 0.4 * Math.sin(o.p * 90));
  }
  if (o.p > 0.3) explosion(g, { ...o, p: part(o.p, 0.3, 1) });
}
function reap(g: G, o: Shot): void {
  const side = sideOf(o), k = part(o.p, 0.16, 0.42), e = k * k * (3 - 2 * k), turn = mix(side * 1.7, -side * 1.9, e), a = swell(o.p, 0.12, 0.3), px = o.x + side * 20 * o.s, py = o.y + 46 * o.s, L = 80 * o.s;
  light(g, false);
  glow(g, o.x, o.y, 120 * o.s, "#160a26", a * 0.8);
  picture(g, "skull", o.x, o.y - 52 * o.s - o.p * 14 * o.s, 84 * o.s, { a: swell(o.p, 0.3, 0.4) * 0.5, tint: "#8a6ac8" });
  light(g);
  for (let i = 1; i < 20; i++) { const q = mix(side * 1.7, turn, 1 - i / 22); if (e > 0.02) glow(g, px + Math.sin(q) * L * 1.1, py - Math.cos(q) * L * 1.1, 30 * o.s * (1 - i / 26), o.color, (1 - i / 20) * 0.4 * (1 - part(o.p, 0.42, 0.7))); }
  light(g, false);
  picture(g, "scythe", px + Math.sin(turn) * L * 0.6, py - Math.cos(turn) * L * 0.6, 150 * o.s, { turn: turn + side * 0.2, flip: side < 0, a: a * (1 - part(o.p, 0.5, 0.72)) });
  light(g);
  gash(g, o, o.x, o.y, side * 0.14, 128, 15, part(o.p, 0.28, 0.86), o.color);
  impact(g, o, part(o.p, 0.32, 0.74), o.color, 76);
  sparks(g, o, part(o.p, 0.32, 1), 22, 100, ["#e8b8ff", o.color, "#ffffff"], 61, -20);
}
/** A beam from the attacker (o.to) into the target. */
function beam(g: G, o: Shot): void {
  const load = part(o.p, 0, 0.26), on = part(o.p, 0.24, 0.32) * (1 - part(o.p, 0.74, 0.92)), sx = o.to.x, sy = o.to.y, dx = o.x - sx, dy = o.y - sy, d = Math.hypot(dx, dy) || 1, ux = dx / d, uy = dy / d, x0 = sx + ux * 26 * o.s, y0 = sy + uy * 26 * o.s;
  light(g);
  glow(g, x0, y0, (18 + 30 * load) * o.s, o.color, swell(o.p, 0.12, 0.2)); glow(g, x0, y0, (6 + 16 * load) * o.s, "#ffffff", swell(o.p, 0.12, 0.2));
  if (load < 1) each(o, 16, 0.12, 0.16, (i, t) => { const q = o.R(i + 30) * TAU, r = (1 - t) * 62 * o.s; streak(g, x0 + Math.cos(q) * r * 1.3, y0 + Math.sin(q) * r * 1.3, x0 + Math.cos(q) * r, y0 + Math.sin(q) * r, 5 * o.s, i % 2 ? "#ffffff" : o.color, t); });
  if (on > 0.01) {
    const reach = out(part(o.p, 0.24, 0.32));
    for (const [w, c, a] of [[30, o.color, 0.35], [19, o.color, 0.65], [9, "#ffffff", 0.95]] as const) {
      const l: number[][] = [], r: number[][] = [];
      for (let i = 0; i <= 18; i++) { const t = (i / 18) * reach, ww = w * o.s * on * (0.82 + 0.18 * Math.sin(i * 1.1 - o.p * 60)) * (i ? 1 : 0.5), x = mix(x0, o.x, t), y = mix(y0, o.y, t); l.push([x - uy * ww, y + ux * ww]); r.unshift([x + uy * ww, y - ux * ww]); }
      shape(g, l.concat(r), c, a * on);
    }
    for (let i = 0; i < 2; i++) jagged(g, { ...o, s: o.s * 0.8 }, x0, y0, mix(x0, o.x, reach), mix(y0, o.y, reach), 1.2, o.color, on * 0.8, i * 40 + (o.calm ? 0 : Math.floor(o.p * 26) * 7));
    glow(g, o.x, o.y, (58 + Math.sin(o.p * 70) * 6) * o.s * on, o.color, 0.95); glow(g, o.x, o.y, 32 * o.s * on, "#ffffff", 0.95);
  }
  sparks(g, o, part(o.p, 0.3, 0.62), 20, 90, ["#ffffff", o.color], 21); sparks(g, o, part(o.p, 0.52, 0.98), 24, 110, ["#ffffff", o.color], 81);
  impact(g, o, part(o.p, 0.7, 1), o.color, 86);
}
function cardthrow(g: G, o: Shot): void {
  const side = sideOf(o);
  for (let i = 0; i < 5; i++) {
    const t = part(o.p, i * 0.06, i * 0.06 + 0.3), hx = o.x + (i - 2) * 13 * o.s, hy = o.y + (o.R(i) - 0.5) * 60 * o.s;
    if (t > 0 && t < 1) { const x = hx + side * 180 * (1 - t) * o.s, y = hy - Math.sin(t * Math.PI) * (20 + i * 12) * o.s; light(g); streak(g, x + side * 46 * o.s, y, x, y, 12 * o.s, o.color, 0.6); light(g, false); picture(g, "card", x, y, 46 * o.s, { turn: t * 15 + i }); }
  }
  light(g);
  sigil(g, o.x, o.y, 74 * o.s * out(part(o.p, 0.4, 0.62)), o.p * 6, o.color, swell(part(o.p, 0.4, 1), 0.15, 0.4), 1);
  impact(g, o, part(o.p, 0.4, 0.8), o.color, 74);
  each(o, 16, 0.1, 0.44, (i, t) => { const q = o.R(i + 50) * TAU, d = out(t) * 96 * o.s; twinkle(g, o.x + Math.cos(q) * d, o.y + Math.sin(q) * d, 9 * o.s, i % 2 ? "#ffffff" : o.color, 1 - t, t * 4); }, 0, 0.4);
}

export const BLOWS: Record<string, Effect> = {
  flurry: { name: "Flurry of cuts", group: GROUP, ms: 1100, hit: 0.12, color: "#9ad0ff", draw: flurry },
  crosscut: { name: "Cross cut", group: GROUP, ms: 950, hit: 0.3, color: "#8fc4ff", draw: crosscut },
  whirl: { name: "Spinning blade", group: GROUP, ms: 1050, hit: 0.2, color: "#9ad0ff", draw: whirl, art: ["sword"] },
  rising: { name: "Rising slash", group: GROUP, ms: 900, hit: 0.18, color: "#8fe0ff", draw: rising },
  punches: { name: "Flying fists", group: GROUP, ms: 1150, hit: 0.1, color: "#ffc85a", draw: punches, art: ["fist"] },
  bite: { name: "Snapping jaws", group: GROUP, ms: 950, hit: 0.29, color: "#ff5a6a", draw: bite, art: ["jaws"] },
  maul: { name: "Raking paws", group: GROUP, ms: 1050, hit: 0.16, color: "#ff7a50", draw: maul, art: ["claws"] },
  slam: { name: "Hammer slam", group: GROUP, ms: 1250, hit: 0.24, color: "#ffc860", draw: slam, art: ["hammer"] },
  cleave: { name: "Axe cleave", group: GROUP, ms: 1050, hit: 0.26, color: "#ff9a6a", draw: cleave, art: ["axe"] },
  impale: { name: "Spears from below", group: GROUP, ms: 1200, hit: 0.14, color: "#d8e4ff", draw: impale, art: ["spear"] },
  swordrain: { name: "Rain of swords", group: GROUP, ms: 1500, hit: 0.16, color: "#9ac8ff", draw: rain("sword", 11, 0, 84, false), art: ["sword"] },
  lightrain: { name: "Rain of light swords", group: GROUP, ms: 1500, hit: 0.16, color: "#ffe48a", draw: rain("holysword", 11, 0, 92, true), art: ["holysword"] },
  darkrain: { name: "Rain of cursed swords", group: GROUP, ms: 1500, hit: 0.16, color: "#a45cff", draw: rain("darksword", 11, 0, 92, true), art: ["darksword"] },
  arrowrain: { name: "Rain of arrows", group: GROUP, ms: 1350, hit: 0.14, color: "#d8f090", draw: rain("arrow", 17, 0.32, 66, false), art: ["arrow"] },
  knives: { name: "Fan of knives", group: GROUP, ms: 1000, hit: 0.24, color: "#b8d0ff", draw: knives, art: ["dagger"] },
  cards: { name: "Magic cards", group: GROUP, ms: 1150, hit: 0.42, color: "#c89aff", draw: cardthrow, art: ["card"] },
  gunshot: { name: "Gunshots", group: GROUP, ms: 900, hit: 0.06, color: "#ffc85a", draw: gunshot },
  bomb: { name: "Thrown bomb", group: GROUP, ms: 1700, hit: 0.32, color: "#ff8a30", draw: bombs, art: ["bomb"] },
  explosion: { name: "Explosion", group: GROUP, ms: 1300, hit: 0.05, color: "#ff8a30", draw: explosion },
  reap: { name: "Reaper's scythe", group: GROUP, ms: 1250, hit: 0.34, color: "#a45cff", draw: reap, art: ["scythe", "skull"] },
  beam: { name: "Beam", group: GROUP, ms: 1500, hit: 0.32, color: "#6ad0ff", draw: beam },
};
