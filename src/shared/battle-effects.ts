/* RPGAtlas — src/shared/battle-effects.ts
   The painted battle effects: flames, ice, lightning, sword arcs, healing light
   and so on, drawn on one canvas that lies over the fighters.

   Each effect is a plain function of time: given how far along it is (0-1) and
   where its target stands, it draws one frame. Nothing is remembered between
   frames, so an effect looks the same in battle, on the map and in the editor's
   preview, at any speed. `hit` in EFFECTS says when the blow lands; battles show
   the damage at that moment.

   Built-in skills pick an effect by element or name (effectForSkill), authors
   place them on a timeline as "effect" items (Database > Animations).
   Copyright (C) 2026 RPGAtlas contributors — GPL-3.0-or-later (see LICENSE). */

import { skillSound, weaponSound } from "./sound-picks.js";

type G = CanvasRenderingContext2D;
/** Where an effect plays: the target's middle, its feet, and its size. */
export interface FxSpot { x: number; y: number; foot: number; w: number; h: number }
interface Shot extends FxSpot {
  /** How far along, 0-1. */
  p: number;
  /** Size of everything: 1 for a hero-sized target. */
  s: number;
  color: string;
  /** Repeatable random number 0-1 for thing number `n`. */
  R: (n: number) => number;
  /** Where a flying effect is heading. */
  to: FxSpot;
  /** What a flying effect is made of. */
  of: string;
  /** Fewer flickers, for players who asked for less motion. */
  calm: boolean;
  /** Top of the screen, for things that come from the sky. */
  sky: number;
}
interface Effect { name: string; ms: number; hit: number; color: string; draw: (g: G, o: Shot) => void }

const TAU = Math.PI * 2;
const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);
/** Progress of the stretch a..b of an effect, 0-1. */
const part = (p: number, a: number, b: number) => clamp01((p - a) / (b - a));
const out = (t: number) => 1 - (1 - t) * (1 - t) * (1 - t);
/** Up and down again: fades in over `i`, out over the last `o`. */
const swell = (t: number, i = 0.2, o = 0.4) => (t <= 0 || t >= 1 ? 0 : Math.min(1, t / i, (1 - t) / o));
const mix = (a: number, b: number, t: number) => a + (b - a) * t;

// ---------- the brushes ----------

const glows = new Map<string, HTMLCanvasElement>();
/** A soft round light. Drawn from a small picture per colour: gradients are slow. */
function glow(g: G, x: number, y: number, r: number, color: string, a: number, ry = r): void {
  if (a <= 0.004 || r <= 0) return;
  let c = glows.get(color);
  if (!c) {
    c = document.createElement("canvas");
    c.width = c.height = 64;
    const q = c.getContext("2d")!;
    const f = q.createRadialGradient(32, 32, 0, 32, 32, 32);
    f.addColorStop(0, color);
    f.addColorStop(0.35, color + "99");
    f.addColorStop(1, color + "00");
    q.fillStyle = f;
    q.fillRect(0, 0, 64, 64);
    if (glows.size > 60) glows.clear();
    glows.set(color, c);
  }
  g.globalAlpha = Math.min(1, a);
  g.drawImage(c, x - r, y - ry, r * 2, ry * 2);
}
function shape(g: G, pts: number[][], color: string, a = 1): void {
  if (a <= 0.004) return;
  g.globalAlpha = Math.min(1, a);
  g.fillStyle = color;
  g.beginPath();
  pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
  g.closePath();
  g.fill();
}
function ring(g: G, x: number, y: number, rx: number, ry: number, width: number, color: string, a: number): void {
  if (a <= 0.004 || width <= 0 || rx <= 0 || ry <= 0) return;
  g.globalAlpha = Math.min(1, a);
  g.strokeStyle = color;
  g.lineWidth = width;
  g.beginPath();
  g.ellipse(x, y, rx, ry, 0, 0, TAU);
  g.stroke();
}
/** A thin line that tapers away at both ends. */
function streak(g: G, x0: number, y0: number, x1: number, y1: number, width: number, color: string, a: number): void {
  const d = Math.hypot(x1 - x0, y1 - y0) || 1, nx = (-(y1 - y0) / d) * width / 2, ny = ((x1 - x0) / d) * width / 2;
  const mx = mix(x0, x1, 0.6), my = mix(y0, y1, 0.6);
  shape(g, [[x0, y0], [mx + nx, my + ny], [x1, y1], [mx - nx, my - ny]], color, a);
}
/** A four-pointed twinkle. */
function twinkle(g: G, x: number, y: number, r: number, color: string, a: number, turn = 0): void {
  const pts: number[][] = [];
  for (let i = 0; i < 8; i++) {
    const q = turn + (i * TAU) / 8, k = i % 2 ? r * 0.16 : r;
    pts.push([x + Math.cos(q) * k, y + Math.sin(q) * k]);
  }
  shape(g, pts, color, a);
}
/** The blade of an arc: thin at the ends, thickest near its head. */
function crescent(g: G, x: number, y: number, rx: number, ry: number, turn: number, a0: number, a1: number, width: number, color: string, a: number): void {
  if (Math.abs(a1 - a0) < 0.02) return;
  const outer: number[][] = [], inner: number[][] = [], c = Math.cos(turn), s = Math.sin(turn);
  for (let i = 0; i <= 22; i++) {
    const t = i / 22, q = mix(a0, a1, t), w = width * Math.pow(Math.sin(Math.PI * Math.pow(t, 1.7)), 0.8);
    const at = (k: number) => {
      const u = Math.cos(q) * (rx - k), v = Math.sin(q) * (ry - k * (ry / rx));
      return [x + u * c - v * s, y + u * s + v * c];
    };
    outer.push(at(0));
    inner.unshift(at(w));
  }
  shape(g, outer.concat(inner), color, a);
}
const light = (g: G, on = true) => { g.globalCompositeOperation = on ? "lighter" : "source-over"; };

/** Sparks thrown out from a point, pulled down as they go. */
function sparks(g: G, o: Shot, t: number, n: number, reach: number, colors: string[], seed = 0, fall = 34): void {
  if (t <= 0 || t >= 1) return;
  for (let i = 0; i < n; i++) {
    const q = o.R(seed + i) * TAU, far = reach * o.s * (0.4 + o.R(seed + i + 50) * 0.75), e = out(t), e0 = out(Math.max(0, t - 0.12));
    const at = (k: number, tt: number) => [o.x + Math.cos(q) * far * k, o.y + Math.sin(q) * far * 0.8 * k + fall * o.s * tt * tt];
    const [x1, y1] = at(e, t), [x0, y0] = at(e0, Math.max(0, t - 0.12));
    streak(g, x0, y0, x1, y1, 3.4 * o.s * (1 - t * 0.6), colors[i % colors.length], 1 - t * t);
  }
}
/** Dust or smoke puffs, drawn as real colour rather than light. */
function puffs(g: G, o: Shot, t: number, n: number, color: string, a: number, spread: number, rise: number, y: number, seed = 0): void {
  if (t <= 0 || t >= 1) return;
  for (let i = 0; i < n; i++) {
    const side = (i / Math.max(1, n - 1)) * 2 - 1 + (o.R(seed + i) - 0.5) * 0.4;
    glow(g, o.x + side * spread * o.s * (0.4 + out(t) * 0.7), y - rise * o.s * t * (0.4 + o.R(seed + i + 30)), (9 + o.R(seed + i + 60) * 12) * o.s * (0.5 + t), color, a * (1 - t));
  }
}
/** A blow landing: a hot flash and a ring of air. */
function impact(g: G, o: Shot, t: number, color: string, r = 46): void {
  if (t <= 0 || t >= 1) return;
  glow(g, o.x, o.y, r * o.s * (0.7 + t * 0.7), color, (1 - t) * 0.85);
  glow(g, o.x, o.y, r * 0.5 * o.s * (1 - t * 0.4), "#ffffff", (1 - t * 1.6) * 0.95);
  ring(g, o.x, o.y, r * o.s * (0.3 + out(t) * 0.95), r * o.s * (0.3 + out(t) * 0.95), 5 * o.s * (1 - t), color, 1 - t);
}
/** Light lying on the ground around the feet. */
const pool = (g: G, o: Shot, r: number, color: string, a: number) => glow(g, o.x, o.foot, r * o.s, color, a, r * 0.32 * o.s);

