/* RPGAtlas — src/shared/battle-transitions.ts
   The screen effects between the map and a battle. Each one takes a picture of
   the map and draws it more and more broken up, from 0 (the whole picture) to 1
   (nothing left, so the battle underneath shows). Played from 1 back to 0 the
   same effect leaves a battle: the map puts itself together again. Pure canvas
   work, so the game and the Database preview show the same thing.
   GPL-3.0-or-later (see LICENSE). */

import { mulberry32 } from "./rng.js";

type Pen = CanvasRenderingContext2D;

export interface CutInput {
  /** What the player sees before the effect, drawn over the whole screen. */
  pic: HTMLCanvasElement;
  w: number;
  h: number;
  /** Where the hero stands: effects start or end there. */
  x: number;
  y: number;
  seed?: number;
}
/** Draws the screen at `t`, 0 to 1. The pen works in game pixels. */
export type CutDraw = (g: Pen, t: number) => void;

export interface CutEffect {
  id: string;
  name: string;
  group: string;
  /** What it looks like, in a few words. */
  about: string;
  /** How long it takes at normal speed. */
  ms: number;
  /** A built-in sound that suits it. */
  sound?: string;
  make: (o: CutInput) => CutDraw;
}

const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);
const mix = (a: number, b: number, k: number) => a + (b - a) * k;
/** Slow at both ends. */
const smooth = (k: number) => k * k * (3 - 2 * k);
/** The part of `t` between `from` and `to`, as 0 to 1. */
const span = (t: number, from: number, to: number) => clamp01((t - from) / (to - from));

/** The picture as a paint: whatever shape is filled shows its own part of it. */
function paintOf(o: CutInput): CanvasPattern {
  const p = o.pic.getContext("2d")!.createPattern(o.pic, "no-repeat")!;
  p.setTransform(new DOMMatrix([o.w / o.pic.width, 0, 0, o.h / o.pic.height, 0, 0]));
  return p;
}
const whole = (g: Pen, o: CutInput) => g.drawImage(o.pic, 0, 0, o.w, o.h);
function shade(g: Pen, o: CutInput, color: string, alpha: number): void {
  if (alpha <= 0) return;
  g.globalAlpha = Math.min(1, alpha);
  g.fillStyle = color;
  g.fillRect(-2, -2, o.w + 4, o.h + 4);
  g.globalAlpha = 1;
}
/** How far the farthest corner is from the hero. */
const reach = (o: CutInput) => Math.hypot(Math.max(o.x, o.w - o.x), Math.max(o.y, o.h - o.y));
const picture = (w: number, h: number): [HTMLCanvasElement, Pen] => {
  const c = document.createElement("canvas");
  c.width = Math.max(1, Math.round(w));
  c.height = Math.max(1, Math.round(h));
  return [c, c.getContext("2d")!];
};

// ---------------------------------------------------------------- gentle

const throughColor = (color: string) => (o: CutInput): CutDraw => (g, t) => {
  if (t < 0.5) whole(g, o);
  shade(g, o, color, t < 0.5 ? smooth(t * 2) : smooth(2 - t * 2));
};

/** A dark screen with a hole over the hero that closes, then opens again. */
const closingHole = (shape: (g: Pen, x: number, y: number, r: number) => void, size: number) => (o: CutInput): CutDraw => {
  const most = reach(o) * size;
  return (g, t) => {
    if (t < 0.5) whole(g, o);
    const open = Math.abs(1 - t * 2);
    if (open >= 1) return;
    g.fillStyle = "#05060c";
    g.beginPath();
    g.rect(-2, -2, o.w + 4, o.h + 4);
    // Into a battle it closes on the hero and opens in the middle.
    if (open > 0.002) shape(g, t < 0.5 ? o.x : o.w / 2, t < 0.5 ? o.y : o.h / 2, most * open * open + 2);
    g.fill("evenodd");
  };
};
function circle(g: Pen, x: number, y: number, r: number): void {
  g.moveTo(x + r, y);
  g.arc(x, y, r, 0, Math.PI * 2);
  g.closePath();
}
function star(g: Pen, x: number, y: number, r: number): void {
  for (let i = 0; i < 10; i++) {
    const a = (i * Math.PI) / 5 - Math.PI / 2, far = i % 2 ? r * 0.45 : r;
    g[i ? "lineTo" : "moveTo"](x + Math.cos(a) * far, y + Math.sin(a) * far);
  }
  g.closePath();
}

