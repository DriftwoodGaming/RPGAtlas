/* RPGAtlas — src/shared/effect-brushes.ts
   The brushes behind the painted battle effects: soft light, sparks, sword arcs,
   lightning, flames, crystals, rocks, magic circles. Each one draws straight away
   from the numbers it is given and remembers nothing (see battle-effects.ts).
   Copyright (C) 2026 RPGAtlas contributors — GPL-3.0-or-later (see LICENSE). */

export type G = CanvasRenderingContext2D;
/** Where an effect plays: the target's middle, its feet, and its size. */
export interface FxSpot { x: number; y: number; foot: number; w: number; h: number }
export interface Shot extends FxSpot {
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
  /** "Flying pictures" only: how they move, and how many. */
  motion: string;
  count: number;
}
/** `art` = the pictures of effect-art.ts it uses, so they can be painted early. */
export interface Effect { name: string; group: string; ms: number; hit: number; color: string; draw: (g: G, o: Shot) => void; art?: string[] }

export const TAU = Math.PI * 2;
export const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);
/** Progress of the stretch a..b of an effect, 0-1. */
export const part = (p: number, a: number, b: number) => clamp01((p - a) / (b - a));
export const out = (t: number) => 1 - (1 - t) * (1 - t) * (1 - t);
/** Up and down again: fades in over `i`, out over the last `o`. */
export const swell = (t: number, i = 0.2, o = 0.4) => (t <= 0 || t >= 1 ? 0 : Math.min(1, t / i, (1 - t) / o));
export const mix = (a: number, b: number, t: number) => a + (b - a) * t;
/** Run `fn` for each of `n` things that start at random moments in the first
 *  `within` of the effect and each last `len` of it; `t` is their own progress. */
export function each(o: Shot, n: number, within: number, len: number, fn: (i: number, t: number) => void, seed = 0, from = 0): void {
  for (let i = 0; i < n; i++) {
    const s0 = from + o.R(seed + i) * within, t = part(o.p, s0, s0 + len);
    if (t > 0 && t < 1) fn(i, t);
  }
}

// ---------- colours ----------

const rgb = (c: string) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
const shades = new Map<string, string>();
/** `#rrggbb` pulled towards white (k above 0) or black (below 0). */
export function shade(color: string, k: number): string {
  const id = color + k;
  let c = shades.get(id);
  if (!c) {
    c = "#" + rgb(color).map((v) => Math.round(mix(v, k > 0 ? 255 : 0, Math.abs(k))).toString(16).padStart(2, "0")).join("");
    if (shades.size > 400) shades.clear();
    shades.set(id, c);
  }
  return c;
}
function hueOf(color: string): number {
  const [r, g, b] = rgb(color), hi = Math.max(r, g, b), d = hi - Math.min(r, g, b);
  if (d < 24) return -1; // a grey has no hue
  return 60 * (hi === r ? ((g - b) / d + 6) % 6 : hi === g ? (b - r) / d + 2 : (r - g) / d + 4);
}
/** An effect's own colours, unless it was given one of quite another hue: then
 *  shades of that. Blue fire is blue all through, and orange fire stays as painted. */
export function palette(color: string, usual: string, own: string[], tones: number[]): string[] {
  const a = hueOf(color), b = hueOf(usual);
  if (color === usual || (a >= 0 && b >= 0 && Math.min(Math.abs(a - b), 360 - Math.abs(a - b)) < 28)) return own;
  return tones.map((k) => shade(color, k));
}

// ---------- the brushes ----------