function jagged(g: G, o: Shot, x0: number, y0: number, x1: number, y1: number, width: number, color: string, a: number, seed: number): number[][] {
  const n = 9, pts: number[][] = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n, off = i && i < n ? (o.R(seed + i) - 0.5) * 34 * o.s : 0;
    pts.push([mix(x0, x1, t) + off, mix(y0, y1, t) + (i && i < n ? (o.R(seed + i + 20) - 0.5) * 14 * o.s : 0)]);
  }
  g.lineJoin = "miter";
  g.lineCap = "round";
  for (const [w, c, k] of [[width * 4, color, 0.25], [width * 1.9, color, 0.7], [width * 0.8, "#ffffff", 1]] as const) {
    g.globalAlpha = Math.min(1, a * k);
    g.strokeStyle = c;
    g.lineWidth = w * o.s;
    g.beginPath();
    pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
    g.stroke();
  }
  return pts;
}
/** A ring of light on the ground with turning marks, the sign of a spell. */
function sigil(g: G, x: number, y: number, r: number, turn: number, color: string, a: number, flat = 0.36): void {
  if (a <= 0.004 || r <= 1) return;
  g.save();
  g.translate(x, y);
  g.scale(1, flat);
  ring(g, 0, 0, r, r, r * 0.05, color, a);
  ring(g, 0, 0, r * 0.82, r * 0.82, r * 0.025, color, a * 0.8);
  for (let k = 0; k < 2; k++) {
    g.beginPath();
    for (let i = 0; i <= 3; i++) {
      const q = turn + (i * TAU) / 3 + k * Math.PI;
      if (i) g.lineTo(Math.cos(q) * r * 0.8, Math.sin(q) * r * 0.8); else g.moveTo(Math.cos(q) * r * 0.8, Math.sin(q) * r * 0.8);
    }
    g.stroke();
  }
  for (let i = 0; i < 12; i++) {
    const q = -turn * 1.4 + (i * TAU) / 12, k = r * 0.91, w = r * (i % 3 ? 0.03 : 0.055);
    shape(g, [[Math.cos(q) * (k - w), Math.sin(q) * (k - w)], [Math.cos(q + 0.09) * k, Math.sin(q + 0.09) * k], [Math.cos(q) * (k + w), Math.sin(q) * (k + w)], [Math.cos(q - 0.09) * k, Math.sin(q - 0.09) * k]], "#ffffff", a * 0.9);
  }
  g.restore();
}
/** One tongue of fire, pointing up. */
function flame(g: G, x: number, y: number, w: number, h: number, lean: number, color: string, a: number): void {
  if (a <= 0.004) return;
  g.globalAlpha = Math.min(1, a);
  g.fillStyle = color;
  g.beginPath();
  g.moveTo(x + lean, y - h);
  g.bezierCurveTo(x + w * 0.35 + lean * 0.6, y - h * 0.62, x + w, y - h * 0.35, x + w * 0.62, y - h * 0.06);
  g.quadraticCurveTo(x, y + h * 0.1, x - w * 0.62, y - h * 0.06);
  g.bezierCurveTo(x - w, y - h * 0.35, x - w * 0.3 + lean * 0.6, y - h * 0.55, x + lean, y - h);
  g.fill();
}
/** A crystal standing on (x, y), leaning by `lean`. */
function crystal(g: G, x: number, y: number, w: number, h: number, lean: number, a: number): void {
  const tip = [x + lean, y - h], l = [x - w / 2 + lean * 0.62, y - h * 0.68], r = [x + w / 2 + lean * 0.62, y - h * 0.62], m = [x + w * 0.08 + lean * 0.58, y - h * 0.6];
  shape(g, [tip, l, [x - w / 2, y], [x + w * 0.08, y + w * 0.12], m], "#bdefff", a);
  shape(g, [tip, r, [x + w / 2, y], [x + w * 0.08, y + w * 0.12], m], "#58a8f0", a);
  shape(g, [tip, l, m], "#f4fdff", a);
  shape(g, [tip, r, m], "#8fd0fa", a);
}
function rock(g: G, o: Shot, x: number, y: number, r: number, turn: number, seed: number, a: number, base = "#8a6a4a", lit = "#c4a070"): void {
  const pts: number[][] = [];
  for (let i = 0; i < 7; i++) {
    const q = turn + (i * TAU) / 7, k = r * (0.72 + o.R(seed + i) * 0.4);
    pts.push([x + Math.cos(q) * k, y + Math.sin(q) * k]);
  }
  shape(g, pts, "#3a2a22", a);
  shape(g, pts.map(([px, py]) => [mix(x, px, 0.86), mix(y, py, 0.86)]), base, a);
  shape(g, pts.map(([px, py]) => [mix(x - r * 0.2, px, 0.5), mix(y - r * 0.24, py, 0.46)]), lit, a);
}

// ---------- blows ----------