function waves(o: CutInput): CutDraw {
  const paint = paintOf(o), row = 3;
  return (g, t) => {
    if (t >= 1) return;
    g.fillStyle = paint;
    g.globalAlpha = 1 - span(t, 0.45, 1);
    const sway = 70 * t * t;
    for (let y = 0; y < o.h; y += row) {
      g.save();
      g.translate(Math.sin(y / 38 + t * 14) * sway + Math.sin(y / 13 - t * 9) * sway * 0.25, 0);
      g.fillRect(0, y, o.w, row);
      g.restore();
    }
    g.globalAlpha = 1;
  };
}

// ---------------------------------------------------------------- to pieces

type Point = [number, number];
function trace(g: Pen, pts: Point[]): void {
  g.beginPath();
  pts.forEach(([x, y], i) => g[i ? "lineTo" : "moveTo"](x, y));
  g.closePath();
}

/** Glass: cracks run out from the hero, then every piece tumbles away. */
function shatter(o: CutInput): CutDraw {
  const rnd = mulberry32(o.seed ?? 7);
  const paint = paintOf(o), far = reach(o);
  const spokes = 13, rings = [0, 0.09, 0.2, 0.36, 0.58, 0.85, 1.5];
  // One shared set of corners, so neighbours fit together exactly.
  const at: Point[][] = rings.map((r, i) => Array.from({ length: spokes }, (_, k) => {
    const a = ((k + (i ? (rnd() - 0.5) * 0.62 : 0)) / spokes) * Math.PI * 2;
    const d = r * far * (i && i < rings.length - 1 ? 0.8 + rnd() * 0.4 : 1);
    return [o.x + Math.cos(a) * d, o.y + Math.sin(a) * d];
  }));
  interface Shard { pts: Point[]; x: number; y: number; wait: number; vx: number; vy: number; spin: number; flip: number; axis: number }
  const shards: Shard[] = [];
  const add = (pts: Point[]) => {
    const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
    if (Math.max(...xs) < 0 || Math.min(...xs) > o.w || Math.max(...ys) < 0 || Math.min(...ys) > o.h) return;
    const x = xs.reduce((a, b) => a + b, 0) / pts.length, y = ys.reduce((a, b) => a + b, 0) / pts.length;
    const d = Math.hypot(x - o.x, y - o.y) || 1;
    shards.push({
      pts, x, y, wait: Math.min(1, d / far) * 0.16 + rnd() * 0.08,
      vx: ((x - o.x) / d) * o.w * (0.12 + rnd() * 0.22), vy: ((y - o.y) / d) * o.h * 0.16 - o.h * rnd() * 0.12,
      spin: (rnd() - 0.5) * 3.4, flip: 1.6 + rnd() * 4.2, axis: rnd() * Math.PI,
    });
  };
  for (let i = 0; i < rings.length - 1; i++)
    for (let k = 0; k < spokes; k++) {
      const n = (k + 1) % spokes, a = at[i][k], b = at[i][n], c = at[i + 1][n], d = at[i + 1][k], way = rnd();
      if (!i) add([a, c, d]);
      else if (way < 0.5) add([a, b, c, d]);
      else if (way < 0.75) { add([a, b, c]); add([a, c, d]); }
      else { add([a, b, d]); add([b, c, d]); }
    }
  const CRACK = 0.3;
  return (g, t) => {
    if (t <= 0) return whole(g, o);
    if (t >= 1) return;
    const crack = clamp01(t / (CRACK * 0.72));
    if (t < CRACK) {
      whole(g, o);
      // The cracks grow outwards from the hero.
      g.save();
      g.beginPath();
      circle(g, o.x, o.y, far * 1.05 * crack + 6);
      g.clip();
      for (const [color, width, off] of [["rgba(10,20,40,.55)", 2.6, 1.2], ["rgba(255,255,255,.9)", 1.3, 0]] as const) {
        g.strokeStyle = color;
        g.lineWidth = width;
        for (const s of shards) {
          trace(g, s.pts.map(([x, y]) => [x + off, y + off]));
          g.stroke();
        }
      }
      g.restore();
      shade(g, o, "#ffffff", 0.35 * (1 - crack));
      return;
    }
    const run = (t - CRACK) / (1 - CRACK);
    g.lineWidth = 1.2;
    for (const s of shards) {
      const u = span(run, s.wait, 0.76 + s.wait), fall = u * u;
      const turn = Math.cos(s.flip * fall), glint = Math.abs(Math.sin(s.flip * fall));
      g.save();
      g.globalAlpha = 1 - span(u, 0.72, 1);
      g.translate(s.x + s.vx * u, s.y + s.vy * u + o.h * 1.15 * fall);
      const grow = 1 + 0.35 * fall;
      g.rotate(s.spin * fall + s.axis);
      g.scale(grow, grow * (Math.abs(turn) < 0.04 ? 0.04 : turn));
      g.rotate(-s.axis);
      g.translate(-s.x, -s.y);
      trace(g, s.pts);
      g.fillStyle = paint;
      g.fill();
      g.fillStyle = "rgba(225,240,255," + 0.4 * glint + ")";
      g.fill();
      g.strokeStyle = "rgba(255,255,255,.75)";
      g.stroke();
      g.restore();
    }
    g.globalAlpha = 1;
  };
}