const glows = new Map<string, HTMLCanvasElement>();
/** A soft round light. Drawn from a small picture per colour: gradients are slow. */
export function glow(g: G, x: number, y: number, r: number, color: string, a: number, ry = r): void {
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
export function shape(g: G, pts: number[][], color: string, a = 1): void {
  if (a <= 0.004) return;
  g.globalAlpha = Math.min(1, a);
  g.fillStyle = color;
  g.beginPath();
  pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
  g.closePath();
  g.fill();
}
export function ring(g: G, x: number, y: number, rx: number, ry: number, width: number, color: string, a: number): void {
  if (a <= 0.004 || width <= 0 || rx <= 0 || ry <= 0) return;
  g.globalAlpha = Math.min(1, a);
  g.strokeStyle = color;
  g.lineWidth = width;
  g.beginPath();
  g.ellipse(x, y, rx, ry, 0, 0, TAU);
  g.stroke();
}
/** A thin line that tapers away at both ends. */
export function streak(g: G, x0: number, y0: number, x1: number, y1: number, width: number, color: string, a: number): void {
  const d = Math.hypot(x1 - x0, y1 - y0) || 1, nx = (-(y1 - y0) / d) * width / 2, ny = ((x1 - x0) / d) * width / 2;
  const mx = mix(x0, x1, 0.6), my = mix(y0, y1, 0.6);
  shape(g, [[x0, y0], [mx + nx, my + ny], [x1, y1], [mx - nx, my - ny]], color, a);
}
/** A four-pointed twinkle. */
export function twinkle(g: G, x: number, y: number, r: number, color: string, a: number, turn = 0): void {
  const pts: number[][] = [];
  for (let i = 0; i < 8; i++) {
    const q = turn + (i * TAU) / 8, k = i % 2 ? r * 0.16 : r;
    pts.push([x + Math.cos(q) * k, y + Math.sin(q) * k]);
  }
  shape(g, pts, color, a);
}
/** The blade of an arc: thin at the ends, thickest near its head. */
export function crescent(g: G, x: number, y: number, rx: number, ry: number, turn: number, a0: number, a1: number, width: number, color: string, a: number): void {
  if (Math.abs(a1 - a0) < 0.02 || rx <= 0) return;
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
export const light = (g: G, on = true) => { g.globalCompositeOperation = on ? "lighter" : "source-over"; };

/** Sparks thrown out from a point, pulled down as they go. */
export function sparks(g: G, o: Shot, t: number, n: number, reach: number, colors: string[], seed = 0, fall = 34): void {
  if (t <= 0 || t >= 1) return;
  for (let i = 0; i < n; i++) {
    const q = o.R(seed + i) * TAU, far = reach * o.s * (0.4 + o.R(seed + i + 50) * 0.75), e = out(t), e0 = out(Math.max(0, t - 0.12));
    const at = (k: number, tt: number) => [o.x + Math.cos(q) * far * k, o.y + Math.sin(q) * far * 0.8 * k + fall * o.s * tt * tt];
    const [x1, y1] = at(e, t), [x0, y0] = at(e0, Math.max(0, t - 0.12));
    streak(g, x0, y0, x1, y1, 3.4 * o.s * (1 - t * 0.6), colors[i % colors.length], 1 - t * t);
  }
}
/** Dust or smoke puffs, drawn as real colour rather than light. */
export function puffs(g: G, o: Shot, t: number, n: number, color: string, a: number, spread: number, rise: number, y: number, seed = 0): void {
  if (t <= 0 || t >= 1) return;
  for (let i = 0; i < n; i++) {
    const side = (i / Math.max(1, n - 1)) * 2 - 1 + (o.R(seed + i) - 0.5) * 0.4;
    glow(g, o.x + side * spread * o.s * (0.4 + out(t) * 0.7), y - rise * o.s * t * (0.4 + o.R(seed + i + 30)), (9 + o.R(seed + i + 60) * 12) * o.s * (0.5 + t), color, a * (1 - t));
  }
}
/** A blow landing: a hot flash and a ring of air. */
export function impact(g: G, o: Shot, t: number, color: string, r = 46): void {
  if (t <= 0 || t >= 1) return;
  glow(g, o.x, o.y, r * o.s * (0.7 + t * 0.7), color, (1 - t) * 0.85);
  glow(g, o.x, o.y, r * 0.5 * o.s * (1 - t * 0.4), "#ffffff", (1 - t * 1.6) * 0.95);
  ring(g, o.x, o.y, r * o.s * (0.3 + out(t) * 0.95), r * o.s * (0.3 + out(t) * 0.95), 5 * o.s * (1 - t), color, 1 - t);
}
/** Light lying on the ground around the feet. */
export const pool = (g: G, o: Shot, r: number, color: string, a: number) => glow(g, o.x, o.foot, r * o.s, color, a, r * 0.32 * o.s);

export function jagged(g: G, o: Shot, x0: number, y0: number, x1: number, y1: number, width: number, color: string, a: number, seed: number): number[][] {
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
export function sigil(g: G, x: number, y: number, r: number, turn: number, color: string, a: number, flat = 0.36): void {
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
export function flame(g: G, x: number, y: number, w: number, h: number, lean: number, color: string, a: number): void {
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
export function crystal(g: G, x: number, y: number, w: number, h: number, lean: number, a: number): void {
  const tip = [x + lean, y - h], l = [x - w / 2 + lean * 0.62, y - h * 0.68], r = [x + w / 2 + lean * 0.62, y - h * 0.62], m = [x + w * 0.08 + lean * 0.58, y - h * 0.6];
  shape(g, [tip, l, [x - w / 2, y], [x + w * 0.08, y + w * 0.12], m], "#bdefff", a);
  shape(g, [tip, r, [x + w / 2, y], [x + w * 0.08, y + w * 0.12], m], "#58a8f0", a);
  shape(g, [tip, l, m], "#f4fdff", a);
  shape(g, [tip, r, m], "#8fd0fa", a);
}
export function rock(g: G, o: Shot, x: number, y: number, r: number, turn: number, seed: number, a: number, base = "#8a6a4a", lit = "#c4a070"): void {
  const pts: number[][] = [];
  for (let i = 0; i < 7; i++) {
    const q = turn + (i * TAU) / 7, k = r * (0.72 + o.R(seed + i) * 0.4);
    pts.push([x + Math.cos(q) * k, y + Math.sin(q) * k]);
  }
  shape(g, pts, "#3a2a22", a);
  shape(g, pts.map(([px, py]) => [mix(x, px, 0.86), mix(y, py, 0.86)]), base, a);
  shape(g, pts.map(([px, py]) => [mix(x - r * 0.2, px, 0.5), mix(y - r * 0.24, py, 0.46)]), lit, a);
}
/** Cracks running out over the ground from under the target; `lit` glows inside. */
export function cracks(g: G, o: Shot, open: number, reach: number, a: number, lit = "", seed = 500): void {
  if (open <= 0.02 || a <= 0.004) return;
  for (let i = 0; i < 9; i++) {
    const q = (i * TAU) / 9 + (o.R(seed + i) - 0.5) * 0.5, far = reach * o.s * open * (0.6 + o.R(seed + i + 20) * 0.5);
    const mid: number[][] = [];
    for (let k = 0; k <= 5; k++) {
      const d = (far * k) / 5, bend = k % 2 ? (o.R(seed + i * 7 + k) - 0.5) * 0.5 : 0;
      mid.push([o.x + Math.cos(q + bend) * d, o.foot + Math.sin(q + bend) * d * 0.34]);
    }
    const band = (w: number) => mid.map(([x, y], k) => [x, y - w * (1 - k / 5)]).concat(mid.map(([x, y], k) => [x, y + w * (1 - k / 5)]).reverse());
    light(g, false);
    shape(g, band(4.6 * o.s), "#1c1218", a * 0.9);
    if (lit) { light(g); shape(g, band(3 * o.s), lit, a); shape(g, band(1.2 * o.s), "#ffffff", a * 0.7); }
  }
}
/** A pillar of light from the sky to the feet, brightest in the middle. */
export function pillar(g: G, o: Shot, wide: number, color: string, a: number): void {
  const r = wide * o.s;
  if (a <= 0.004 || r < 0.5) return;
  for (const [k, c, al] of [[1, color, 0.3], [0.6, shade(color, 0.6), 0.32], [0.2, "#ffffff", 0.5]] as const) {
    const f = g.createLinearGradient(o.x - r * k, 0, o.x + r * k, 0);
    f.addColorStop(0, c + "00"); f.addColorStop(0.3, c); f.addColorStop(0.7, c); f.addColorStop(1, c + "00");
    g.globalAlpha = Math.min(1, a * al);
    g.fillStyle = f;
    g.fillRect(o.x - r * k, o.sky, r * k * 2, Math.max(0, o.foot - o.sky));
  }
}
/** Bits thrown up and falling back: shards of ice, splinters, clods. */
export function shards(g: G, o: Shot, t: number, n: number, reach: number, up: number, colors: string[], seed = 0, size = 8): void {
  if (t <= 0 || t >= 1) return;
  for (let i = 0; i < n; i++) {
    const dx = (o.R(seed + i) * 2 - 1) * reach * o.s, x = o.x + dx * out(t), y = o.y - up * o.s * (0.4 + o.R(seed + i + 40)) * Math.sin(Math.min(1, t * 1.25) * Math.PI) + 70 * o.s * t * t;
    const r = size * o.s * (0.5 + o.R(seed + i + 80)), q = i + t * 9;
    shape(g, [[x + Math.cos(q) * r, y + Math.sin(q) * r], [x + Math.cos(q + 2.2) * r * 0.6, y + Math.sin(q + 2.2) * r * 0.6], [x + Math.cos(q + 3.7) * r * 0.8, y + Math.sin(q + 3.7) * r * 0.8]], colors[i % colors.length], 1 - part(t, 0.6, 1));
  }
}
/** A soft curve through these points, for shapes too round to give corner by corner. */
export function smooth(pts: number[][], steps = 5): number[][] {
  const line: number[][] = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[Math.max(0, i - 1)], b = pts[i], c = pts[i + 1], d = pts[Math.min(pts.length - 1, i + 2)];
    for (let k = 0; k < steps; k++) {
      const t = k / steps, u = t * t, w = u * t;
      line.push([0, 1].map((n) => 0.5 * (2 * b[n] + (c[n] - a[n]) * t + (2 * a[n] - 5 * b[n] + 4 * c[n] - d[n]) * u + (3 * b[n] - a[n] - 3 * c[n] + d[n]) * w)));
    }
  }
  line.push(pts[pts.length - 1]);
  return line;
}
/** Which side the attacker stands on: -1 left, 1 right. */
export const sideOf = (o: Shot): number => (o.to.x === o.x ? -1 : Math.sign(o.to.x - o.x));