function slash(g: G, o: Shot): void {
  const cut = (t: number, turn: number, r: number, seed: number) => {
    if (t <= 0 || t >= 1) return;
    const head = mix(-2.7, 0.55, out(part(t, 0, 0.42))), tail = mix(-2.7, 0.4, part(t, 0.22, 0.9));
    // The middle of the arc passes through the target, and it thins as it shrinks.
    const a = 1 - part(t, 0.5, 1), R = r * o.s, w = o.s * Math.min(1, (head - tail) / 1.6);
    const x = o.x - Math.sin(turn) * R * 0.42, y = o.y + Math.cos(turn) * R * 0.42;
    light(g);
    crescent(g, x, y, R * 1.1, R * 0.62, turn, tail, head, 30 * w, o.color, a * 0.4);
    crescent(g, x, y, R * 1.04, R * 0.56, turn, tail, head, 18 * w, o.color, a * 0.9);
    crescent(g, x, y, R, R * 0.53, turn, tail, head, 9 * w, "#ffffff", a);
    sparks(g, o, part(t, 0.25, 1), 12, 62, ["#ffffff", "#ffe9a8", o.color], seed);
  };
  cut(part(o.p, 0, 0.66), -0.55, 82, 1);
  cut(part(o.p, 0.24, 0.94), 2.5, 72, 40);
  impact(g, o, part(o.p, 0.12, 0.5), "#ffe2a0", 30);
}
function claw(g: G, o: Shot): void {
  light(g);
  for (let i = 0; i < 3; i++) {
    const t = part(o.p, i * 0.05, 0.62 + i * 0.05), a = 1 - part(t, 0.55, 1);
    const head = out(part(t, 0, 0.4)), tail = part(t, 0.4, 1) * 0.7, dx = (i - 1) * 19 * o.s;
    const at = (k: number) => [o.x + dx + mix(34, -30, k) * o.s, o.y + mix(-46, 44, k) * o.s + Math.sin(k * Math.PI) * 6 * o.s];
    const [x0, y0] = at(tail), [x1, y1] = at(head);
    if (head <= tail) continue;
    streak(g, x0, y0, x1, y1, 17 * o.s, o.color, a * 0.6);
    streak(g, x0, y0, x1, y1, 9 * o.s, "#ff8a6a", a);
    streak(g, x0, y0, x1, y1, 4.5 * o.s, "#ffffff", a);
  }
  sparks(g, o, part(o.p, 0.22, 0.95), 16, 60, ["#ffd9c0", "#ff7a5c", "#ffffff"], 5);
  impact(g, o, part(o.p, 0.16, 0.55), "#ff9a80", 32);
}
function stab(g: G, o: Shot): void {
  light(g);
  const from = o.to.x === o.x ? 1 : Math.sign(o.to.x - o.x); // the side the thruster stands on
  [[-0.32, -20], [0.2, 12], [-0.04, -3]].forEach(([tilt, dy], i) => {
    const t = part(o.p, i * 0.14, i * 0.14 + 0.36);
    if (t <= 0 || t >= 1) return;
    const len = 104 * o.s, k = out(t), x1 = o.x - from * mix(-10, 34, k) * o.s, y1 = o.y + dy * o.s + tilt * 16 * k * o.s;
    const x0 = x1 + from * len * (1 - part(t, 0.4, 1) * 0.8), y0 = y1 - tilt * len * 0.6;
    streak(g, x0, y0, x1, y1, 19 * o.s, o.color, (1 - t) * 0.7);
    streak(g, x0, y0, x1, y1, 7 * o.s, "#ffffff", 1 - t * t);
    twinkle(g, x1, y1, 26 * o.s * swell(t, 0.3, 0.6), "#ffffff", 1 - t, 0.4 + i);
  });
  sparks(g, o, part(o.p, 0.32, 1), 16, 66, ["#ffffff", o.color, "#ffe9a8"], 9);
  impact(g, o, part(o.p, 0.3, 0.7), o.color, 34);
}
function blunt(g: G, o: Shot): void {
  const t = part(o.p, 0.1, 0.55);
  light(g, false);
  puffs(g, o, part(o.p, 0.12, 1), 9, "#b7a488", 0.7, 56, 22, o.foot, 3);
  for (let i = 0; i < 7; i++) {
    const d = part(o.p, 0.12, 0.95), q = -Math.PI * (0.1 + 0.8 * o.R(i + 70)), far = (34 + o.R(i + 80) * 40) * o.s;
    if (d > 0 && d < 1) rock(g, o, o.x + Math.cos(q) * far * d * 1.3, o.y + Math.sin(q) * far * Math.sin(d * 2.4) + 58 * d * d * o.s, (3 + o.R(i) * 4) * o.s, d * 8, i * 9, 1 - part(d, 0.7, 1));
  }
  light(g);
  if (t > 0 && t < 1) {
    const star: number[][] = [], n = 18;
    for (let i = 0; i < n; i++) {
      const q = (i * TAU) / n + 0.2, k = (i % 2 ? 17 : 44 + o.R(i) * 26) * o.s * (0.5 + out(t) * 0.7);
      star.push([o.x + Math.cos(q) * k, o.y + Math.sin(q) * k]);
    }
    shape(g, star, o.color, (1 - t) * 0.75);
    shape(g, star.map(([x, y]) => [mix(o.x, x, 0.62), mix(o.y, y, 0.62)]), "#ffffff", 1 - t);
  }
  impact(g, o, part(o.p, 0.1, 0.66), "#ffd890", 52);
  impact(g, o, part(o.p, 0.24, 0.82), "#ffb060", 66);
  sparks(g, o, part(o.p, 0.14, 0.9), 14, 74, ["#fff4cf", "#ffc85a", "#ef694f"], 21);
}
function arrow(g: G, o: Shot): void {
  light(g);
  impact(g, o, part(o.p, 0, 0.55), o.color, 42);
  for (let i = 0; i < 8; i++) {
    const q = (i * TAU) / 8 + 0.3, t = part(o.p, 0.02, 0.6), e = out(t);
    streak(g, o.x + Math.cos(q) * 12 * e * o.s, o.y + Math.sin(q) * 12 * e * o.s, o.x + Math.cos(q) * 62 * e * o.s, o.y + Math.sin(q) * 62 * e * o.s, 6 * o.s * (1 - t), "#ffffff", 1 - t);
  }
  twinkle(g, o.x, o.y, 46 * o.s * swell(part(o.p, 0, 0.5), 0.2, 0.7), "#ffffff", 0.95, o.p * 1.2);
  sparks(g, o, part(o.p, 0.05, 1), 16, 62, ["#ffffff", o.color, "#ffe9a8"], 13);
}
function crit(g: G, o: Shot): void {
  light(g);
  const t = o.p, a = 1 - t;
  for (const [turn, len, w] of [[-0.7, 118, 20], [0.75, 96, 15]]) {
    const k = out(part(t, 0, 0.35)) * len * o.s, c = Math.cos(turn), s = Math.sin(turn);
    for (const [ww, col] of [[w, "#ffcf4a"], [w * 0.42, "#ffffff"]] as const) {
      shape(g, [[o.x - c * k, o.y - s * k], [o.x - s * ww * 0.5 * o.s, o.y + c * ww * 0.5 * o.s], [o.x + c * k, o.y + s * k], [o.x + s * ww * 0.5 * o.s, o.y - c * ww * 0.5 * o.s]], col, a);
    }
  }
  impact(g, o, part(t, 0, 0.7), "#ffd257", 74);
  sparks(g, o, part(t, 0.04, 1), 22, 96, ["#ffffff", "#ffe45c", "#ff9b45"], 31);
}

// ---------- the elements ----------