/** One bright cut, and the two halves of the picture slide apart along it. */
function slash(o: CutInput): CutDraw {
  const paint = paintOf(o), far = o.w + o.h, a = -Math.atan2(o.h, o.w) * 0.8;
  const [cx, cy] = [o.w / 2, o.h / 2], CUT = 0.3;
  return (g, t) => {
    if (t >= 1) return;
    const cut = smooth(span(t, 0.03, CUT)), go = span(t, CUT, 1), apart = go * go * go;
    const half = (side: number) => {
      g.save();
      g.translate(cx, cy);
      g.rotate(a);
      g.translate(side * far * 0.55 * apart, side * (far * 0.62 * apart + 5 * Math.min(1, go * 8)));
      g.beginPath();
      if (side < 0) g.rect(-far, -far, far * 2, far); else g.rect(-far, 0, far * 2, far);
      g.rotate(-a);
      g.translate(-cx, -cy);
      g.fillStyle = paint;
      g.fill();
      g.restore();
    };
    if (go <= 0) whole(g, o);
    else { half(-1); half(1); }
    if (cut <= 0) return;
    // The blade's trail: long and thin, brightest in the middle, gone soon after.
    const fade = 1 - span(t, CUT, CUT + 0.3);
    if (fade <= 0) return;
    g.save();
    g.translate(cx, cy);
    g.rotate(a);
    for (const [color, thick] of [["rgba(120,190,255,.55)", 16], ["#ffffff", 6]] as const) {
      const from = -far / 2, to = mix(from, far / 2, cut);
      g.globalAlpha = fade;
      g.fillStyle = color;
      g.beginPath();
      g.moveTo(from, 0);
      g.quadraticCurveTo((from + to) / 2, -thick * fade, to, 0);
      g.quadraticCurveTo((from + to) / 2, thick * fade, from, 0);
      g.fill();
    }
    g.restore();
    g.globalAlpha = 1;
    shade(g, o, "#ffffff", 0.45 * span(t, CUT - 0.1, CUT) * (1 - span(t, CUT, CUT + 0.18)));
  };
}