function fire(g: G, o: Shot): void {
  const top = o.foot, up = Math.max(o.h, 70 * o.s);
  light(g, false);
  for (let i = 0; i < 9; i++) { // smoke
    const t = part(o.p, 0.3 + o.R(i) * 0.25, 0.85 + o.R(i) * 0.15);
    glow(g, o.x + (o.R(i + 9) - 0.5) * 80 * o.s, top - up * (0.6 + t * 0.9), (12 + 20 * t) * o.s, "#2a2024", swell(t, 0.3, 0.6) * 0.5);
  }
  light(g);
  pool(g, o, 92, "#ff6a1c", swell(o.p, 0.12, 0.35) * 0.9);
  glow(g, o.x, o.y, 84 * o.s, "#ff5a18", swell(o.p, 0.15, 0.4) * 0.5);
  impact(g, o, part(o.p, 0, 0.32), "#ffb040", 62);
  // three curtains of flame, back to front, each hotter and lower
  for (const [n, color, tall, wide, seed] of [[13, "#d8321a", 1.35, 1, 0], [12, "#ff8420", 1.08, 0.8, 100], [10, "#ffe27a", 0.72, 0.56, 200]] as const) {
    for (let i = 0; i < n; i++) {
      const start = o.R(seed + i) * 0.5, t = part(o.p, start, start + 0.42);
      if (t <= 0 || t >= 1) continue;
      const side = ((i + 0.5) / n) * 2 - 1, grow = Math.sin(Math.PI * Math.pow(t, 0.7));
      const x = o.x + side * 46 * wide * o.s, sway = Math.sin(o.p * 26 + i * 1.7) * 7 * o.s;
      flame(g, x, top - t * up * 0.28, (11 + o.R(seed + i + 40) * 9) * o.s, up * tall * (1 - side * side * 0.45) * grow * (0.7 + o.R(seed + i + 60) * 0.4), sway - side * 12 * o.s, color, (1 - t * 0.5) * 0.85);
    }
  }
  for (let i = 0; i < 26; i++) { // embers
    const s0 = o.R(i + 300) * 0.55, t = part(o.p, s0, s0 + 0.45);
    if (t <= 0 || t >= 1) continue;
    const x = o.x + (o.R(i + 330) - 0.5) * 96 * o.s + Math.sin(t * 7 + i) * 9 * o.s;
    glow(g, x, top - out(t) * up * (1 + o.R(i + 360) * 0.7), (3 + o.R(i) * 3.5) * o.s, i % 3 ? "#ffb24a" : "#fff0b0", 1 - t);
  }
}
function meteor(g: G, o: Shot): void {
  const fall = part(o.p, 0, 0.36), after = part(o.p, 0.35, 1);
  if (fall < 1) {
    const k = fall * fall, x = mix(o.x + 250 * o.s, o.x, k), y = mix(o.sky - 40, o.foot - 14 * o.s, k), r = 24 * o.s;
    light(g);
    pool(g, o, 30 + 60 * k, "#ff7a30", k * 0.6);
    for (let i = 14; i >= 0; i--) {
      const b = i / 14, d = b * 130 * o.s;
      glow(g, x + d * 0.62 + (o.R(i) - 0.5) * 12, y - d * 0.78 + (o.R(i + 20) - 0.5) * 12, r * (1.5 - b), i % 3 ? "#ff6420" : "#ffc050", (1 - b) * 0.6);
    }
    light(g, false);
    rock(g, o, x, y, r, fall * 7, 4, 1, "#7a4632", "#e08a4a");
    light(g);
    glow(g, x - r * 0.3, y + r * 0.4, r * 1.2, "#ffd070", 0.8);
  }
  if (after > 0) {
    light(g, false);
    puffs(g, o, part(o.p, 0.36, 0.95), 11, "#5a4238", 0.8, 86, 40, o.foot, 60);
    for (let i = 0; i < 11; i++) {
      const t = part(o.p, 0.36, 0.92), q = -Math.PI * (0.06 + 0.88 * o.R(i + 120)), far = (54 + o.R(i + 140) * 70) * o.s;
      if (t > 0 && t < 1) rock(g, o, o.x + Math.cos(q) * far * t * 1.3, o.foot + Math.sin(q) * far * 1.5 * Math.sin(t * Math.PI) * 0.9, (4 + o.R(i) * 6) * o.s, t * 9, i * 8, 1 - part(t, 0.75, 1), "#7a4632", "#d08850");
    }
    light(g);
    for (const [d, r] of [[0, 1], [0.07, 1.35]]) {
      const t = part(o.p, 0.35 + d, 0.8 + d);
      ring(g, o.x, o.foot, 118 * r * out(t) * o.s, 40 * r * out(t) * o.s, 9 * o.s * (1 - t), "#ffb060", (1 - t) * (t > 0 ? 1 : 0));
    }
    fire(g, { ...o, p: after, s: o.s * 1.15 });
  }
}
function ice(g: G, o: Shot): void {
  const n = 9, broken = part(o.p, 0.66, 1);
  light(g);
  pool(g, o, 96, "#6cc4ff", swell(o.p, 0.12, 0.4) * 0.8);
  glow(g, o.x, o.y, 78 * o.s, "#4a9cf0", swell(o.p, 0.2, 0.4) * 0.35);
  light(g, false);
  for (let i = 0; i < n; i++) {
    const k = [0, 8, 1, 7, 2, 6, 3, 5, 4][i], side = (k / (n - 1)) * 2 - 1; // outer ones first, so the middle stands in front
    const t = part(o.p, 0.02 + Math.abs(side) * 0.1, 0.22 + Math.abs(side) * 0.1), up = out(t) * (1 + 0.12 * Math.sin(Math.PI * t));
    if (t <= 0 || broken >= 0.12) continue;
    const h = (106 - Math.abs(side) * 52 + (o.R(k) - 0.5) * 18) * o.s;
    crystal(g, o.x + side * 50 * o.s, o.foot + (1 - Math.abs(side)) * 7 * o.s, (24 - Math.abs(side) * 6) * o.s, h * up, side * 30 * o.s * up, 0.9);
  }
  if (broken > 0 && broken < 1) {
    for (let i = 0; i < 26; i++) {
      const side = o.R(i + 40) * 2 - 1, y0 = o.foot - o.R(i + 60) * 92 * o.s * (1 - Math.abs(side) * 0.4), e = out(broken);
      const x = o.x + side * (44 + 60 * e) * o.s, y = y0 - 26 * o.s * e + 74 * o.s * broken * broken, r = (4 + o.R(i) * 8) * o.s, q = i + broken * 7;
      shape(g, [[x + Math.cos(q) * r, y + Math.sin(q) * r], [x + Math.cos(q + 2.2) * r * 0.6, y + Math.sin(q + 2.2) * r * 0.6], [x + Math.cos(q + 3.7) * r * 0.8, y + Math.sin(q + 3.7) * r * 0.8]], i % 2 ? "#dff7ff" : "#7cc4f8", 1 - broken);
    }
  }
  light(g);
  const shine = part(o.p, 0.3, 0.6); // a glint sweeping over the ice
  if (shine > 0 && shine < 1) streak(g, o.x + mix(-60, 40, shine) * o.s, o.foot - 4, o.x + mix(-30, 70, shine) * o.s, o.foot - 104 * o.s, 14 * o.s, "#ffffff", swell(shine) * 0.7);
  impact(g, o, part(o.p, 0.64, 0.92), "#a8e4ff", 62);
  puffs(g, o, part(o.p, 0.08, 1), 9, "#a8dcff", 0.4, 66, 20, o.foot, 90);
  for (let i = 0; i < 18; i++) { // snow
    const s0 = o.R(i + 200) * 0.5, t = part(o.p, s0, s0 + 0.5);
    twinkle(g, o.x + (o.R(i + 220) - 0.5) * 130 * o.s + Math.sin(t * 6 + i) * 8, mix(o.y - 70 * o.s, o.foot, t), (4 + o.R(i) * 4) * o.s, "#eafaff", swell(t) * 0.9, t * 3);
  }
}
function thunder(g: G, o: Shot): void {
  light(g);
  const strikes = o.calm ? [[0.06, 0]] : [[0.06, 0], [0.24, -26], [0.42, 20]];
  pool(g, o, 100, "#ffe65a", swell(o.p, 0.06, 0.5) * 0.7);
  strikes.forEach(([at, dx], i) => {
    const t = part(o.p, at, at + 0.26);
    if (t <= 0 || t >= 1) return;
    const a = 1 - t * t, x1 = o.x + dx * o.s, seed = i * 60 + (o.calm ? 0 : Math.floor(t * 3) * 25);
    const pts = jagged(g, o, x1 + (o.R(i + 5) - 0.5) * 130 * o.s, o.sky - 20, x1, o.foot - 6 * o.s, 4.6 * (1 - t * 0.5), o.color, a, seed);
    for (const k of [3, 5, 7]) { // branches
      const [bx, by] = pts[k], dir = o.R(seed + k + 90) < 0.5 ? -1 : 1;
      jagged(g, o, bx, by, bx + dir * (40 + o.R(seed + k) * 36) * o.s, by + 46 * o.s, 1.6 * (1 - t), o.color, a * 0.8, seed + k * 11);
    }
    glow(g, x1, o.foot - 10 * o.s, 92 * o.s * (0.6 + t * 0.6), o.color, a * 0.9);
    glow(g, x1, o.foot - 10 * o.s, 40 * o.s, "#ffffff", a);
    ring(g, x1, o.foot, 90 * out(t) * o.s, 28 * out(t) * o.s, 5 * o.s * (1 - t), "#ffffff", a);
  });
  sparks(g, o, part(o.p, 0.08, 0.6), 16, 84, ["#ffffff", o.color, "#8adfff"], 7);
  const after = part(o.p, 0.5, 1); // left-over charge crawling over the target
  if (after > 0 && after < 1) {
    const step = Math.floor(after * (o.calm ? 2 : 7));
    for (let i = 0; i < 4; i++) {
      const q = o.R(step * 9 + i) * TAU, r = 36 * o.s, x = o.x + Math.cos(q) * r, y = o.y + Math.sin(q) * r * 1.1;
      jagged(g, { ...o, s: o.s * 0.5 }, x, y, x + (o.R(step + i + 40) - 0.5) * 60 * o.s, y + (o.R(step + i + 44) - 0.5) * 60 * o.s, 2.6, o.color, (1 - after) * 0.9, step * 13 + i * 30);
    }
  }
}
function water(g: G, o: Shot): void {
  const up = Math.max(o.h, 80 * o.s) * 1.25, rise = out(part(o.p, 0.08, 0.36)) * (1 - part(o.p, 0.62, 0.9)), a = swell(o.p, 0.12, 0.3);
  light(g);
  pool(g, o, 100, "#3a9cf0", a * 0.8);
  light(g, false);
  if (rise > 0.02) {
    for (const [wide, color, k] of [[34, "#1f6fd0", 0.75], [25, "#4aa8f0", 0.8], [13, "#c4ecff", 0.85]] as const) {
      const l: number[][] = [], r: number[][] = [];
      for (let i = 0; i <= 14; i++) {
        const t = i / 14, y = o.foot - t * up * rise, wob = Math.sin(t * 8 - o.p * 34) * 5 * o.s, w = wide * o.s * (1.2 - 0.75 * Math.sin(t * Math.PI * 0.75) + t * t * 0.9);
        l.push([o.x - w + wob, y]);
        r.unshift([o.x + w + wob, y]);
      }
      shape(g, l.concat(r), color, k * a);
    }
    for (let i = 0; i < 12; i++) glow(g, o.x + (i / 11 - 0.5) * 92 * o.s, o.foot - up * rise + Math.sin(i * 2 + o.p * 30) * 7 * o.s, 12 * o.s, "#e6f8ff", a * 0.9);
  }
  light(g);
  for (const d of [0.1, 0.24, 0.62]) {
    const t = part(o.p, d, d + 0.36);
    if (t > 0 && t < 1) ring(g, o.x, o.foot, 100 * out(t) * o.s, 32 * out(t) * o.s, 6 * o.s * (1 - t), "#b8e6ff", 1 - t);
  }
  for (let i = 0; i < 30; i++) { // drops thrown off the top, falling back
    const s0 = 0.14 + o.R(i) * 0.42, t = part(o.p, s0, s0 + 0.4);
    if (t <= 0 || t >= 1) continue;
    const vx = (o.R(i + 40) - 0.5) * 170 * o.s, y = o.foot - up * 0.85 * (0.7 + o.R(i + 70) * 0.4) - 46 * o.s * Math.sin(t * Math.PI) + up * t * t * 0.95;
    glow(g, o.x + vx * t, Math.min(y, o.foot), (4 + o.R(i + 90) * 4) * o.s, i % 3 ? "#7cc8ff" : "#ffffff", (1 - t * 0.7) * 0.95);
  }
}
function wind(g: G, o: Shot): void {
  const a = swell(o.p, 0.16, 0.3), up = Math.max(o.h, 80 * o.s) * 1.3;
  light(g, false);
  puffs(g, o, part(o.p, 0.05, 0.95), 9, "#c9c0a4", 0.5, 70, 26, o.foot, 11);
  light(g);
  for (let i = 0; i < 13; i++) { // a funnel of turning bands
    const k = i / 12, r = (16 + 46 * k) * o.s, spin = o.p * 24 + i * 0.9, x = o.x + Math.sin(o.p * 9 + k * 4) * 9 * o.s, y = o.foot - up * k;
    crescent(g, x, y, r, r * 0.32, 0, spin, spin + 3.6, 8 * o.s, "#9ff0c8", a * 0.75);
    crescent(g, x, y, r * 0.92, r * 0.28, 0, spin + 0.5, spin + 3, 3.4 * o.s, "#ffffff", a * 0.9);
  }
  for (let i = 0; i < 5; i++) { // blades of air
    const t = part(o.p, 0.16 + i * 0.12, 0.42 + i * 0.12);
    if (t <= 0 || t >= 1) continue;
    const dir = i % 2 ? 1 : -1, turn = (o.R(i) - 0.5) * 1.2;
    crescent(g, o.x + dir * mix(-70, 60, out(t)) * o.s, o.y + (o.R(i + 9) - 0.5) * 60 * o.s, 40 * o.s, 40 * o.s, turn + (dir < 0 ? Math.PI : 0), -1.1, 1.1, 12 * o.s, "#e8fff2", 1 - t);
  }
  light(g, false);
  for (let i = 0; i < 14; i++) { // leaves
    const k = (o.R(i) + o.p * 1.2) % 1, q = o.p * 20 + i * 2.1, r = (24 + 46 * k) * o.s, x = o.x + Math.cos(q) * r, y = o.foot - up * k + Math.sin(q) * r * 0.3, w = 5 * o.s;
    shape(g, [[x - w, y], [x, y - w * 0.6], [x + w, y], [x, y + w * 0.6]], i % 2 ? "#6cc06a" : "#b8dc70", a);
  }
}
function earth(g: G, o: Shot): void {
  light(g, false);
  puffs(g, o, part(o.p, 0.06, 0.8), 11, "#cbb48c", 0.8, 82, 34, o.foot, 17);
  for (let i = 0; i < 7; i++) { // spikes of stone
    const k = [0, 6, 1, 5, 2, 4, 3][i], side = k / 3 - 1, t0 = 0.05 + Math.abs(side) * 0.13;
    const up = out(part(o.p, t0, t0 + 0.14)) * (1 - part(o.p, 0.72, 0.95)), h = (92 - Math.abs(side) * 42 + o.R(k) * 14) * o.s * up;
    if (h < 2) continue;
    const x = o.x + side * 56 * o.s, y = o.foot + (1 - Math.abs(side)) * 8 * o.s, w = (18 - Math.abs(side) * 4) * o.s, tip = [x + side * 20 * o.s * up, y - h];
    shape(g, [tip, [x - w - 2, y + 2], [x + w + 2, y + 2]], "#38281e", 1);
    shape(g, [tip, [x - w, y], [x + w * 0.2, y + 3]], "#b08a5c", 1);
    shape(g, [tip, [x + w * 0.2, y + 3], [x + w, y]], "#74543a", 1);
    shape(g, [tip, [x - w * 0.5, y - h * 0.3], [x - w * 0.1, y - h * 0.25]], "#dcbc88", 0.9);
  }
  for (let i = 0; i < 16; i++) {
    const s0 = 0.06 + o.R(i + 5) * 0.12, t = part(o.p, s0, s0 + 0.62), dx = (o.R(i + 25) - 0.5) * 170 * o.s;
    if (t > 0 && t < 1) rock(g, o, o.x + dx * t, o.foot - (60 + o.R(i + 45) * 70) * o.s * Math.sin(t * Math.PI), (3.5 + o.R(i) * 6) * o.s, t * 8 + i, i * 8, 1 - part(t, 0.85, 1));
  }
  light(g);
  const t = part(o.p, 0.05, 0.4);
  if (t > 0 && t < 1) ring(g, o.x, o.foot, 110 * out(t) * o.s, 34 * out(t) * o.s, 8 * o.s * (1 - t), "#ffd89a", 1 - t);
}
function holy(g: G, o: Shot): void {
  light(g);
  const open = out(part(o.p, 0.04, 0.26)) * (1 - part(o.p, 0.72, 1)), a = swell(o.p, 0.1, 0.3);
  for (const [w, color, k] of [[56, o.color, 0.24], [34, "#fff2b8", 0.26], [9, "#ffffff", 0.5]] as const) { // the pillar
    const r = w * o.s * open;
    const f = g.createLinearGradient(o.x - r, 0, o.x + r, 0);
    f.addColorStop(0, color + "00"); f.addColorStop(0.3, color); f.addColorStop(0.7, color); f.addColorStop(1, color + "00");
    g.globalAlpha = k * a;
    g.fillStyle = f;
    g.fillRect(o.x - r, o.sky, r * 2, o.foot - o.sky);
  }
  pool(g, o, 104, "#fff0b0", a);
  sigil(g, o.x, o.foot, 74 * o.s * out(part(o.p, 0, 0.3)), o.p * 2, "#ffe48a", a);
  for (let i = 0; i < 3; i++) { // rings sliding down the light
    const t = part(o.p, 0.12 + i * 0.13, 0.5 + i * 0.13);
    if (t > 0 && t < 1) ring(g, o.x, mix(o.y - 130 * o.s, o.foot, t), 50 * o.s, 14 * o.s, 4 * o.s, "#fff8d8", swell(t));
  }
  const star = swell(part(o.p, 0.24, 0.8), 0.25, 0.6);
  twinkle(g, o.x, o.y, 92 * o.s * star, "#ffffff", star, Math.PI / 2);
  twinkle(g, o.x, o.y, 46 * o.s * star, "#ffe89a", star, Math.PI / 4);
  for (let i = 0; i < 22; i++) {
    const s0 = 0.14 + o.R(i) * 0.45, t = part(o.p, s0, s0 + 0.4);
    twinkle(g, o.x + (o.R(i + 30) - 0.5) * 116 * o.s, o.foot - out(t) * (50 + o.R(i + 60) * 90) * o.s, (5 + o.R(i + 90) * 5) * o.s, i % 2 ? "#ffffff" : "#ffe48a", swell(t), t * 2);
  }
}
function dark(g: G, o: Shot): void {
  const pull = part(o.p, 0, 0.5), burst = part(o.p, 0.48, 1), r = 46 * o.s * (burst > 0 ? 1 - out(part(o.p, 0.48, 0.62)) : 0.35 + out(pull) * 0.65);
  light(g, false);
  glow(g, o.x, o.y, 104 * o.s, "#180a2c", swell(o.p, 0.2, 0.4) * 0.75);
  for (let i = 0; i < 26; i++) { // shadows drawn in
    const s0 = o.R(i) * 0.26, t = part(o.p, s0, s0 + 0.26);
    if (t <= 0 || t >= 1) continue;
    const at = (k: number) => { const q = o.R(i + 30) * TAU + k * 3.2, d = (1 - k * k) * (100 + o.R(i + 60) * 30) * o.s; return [o.x + Math.cos(q) * d, o.y + Math.sin(q) * d * 0.8]; };
    const [x0, y0] = at(Math.max(0, t - 0.2)), [x1, y1] = at(t);
    streak(g, x0, y0, x1, y1, 11 * o.s, i % 3 ? "#5a2a9c" : "#1a0a2c", swell(t));
  }
  if (r > 1) {
    glow(g, o.x, o.y, r * 1.7, "#7a30d8", 0.8);
    g.globalAlpha = 1;
    g.fillStyle = "#0c0418";
    g.beginPath();
    g.arc(o.x, o.y, r * (0.8 + Math.sin(o.p * 40) * 0.04), 0, TAU);
    g.fill();
    light(g);
    for (let i = 0; i < 3; i++) crescent(g, o.x, o.y, r * 1.05, r * 1.05, o.p * 14 + i * 2.1, 0, 1.7, 7 * o.s, i % 2 ? "#e06aff" : "#9a5cff", 0.9);
  }
  light(g);
  if (burst > 0 && burst < 1) {
    impact(g, o, part(o.p, 0.5, 0.88), "#b060ff", 88);
    for (let i = 0; i < 12; i++) {
      const q = (i * TAU) / 12 + o.R(i) * 0.4, e = out(burst), n = (30 + 74 * e) * o.s;
      streak(g, o.x + Math.cos(q) * n * 0.4, o.y + Math.sin(q) * n * 0.4, o.x + Math.cos(q) * n, o.y + Math.sin(q) * n, 13 * o.s * (1 - burst), i % 2 ? "#d890ff" : "#7a30d8", 1 - burst);
    }
    sparks(g, o, burst, 18, 92, ["#e8b8ff", "#9a5cff", "#ffffff"], 77, 10);
  }
}
function poison(g: G, o: Shot): void {
  light(g, false);
  for (let i = 0; i < 15; i++) { // the cloud
    const s0 = o.R(i) * 0.3, t = part(o.p, s0, s0 + 0.68), q = o.R(i + 20) * TAU + t * 1.4, d = (14 + o.R(i + 40) * 40) * o.s * (0.5 + out(t));
    glow(g, o.x + Math.cos(q) * d * 1.2, o.y + 14 * o.s + Math.sin(q) * d * 0.7 - t * 22 * o.s, (18 + o.R(i + 60) * 16) * o.s * (0.6 + t * 0.6), i % 3 ? "#8a3cc0" : "#5c9c3a", swell(t, 0.25, 0.5) * 0.95);
  }
  pool(g, o, 84, "#5a2a80", swell(o.p, 0.15, 0.4) * 0.7);
  for (let i = 0; i < 22; i++) { // bubbles that swell, rise and pop
    const s0 = o.R(i + 100) * 0.6, t = part(o.p, s0, s0 + 0.4);
    if (t <= 0 || t >= 1) continue;
    const x = o.x + (o.R(i + 120) - 0.5) * 100 * o.s + Math.sin(t * 9 + i) * 5 * o.s, y = o.foot - t * (60 + o.R(i + 140) * 70) * o.s, r = (4 + o.R(i + 160) * 7) * o.s * Math.min(1, t * 3), pop = part(t, 0.82, 1);
    if (pop > 0) { ring(g, x, y, r * (1 + pop), r * (1 + pop), 2 * o.s, "#e8b0ff", 1 - pop); continue; }
    g.globalAlpha = 0.75;
    g.fillStyle = i % 4 ? "#a452dc" : "#74c04a";
    g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill();
    glow(g, x - r * 0.35, y - r * 0.35, r * 0.5, "#ffffff", 0.9);
  }
}
function magic(g: G, o: Shot): void {
  light(g);
  const close = out(part(o.p, 0, 0.36)), a = swell(o.p, 0.12, 0.3), r = mix(100, 48, close) * o.s;
  glow(g, o.x, o.y, 90 * o.s, o.color, a * 0.55);
  if (o.p < 0.52) {
    sigil(g, o.x, o.y, r, o.p * 7, o.color, a * (1 - part(o.p, 0.4, 0.52)), 1);
    for (let i = 0; i < 6; i++) { const q = (i * TAU) / 6 - o.p * 6; twinkle(g, o.x + Math.cos(q) * r, o.y + Math.sin(q) * r, 14 * o.s, "#ffffff", a, q); }
  }
  impact(g, o, part(o.p, 0.38, 0.78), o.color, 80);
  sigil(g, o.x, o.y, 100 * o.s * out(part(o.p, 0.4, 0.8)), 2 - o.p * 3, o.color, part(o.p, 0.4, 0.44) * (1 - part(o.p, 0.55, 0.8)), 1);
  for (let i = 0; i < 26; i++) {
    const t = part(o.p, 0.38 + o.R(i) * 0.1, 0.95), q = o.R(i + 30) * TAU + t, d = out(t) * (40 + o.R(i + 60) * 66) * o.s;
    if (t > 0 && t < 1) twinkle(g, o.x + Math.cos(q) * d, o.y + Math.sin(q) * d, (5 + o.R(i + 90) * 7) * o.s, i % 2 ? o.color : "#ffffff", 1 - t, t * 4);
  }
}

// ---------- help ----------

function heal(g: G, o: Shot): void {
  const a = swell(o.p, 0.16, 0.32), up = Math.max(o.h, 76 * o.s) * 1.2, w = 44 * o.s;
  light(g);
  const f = g.createLinearGradient(0, o.foot, 0, o.foot - up);
  f.addColorStop(0, o.color + "c0"); f.addColorStop(1, o.color + "00");
  for (const [k, al] of [[1, 0.35], [0.62, 0.4]]) {
    g.globalAlpha = a * al;
    g.fillStyle = f;
    g.beginPath();
    g.ellipse(o.x, o.foot, w * k, w * k * 0.34, 0, 0, Math.PI);
    g.lineTo(o.x - w * k, o.foot - up); g.lineTo(o.x + w * k, o.foot - up);
    g.closePath(); g.fill();
  }
  pool(g, o, 78, o.color, a);
  sigil(g, o.x, o.foot, 56 * o.s * out(part(o.p, 0, 0.3)), o.p * 3, o.color, a * 0.9);
  for (let k = 0; k < 2; k++) { // two ribbons of light winding upwards
    for (let i = 0; i < 24; i++) {
      const t = o.p * 1.5 - i * 0.022;
      if (t <= 0 || t >= 1) continue;
      const q = t * 11 + k * Math.PI;
      glow(g, o.x + Math.cos(q) * 40 * o.s, o.foot - t * up + Math.sin(q) * 10 * o.s, (10 - i * 0.32) * o.s, i < 4 ? "#ffffff" : o.color, (1 - i / 24) * swell(t, 0.1, 0.25));
    }
  }
  for (let i = 0; i < 12; i++) { // plus signs
    const s0 = 0.1 + o.R(i) * 0.5, t = part(o.p, s0, s0 + 0.38), x = o.x + (o.R(i + 20) - 0.5) * 84 * o.s, y = o.foot - 12 - out(t) * up * (0.4 + o.R(i + 40) * 0.6), r = (5 + o.R(i + 60) * 5) * o.s, al = swell(t);
    for (const [rx, ry] of [[r, r * 0.34], [r * 0.34, r]]) shape(g, [[x - rx, y - ry], [x + rx, y - ry], [x + rx, y + ry], [x - rx, y + ry]], i % 3 ? "#e8ffe8" : o.color, al);
  }
  const bloom = part(o.p, 0.4, 0.85);
  if (bloom > 0 && bloom < 1) ring(g, o.x, o.y, 70 * out(bloom) * o.s, 70 * out(bloom) * o.s, 5 * o.s * (1 - bloom), "#ffffff", (1 - bloom) * 0.8);
  glow(g, o.x, o.y, 60 * o.s, "#ffffff", swell(bloom, 0.2, 0.7) * 0.4);
}
function revive(g: G, o: Shot): void {
  holy(g, o);
  light(g);
  const open = out(part(o.p, 0.25, 0.55)), a = swell(part(o.p, 0.25, 1), 0.2, 0.4);
  for (const dir of [-1, 1]) for (let i = 0; i < 7; i++) { // wings
    const q = -0.15 - i * 0.2, len = (92 - i * 8) * o.s * open, x0 = o.x + dir * 8 * o.s, y0 = o.y + 4 * o.s;
    streak(g, x0, y0, x0 + dir * Math.cos(q) * len, y0 + Math.sin(q) * len, 13 * o.s, i % 2 ? "#fff4c8" : "#ffffff", a * 0.6);
  }
  light(g, false);
  for (let i = 0; i < 9; i++) { // feathers
    const s0 = 0.35 + o.R(i + 300) * 0.25, t = part(o.p, s0, s0 + 0.4), x = o.x + (o.R(i + 310) - 0.5) * 140 * o.s + Math.sin(t * 7 + i) * 12 * o.s, y = o.y - 60 * o.s + t * 110 * o.s, tilt = Math.sin(t * 7 + i) * 8 * o.s;
    streak(g, x - 9 * o.s, y - tilt, x + 9 * o.s, y + tilt, 6 * o.s, "#ffffff", swell(t));
  }
}