/** Squares over the whole screen; `when` says at what time (0 to 1) each goes. */
const squares = (size: number, when: (o: CutInput, col: number, row: number, cols: number, rows: number) => number, take: number, turn: number) =>
  (o: CutInput): CutDraw => {
    const paint = paintOf(o);
    const cols = Math.max(4, Math.round(o.w / size)), rows = Math.max(3, Math.round(o.h / size));
    const cw = o.w / cols, ch = o.h / rows;
    const cells = Array.from({ length: cols * rows }, (_, i) => {
      const col = i % cols, row = Math.floor(i / cols);
      return { x: col * cw, y: row * ch, at: clamp01(when(o, col, row, cols, rows)) * (1 - take) };
    });
    return (g, t) => {
      if (t <= 0) return whole(g, o);
      if (t >= 1) return;
      g.fillStyle = paint;
      for (const c of cells) {
        const u = span(t, c.at, c.at + take);
        // Half a pixel wider than its place, so resting squares show no seams.
        if (u <= 0) { g.fillRect(c.x - 0.5, c.y - 0.5, cw + 1, ch + 1); continue; }
        if (u >= 1) continue;
        const left = 1 - u * u;
        g.save();
        g.translate(c.x + cw / 2, c.y + ch / 2);
        g.rotate(turn * u * u);
        g.scale(left, left);
        g.translate(-c.x - cw / 2, -c.y - ch / 2);
        g.fillRect(c.x, c.y, cw, ch);
        g.restore();
      }
    };
  };
/** The way round a grid from its corner to the middle, as 0 to 1. */
export function spiralOrder(cols: number, rows: number): number[] {
  const order = new Array<number>(cols * rows).fill(-1);
  let col = 0, row = 0, dx = 1, dy = 0;
  for (let n = 0; n < cols * rows; n++) {
    order[row * cols + col] = n / Math.max(1, cols * rows - 1);
    const free = (c: number, r: number) => c >= 0 && r >= 0 && c < cols && r < rows && order[r * cols + c] < 0;
    if (!free(col + dx, row + dy)) [dx, dy] = [-dy, dx];
    col += dx;
    row += dy;
  }
  return order;
}
let spiral: { key: string; order: number[] } = { key: "", order: [] };
function spiralAt(cols: number, rows: number, i: number): number {
  const key = cols + "x" + rows;
  if (spiral.key !== key) spiral = { key, order: spiralOrder(cols, rows) };
  return spiral.order[i];
}

/** Bands that rush off to the left and right in turn. */
function strips(o: CutInput): CutDraw {
  const paint = paintOf(o), n = 12, tall = o.h / n;
  return (g, t) => {
    if (t >= 1) return;
    g.fillStyle = paint;
    for (let i = 0; i < n; i++) {
      const u = span(t, (i / n) * 0.35, 0.65 + (i / n) * 0.35);
      if (u >= 1) continue;
      g.save();
      g.translate((i % 2 ? 1 : -1) * (o.w + 4) * u * u * u, 0);
      g.fillRect(0, i * tall - (u ? 0 : 0.5), o.w, tall + (u ? 0 : 1));
      g.restore();
    }
  };
}

/** The picture runs down the screen like wet paint. */
function melt(o: CutInput): CutDraw {
  const paint = paintOf(o), rnd = mulberry32(o.seed ?? 11), wide = Math.max(4, o.w / 110);
  const waits: number[] = [];
  let at = rnd();
  for (let x = 0; x < o.w; x += wide) {
    at = clamp01(at + (rnd() - 0.5) * 0.34);
    waits.push(at * 0.4);
  }
  return (g, t) => {
    if (t <= 0) return whole(g, o);
    if (t >= 1) return;
    g.fillStyle = paint;
    waits.forEach((wait, i) => {
      const u = span(t, wait, 0.6 + wait), y = (o.h + 4) * u * u;
      if (u >= 1) return;
      g.save();
      g.translate(0, y);
      g.fillRect(i * wide - 0.5, 0, wide + 1, o.h - y);
      g.restore();
    });
  };
}