// ---------- before and between ----------

/** Gathering power: the caster's sign on the ground and lights flowing in. */
function cast(g: G, o: Shot): void {
  light(g);
  const a = swell(o.p, 0.2, 0.22);
  pool(g, o, 72, o.color, a * 0.8);
  sigil(g, o.x, o.foot, 62 * o.s * out(part(o.p, 0, 0.4)), o.p * 5, o.color, a);
  for (let i = 0; i < 24; i++) {
    const s0 = o.R(i) * 0.5, t = part(o.p, s0, s0 + 0.42);
    if (t <= 0 || t >= 1) continue;
    const at = (k: number) => { const q = o.R(i + 30) * TAU + k * 1.6, d = (1 - k * k) * (56 + o.R(i + 60) * 34) * o.s; return [o.x + Math.cos(q) * d, o.y + Math.sin(q) * d]; };
    const [x0, y0] = at(Math.max(0, t - 0.16)), [x1, y1] = at(t);
    streak(g, x0, y0, x1, y1, 6 * o.s, i % 3 ? o.color : "#ffffff", swell(t));
  }
  for (let i = 0; i < 10; i++) { // light rising from the sign
    const q = (i * TAU) / 10 + o.p * 2, t = (o.p * 1.6 + o.R(i + 90)) % 1, x = o.x + Math.cos(q) * 54 * o.s, y = o.foot + Math.sin(q) * 19 * o.s;
    streak(g, x, y, x, y - (16 + 46 * t) * o.s, 4 * o.s, o.color, a * (1 - t));
  }
  const full = part(o.p, 0.3, 1);
  glow(g, o.x, o.y, (18 + 26 * full) * o.s, o.color, swell(full, 0.5, 0.15) * 0.9);
  glow(g, o.x, o.y, (8 + 12 * full) * o.s, "#ffffff", swell(full, 0.5, 0.15));
}
/** Something flying from (x, y) to `to`, made of `of`. */
function bolt(g: G, o: Shot): void {
  const t = part(o.p, 0, 0.9), a = swell(o.p, 0.08, 0.1), dist = Math.hypot(o.to.x - o.x, o.to.y - o.y), lift = Math.min(46, dist * 0.12) * (o.of === "arrow" ? 0.4 : 1);
  const at = (k: number) => { const e = k * k * (3 - 2 * k) * 0.5 + k * 0.5; return [mix(o.x, o.to.x, e), mix(o.y, o.to.y, e) - Math.sin(e * Math.PI) * lift]; };
  const [x, y] = at(t), [bx, by] = at(Math.max(0, t - 0.03)), [cx, cy] = at(Math.min(1, t + 0.03));
  const q = Math.atan2(cy - by, cx - bx), c = Math.cos(q), s = Math.sin(q), S = o.s;
  const local = (pts: number[][]) => pts.map(([u, v]) => [x + (u * c - v * s) * S, y + (u * s + v * c) * S]);
  light(g);
  if (o.of === "arrow") {
    const [tx, ty] = at(Math.max(0, t - 0.22));
    streak(g, tx, ty, x, y, 9 * S, o.color, a * 0.5);
    light(g, false);
    shape(g, local([[-34, -1.6], [10, -1.6], [10, 1.6], [-34, 1.6]]), "#e8c890", a);
    shape(g, local([[20, 0], [7, -6], [10, 0], [7, 6]]), "#ffffff", a);
    for (const v of [-1, 1]) shape(g, local([[-34, 0], [-42, v * 7], [-30, v * 7], [-24, 0]]), o.color, a);
    return;
  }
  for (let i = 16; i > 0; i--) { // the tail
    const b = i / 16, [tx, ty] = at(Math.max(0, t - b * 0.24)), off = Math.sin(o.p * 40 + i) * 5 * b * S;
    glow(g, tx - s * off, ty + c * off, (19 - 13 * b) * S, i % 4 ? o.color : "#ffffff", a * (1 - b) * 0.7);
  }
  for (let i = 0; i < 9; i++) { // bits shaken loose
    const born = i / 9, age = t - born * 0.9;
    if (age <= 0 || age > 0.35) continue;
    const [px, py] = at(born * 0.9);
    twinkle(g, px + (o.R(i) - 0.5) * 34 * S, py + (o.R(i + 10) - 0.5) * 24 * S + age * 50 * S, 8 * S * (1 - age / 0.35), i % 2 ? "#ffffff" : o.color, a, i);
  }
  if (o.of === "ice") {
    light(g, false);
    shape(g, local([[26, 0], [4, -9], [-20, 0], [4, 9]]), "#58a8f0", a);
    shape(g, local([[26, 0], [4, -9], [-20, 0], [2, -1]]), "#dff7ff", a);
  } else if (o.of === "fire" || o.of === "meteor") {
    for (const [r, col] of [[1, "#e84018"], [0.72, "#ff9a30"], [0.42, "#fff0b0"]] as const) {
      const w = Math.sin(o.p * 60) * 3;
      shape(g, local([[17 * r, 0], [9 * r, -12 * r], [-8 * r, -13 * r], [-34 * r, -5 * r + w], [-20 * r, 0], [-34 * r, 6 * r - w], [-8 * r, 13 * r], [9 * r, 12 * r]]), col, a);
    }
  } else if (o.of === "dark") {
    light(g, false);
    glow(g, x, y, 28 * S, "#6a2ac8", a);
    glow(g, x, y, 15 * S, "#0c0418", a);
    glow(g, x, y, 15 * S, "#0c0418", a);
  }
  light(g);
  glow(g, x, y, 32 * S, o.color, a * 0.7);
  if (o.of !== "dark") glow(g, x, y, 13 * S, "#ffffff", a);
  if (o.of !== "ice") for (let i = 0; i < 3; i++) crescent(g, x, y, 20 * S, 8 * S, o.p * 16 + i * 2.1, 0, 2.6, 3 * S, "#ffffff", a * 0.8);
}
/** The defeated fading away in smoke and light. */
function vanish(g: G, o: Shot): void {
  light(g, false);
  for (let i = 0; i < 16; i++) {
    const s0 = o.R(i) * 0.3, t = part(o.p, s0, s0 + 0.66);
    glow(g, o.x + (o.R(i + 20) - 0.5) * o.w * 0.9, o.foot - o.R(i + 40) * o.h * 0.8 - t * 34 * o.s, (12 + o.R(i + 60) * 14) * o.s * (0.5 + t), i % 3 ? "#30283c" : "#6a6480", swell(t, 0.25, 0.6) * 0.75);
  }
  light(g);
  for (let i = 0; i < 22; i++) {
    const s0 = o.R(i + 80) * 0.45, t = part(o.p, s0, s0 + 0.5);
    glow(g, o.x + (o.R(i + 100) - 0.5) * o.w + Math.sin(t * 6 + i) * 9, o.foot - o.R(i + 120) * o.h * 0.6 - out(t) * 88 * o.s, (3 + o.R(i) * 4) * o.s, i % 3 ? "#b8c4f0" : "#ffffff", swell(t, 0.2, 0.6));
  }
}

/** Every effect: its name in the editor, length, the moment it lands, own colour. */
export const EFFECTS: Record<string, Effect> = {
  slash: { name: "Sword slash", ms: 760, hit: 0.22, color: "#8fc4ff", draw: slash },
  claw: { name: "Claws", ms: 760, hit: 0.24, color: "#ff5a48", draw: claw },
  stab: { name: "Stab", ms: 800, hit: 0.36, color: "#9ad8ff", draw: stab },
  blunt: { name: "Heavy blow", ms: 820, hit: 0.14, color: "#ffb84a", draw: blunt },
  arrow: { name: "Arrow hit", ms: 640, hit: 0.04, color: "#c8f070", draw: arrow },
  crit: { name: "Critical hit", ms: 680, hit: 0.05, color: "#ffd257", draw: crit },
  fire: { name: "Fire", ms: 1350, hit: 0.18, color: "#ff8a30", draw: fire },
  meteor: { name: "Meteor", ms: 1900, hit: 0.37, color: "#ff8a30", draw: meteor },
  ice: { name: "Ice", ms: 1450, hit: 0.18, color: "#8edcff", draw: ice },
  thunder: { name: "Lightning", ms: 1200, hit: 0.08, color: "#fff06a", draw: thunder },
  water: { name: "Water", ms: 1350, hit: 0.26, color: "#5ab4ff", draw: water },
  wind: { name: "Wind", ms: 1300, hit: 0.3, color: "#a8f0cc", draw: wind },
  earth: { name: "Earth", ms: 1300, hit: 0.14, color: "#d8a868", draw: earth },
  holy: { name: "Holy light", ms: 1450, hit: 0.28, color: "#ffe48a", draw: holy },
  dark: { name: "Darkness", ms: 1450, hit: 0.5, color: "#9a5cff", draw: dark },
  poison: { name: "Poison", ms: 1350, hit: 0.3, color: "#a452dc", draw: poison },
  magic: { name: "Magic burst", ms: 1200, hit: 0.4, color: "#a894ff", draw: magic },
  heal: { name: "Healing", ms: 1450, hit: 0.42, color: "#79e8a2", draw: heal },
  revive: { name: "Revival", ms: 1800, hit: 0.45, color: "#ffe9a8", draw: revive },
  cast: { name: "Casting", ms: 720, hit: 0.9, color: "#a894ff", draw: cast },
  bolt: { name: "Flying bolt", ms: 480, hit: 0.9, color: "#a894ff", draw: bolt },
  vanish: { name: "Vanishing", ms: 1100, hit: 0.1, color: "#b8c4f0", draw: vanish },
};
/** How long the blow takes to land, in milliseconds. */
export const hitMs = (key: string): number => (EFFECTS[key] ? EFFECTS[key].ms * EFFECTS[key].hit : 0);