/** Holes with glowing edges eat the picture. */
function burn(o: CutInput): CutDraw {
  const rnd = mulberry32(o.seed ?? 3), mw = Math.round(o.w / 4), mh = Math.round(o.h / 4), EDGE = 0.13;
  const heat = new Float32Array(mw * mh);
  // Soft noise in three sizes.
  for (const [cell, weight] of [[46, 1], [19, 0.5], [7, 0.24]]) {
    const cols = Math.ceil(mw / cell) + 2, grid = Array.from({ length: cols * (Math.ceil(mh / cell) + 2) }, () => rnd());
    for (let y = 0; y < mh; y++)
      for (let x = 0; x < mw; x++) {
        const gx = Math.floor(x / cell), gy = Math.floor(y / cell), i = gy * cols + gx;
        const kx = smooth(x / cell - gx), ky = smooth(y / cell - gy);
        heat[y * mw + x] += weight * mix(mix(grid[i], grid[i + 1], kx), mix(grid[i + cols], grid[i + cols + 1], kx), ky);
      }
  }
  let low = Infinity, high = -Infinity;
  for (const v of heat) { if (v < low) low = v; if (v > high) high = v; }
  for (let i = 0; i < heat.length; i++) heat[i] = (heat[i] - low) / (high - low || 1);
  const [mask, m] = picture(mw, mh), [glow, gl] = picture(mw, mh), [left, l] = picture(o.pic.width, o.pic.height);
  const hole = m.createImageData(mw, mh), fire = gl.createImageData(mw, mh);
  return (g, t) => {
    if (t <= 0) return whole(g, o);
    if (t >= 1) return;
    const line = mix(-EDGE, 1.06, t);
    for (let i = 0, p = 0; i < heat.length; i++, p += 4) {
      const over = heat[i] - line; // below 0: burnt away
      hole.data[p + 3] = 255 * clamp01(over / 0.03);
      const hot = over > -0.03 && over < EDGE ? 1 - Math.abs(over) / EDGE : 0;
      fire.data[p] = 255;
      fire.data[p + 1] = 60 + 190 * hot * hot;
      fire.data[p + 2] = 90 * hot * hot * hot;
      fire.data[p + 3] = 255 * hot * clamp01((over + 0.03) / 0.03);
    }
    m.putImageData(hole, 0, 0);
    gl.putImageData(fire, 0, 0);
    l.globalCompositeOperation = "copy";
    l.drawImage(o.pic, 0, 0);
    l.globalCompositeOperation = "destination-in";
    l.imageSmoothingEnabled = true;
    l.drawImage(mask, 0, 0, left.width, left.height);
    g.save();
    g.drawImage(left, 0, 0, o.w, o.h);
    g.imageSmoothingEnabled = true;
    g.drawImage(glow, 0, 0, o.w, o.h);
    g.restore();
  };
}

// ---------------------------------------------------------------- movement

/** The view rushes forward to the hero. */
function rush(o: CutInput): CutDraw {
  return (g, t) => {
    if (t >= 1) return;
    const near = 1 + 5.5 * t * t * t, gone = span(t, 0.6, 1);
    const copies = t < 0.05 ? 1 : 7;
    for (let i = 0; i < copies; i++) {
      const s = near * (1 + i * 0.06 * t * 1.6);
      g.globalAlpha = (1 / (i + 1)) * (1 - gone);
      g.save();
      g.translate(o.x, o.y);
      g.scale(s, s);
      g.translate(-o.x, -o.y);
      whole(g, o);
      g.restore();
    }
    g.globalAlpha = 1;
    shade(g, o, "#ffffff", 0.7 * smooth(span(t, 0.3, 0.62)) * (1 - gone));
  };
}

/** The picture is stirred round and round, and drains away. */
function whirl(o: CutInput): CutDraw {
  const paint = paintOf(o), far = reach(o) + 4, n = 72;
  return (g, t) => {
    if (t <= 0) return whole(g, o);
    if (t >= 1) return;
    const size = 1 - smooth(span(t, 0.35, 1)), stir = 9 * t * t;
    const x = mix(o.x, o.w / 2, span(t, 0.35, 1)), y = mix(o.y, o.h / 2, span(t, 0.35, 1));
    g.strokeStyle = paint;
    g.lineWidth = far / n + 1.4;
    for (let i = 0; i < n; i++) {
      const k = 1 - (i + 0.5) / n;
      g.save();
      g.translate(x, y);
      g.rotate(stir * k * k + t * t * 1.5);
      g.scale(size, size);
      g.translate(-o.x, -o.y);
      g.beginPath();
      g.arc(o.x, o.y, ((i + 0.5) / n) * far, 0, Math.PI * 2); // a ring as one thick line: quick to draw
      g.stroke();
      g.restore();
    }
  };
}

/** Tall slats that turn on their edge, one after the other. */
function blinds(o: CutInput): CutDraw {
  const paint = paintOf(o), n = 12, wide = o.w / n;
  return (g, t) => {
    if (t <= 0) return whole(g, o);
    for (let i = 0; i < n; i++) {
      const u = smooth(span(t, (i / n) * 0.4, 0.6 + (i / n) * 0.4)), open = Math.cos((u * Math.PI) / 2);
      if (u >= 1) continue;
      const over = u ? 0 : 0.5, mid = (i + 0.5) * wide;
      g.save();
      g.translate(mid, 0);
      g.scale(open, 1);
      g.translate(-mid, 0);
      g.fillStyle = paint;
      g.fillRect(i * wide - over, 0, wide + over * 2, o.h);
      g.fillStyle = "rgba(4,6,16," + 0.7 * u + ")";
      g.fillRect(i * wide - over, 0, wide + over * 2, o.h);
      g.restore();
    }
  };
}

/** Two big doors swing open. */
function doors(o: CutInput): CutDraw {
  const paint = paintOf(o), mid = o.w / 2;
  return (g, t) => {
    if (t <= 0) return whole(g, o);
    if (t >= 1) return;
    const u = smooth(t), open = Math.cos((u * Math.PI) / 2);
    for (const side of [0, 1]) {
      // A leaf turns away from us: slices get lower towards its free edge.
      const slices = 28, wide = mid / slices;
      for (let i = 0; i < slices; i++) {
        const k = (i + 0.5) / slices, x = side ? o.w - (i + 1) * wide : i * wide;
        const deep = 1 / (1 + k * u * 0.55);
        const left = side ? o.w - (i + 1) * wide * open : i * wide * open;
        g.save();
        g.translate(left, o.h / 2);
        g.scale(open, deep);
        g.translate(-x, -o.h / 2);
        const seam = open > 0.02 ? 0.5 / open : 0;
        g.fillStyle = paint;
        g.fillRect(x - seam, 0, wide + seam * 2, o.h);
        g.fillStyle = "rgba(4,6,16," + 0.55 * u * (0.5 + k / 2) + ")";
        g.fillRect(x - seam, 0, wide + seam * 2, o.h);
        g.restore();
      }
    }
  };
}

/** The picture falls apart into bigger and bigger pixels. */
function mosaic(o: CutInput): CutDraw {
  const [small, s] = picture(o.w, o.h);
  return (g, t) => {
    if (t <= 0) return whole(g, o);
    if (t >= 1) return;
    const block = 1 + 62 * Math.pow(t, 1.7), sw = Math.max(1, Math.round(o.w / block)), sh = Math.max(1, Math.round(o.h / block));
    s.clearRect(0, 0, sw, sh);
    s.imageSmoothingEnabled = true;
    s.imageSmoothingQuality = "medium";
    s.drawImage(o.pic, 0, 0, sw, sh);
    g.save();
    g.imageSmoothingEnabled = false;
    g.globalAlpha = 1 - span(t, 0.62, 1);
    g.drawImage(small, 0, 0, sw, sh, 0, 0, o.w, o.h);
    g.restore();
  };
}

// ---------------------------------------------------------------- the list