/** The effect of a skill with no animation of its own (its sound is chosen the same way). */
export function effectForSkill(skill: any): string { // eslint-disable-line @typescript-eslint/no-explicit-any
  if (/meteor|comet/i.test(String((skill && skill.name) || "")) && skill.type !== "heal") return "meteor";
  return known(skillSound(skill));
}
/** The effect of a plain attack with this weapon. */
export const effectForWeapon = (weapon: unknown): string => known(weaponSound(weapon));
const known = (sound: string) => (sound === "hit" ? "blunt" : EFFECTS[sound] ? sound : "magic");

/** Do these cross the field, or strike where the target stands? */
export const flies = (key: string): boolean => key === "arrow" || key === "fire" || key === "ice" || key === "dark" || key === "magic" || key === "poison";
/** Blows struck up close: the attacker runs in for them. */
export const isMelee = (key: string): boolean => key === "slash" || key === "claw" || key === "stab" || key === "blunt";

/** `#rgb`/`#rrggbb` made safe to use with an alpha ending; anything else gives `other`. */
export function fxColor(color: unknown, other: string): string {
  const c = String(color || "").trim();
  if (/^#[0-9a-f]{6}$/i.test(c)) return c.toLowerCase();
  if (/^#[0-9a-f]{3}$/i.test(c)) return ("#" + c[1] + c[1] + c[2] + c[2] + c[3] + c[3]).toLowerCase();
  return other;
}

export interface EffectShot { key: string; at: FxSpot; to?: FxSpot; of?: string; color?: unknown; scale?: number; seed: number; calm?: boolean; sky?: number }
/** Draw one effect as it looks `p` (0-1) of the way through. */
export function drawEffect(g: G, shot: EffectShot, p: number): void {
  const e = EFFECTS[shot.key];
  if (!e || p < 0 || p >= 1) return;
  const seed = shot.seed * 7919;
  g.save();
  e.draw(g, {
    ...shot.at,
    p,
    // Big enemies get bigger effects, though not without end.
    s: Math.max(0.6, Math.min(1.9, Math.max(shot.at.h, shot.at.w * 0.8) / 96)) * (Number(shot.scale) || 1),
    color: fxColor(shot.color, e.color),
    R: (n) => { const v = Math.sin((n + 1) * 127.1 + seed * 0.013) * 43758.5453; return v - Math.floor(v); },
    to: shot.to || shot.at,
    of: shot.of || "magic",
    calm: !!shot.calm,
    sky: shot.sky || 0,
  });
  g.restore();
}