export const CUT_EFFECTS: CutEffect[] = [
  { id: "shatter", name: "Shattering glass", group: "Breaks to pieces", ms: 1350, sound: "break", make: shatter,
    about: "The screen cracks around the hero, then the pieces tumble away." },
  { id: "slash", name: "Sword slash", group: "Breaks to pieces", ms: 950, sound: "slash", make: slash,
    about: "One bright cut, and the two halves slide apart." },
  { id: "tiles", name: "Spinning tiles", group: "Breaks to pieces", ms: 1050, sound: "teleport",
    about: "Squares spin away, starting at the hero.",
    make: squares(74, (o, c, r, cols, rows) => Math.hypot((c + 0.5) * (o.w / cols) - o.x, (r + 0.5) * (o.h / rows) - o.y) / reach(o), 0.42, 1.9) },
  { id: "spiral", name: "Spiral", group: "Breaks to pieces", ms: 1300, sound: "wind",
    about: "Squares vanish one by one, round and round to the middle.",
    make: squares(68, (_o, c, r, cols, rows) => spiralAt(cols, rows, r * cols + c), 0.14, 0) },
  { id: "strips", name: "Rushing strips", group: "Breaks to pieces", ms: 850, sound: "wind", make: strips,
    about: "Bands of the picture rush off to both sides." },
  { id: "melt", name: "Melting", group: "Breaks to pieces", ms: 1250, sound: "dark", make: melt,
    about: "The picture runs down the screen like wet paint." },
  { id: "burn", name: "Burning paper", group: "Breaks to pieces", ms: 1350, sound: "fire", make: burn,
    about: "Holes with glowing edges eat the picture." },
  { id: "rush", name: "Rush in", group: "Moves", ms: 850, sound: "wind", make: rush,
    about: "The view rushes at the hero, as in many classic games." },
  { id: "whirl", name: "Whirlpool", group: "Moves", ms: 1250, sound: "wind", make: whirl,
    about: "The picture is stirred round and round and drains away." },
  { id: "doors", name: "Big doors", group: "Moves", ms: 1000, sound: "door", make: doors,
    about: "The picture opens in the middle like two doors." },
  { id: "blinds", name: "Blinds", group: "Moves", ms: 900, sound: "page", make: blinds,
    about: "Tall slats turn one after the other." },
  { id: "mosaic", name: "Big pixels", group: "Moves", ms: 950, sound: "teleport", make: mosaic,
    about: "The pixels grow until nothing can be made out." },
  { id: "fade", name: "Fade through black", group: "Quiet", ms: 700, make: throughColor("#000000"),
    about: "The map goes dark, then the battle lights up." },
  { id: "flash", name: "White flash", group: "Quiet", ms: 650, sound: "encounter", make: throughColor("#ffffff"),
    about: "The map goes white, then the battle appears." },
  { id: "circle", name: "Closing circle", group: "Quiet", ms: 1050, make: closingHole(circle, 1.02),
    about: "A dark circle closes on the hero, then opens on the battle." },
  { id: "star", name: "Closing star", group: "Quiet", ms: 1050, sound: "magic", make: closingHole(star, 2.7),
    about: "Like the closing circle, in the shape of a star." },
  { id: "waves", name: "Dream waves", group: "Quiet", ms: 1150, sound: "magic", make: waves,
    about: "The picture ripples like water and fades." },
];
const byId = new Map(CUT_EFFECTS.map((e) => [e.id, e]));
export const cutEffect = (id: unknown): CutEffect | null => byId.get(String(id)) || null;

/** The effect for a player who asked for less motion. */
export const CALM_CUT = "fade";

// ---------------------------------------------------------------- settings

export type CutSpeed = "fast" | "normal" | "slow";
/** system.battleTransition, with every gap filled in. */
export interface CutSettings {
  /** An effect id, "none" or "random". */
  start: string;
  /** The same, or "same": the way in, backwards. */
  end: string;
  speed: CutSpeed;
  sound: boolean;
}
export const DEFAULT_CUT: CutSettings = { start: "shatter", end: "same", speed: "normal", sound: true };
export const CUT_PACE: Record<CutSpeed, number> = { fast: 0.6, normal: 1, slow: 1.7 };

const known = (id: unknown): id is string => id === "none" || id === "random" || byId.has(String(id));
export function cutSettings(raw: unknown): CutSettings {
  const r = (raw && typeof raw === "object" ? raw : {}) as Partial<CutSettings>;
  return {
    start: known(r.start) ? r.start : DEFAULT_CUT.start,
    end: known(r.end) ? r.end : DEFAULT_CUT.end,
    speed: r.speed && Object.hasOwn(CUT_PACE, r.speed) ? r.speed : DEFAULT_CUT.speed,
    sound: r.sound !== false,
  };
}
/** Which effects one battle uses. `own` is the troop's choice, `roll` a number
 *  from 0 to 1 for each "surprise". Null = no effect. */
export function cutsFor(set: CutSettings, own: unknown, roll: () => number): { start: CutEffect | null; end: CutEffect | null } {
  const pick = (id: string) => (id === "random" ? CUT_EFFECTS[Math.min(CUT_EFFECTS.length - 1, Math.floor(roll() * CUT_EFFECTS.length))] : cutEffect(id));
  const start = pick(known(own) ? own : set.start);
  return { start, end: set.end === "same" ? start : pick(set.end) };
}
