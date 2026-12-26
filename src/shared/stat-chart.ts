/* RPGAtlas — src/shared/stat-chart.ts
   The stat polygon in the Status and Equip menus: one corner per stat, a solid
   shape for the hero and a dashed one for what they are compared with. Where
   the hero's shape reaches further it is shaded in one color, where it falls
   short in another. Pure text output, so tests-unit/stat-chart.test.ts can
   check the geometry. GPL-3.0-or-later (see LICENSE). */

export interface ChartAxis {
  label: string;
  value: number;
  /** What `value` is compared with. */
  other: number;
}
export interface Point { x: number; y: number }

const angleOf = (i: number, count: number): number => -Math.PI / 2 + (i * 2 * Math.PI) / count;
const round = (n: number): number => Math.round(n * 100) / 100;

/** The corner of axis `i` for a value of `max` = the full radius. */
export function chartPoint(i: number, count: number, value: number, max: number, c: Point, radius: number): Point {
  const r = radius * Math.max(0, Math.min(1, max > 0 ? value / max : 0));
  const a = angleOf(i, count);
  return { x: round(c.x + Math.cos(a) * r), y: round(c.y + Math.sin(a) * r) };
}

function crossing(a1: Point, a2: Point, b1: Point, b2: Point): Point {
  const ax = a2.x - a1.x, ay = a2.y - a1.y, bx = b2.x - b1.x, by = b2.y - b1.y;
  const d = ax * by - ay * bx;
  const t = d ? ((b1.x - a1.x) * by - (b1.y - a1.y) * bx) / d : 0;
  return { x: round(a1.x + ax * t), y: round(a1.y + ay * t) };
}

/** The areas between two shapes, split into where the first reaches further
 *  (`higher`) and where the second does (`lower`). Works slice by slice, from
 *  one axis to the next; inside a slice the two edges cross at most once. */
export function compareAreas(axes: ChartAxis[], max: number, c: Point, radius: number): { higher: Point[][]; lower: Point[][] } {
  const n = axes.length;
  const higher: Point[][] = [], lower: Point[][] = [];
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    const d1 = axes[i].value - axes[i].other, d2 = axes[j].value - axes[j].other;
    if (!d1 && !d2) continue;
    const a1 = chartPoint(i, n, axes[i].value, max, c, radius), a2 = chartPoint(j, n, axes[j].value, max, c, radius);
    const b1 = chartPoint(i, n, axes[i].other, max, c, radius), b2 = chartPoint(j, n, axes[j].other, max, c, radius);
    if (d1 * d2 >= 0) {
      (d1 + d2 > 0 ? higher : lower).push([a1, a2, b2, b1]);
      continue;
    }
    const x = crossing(a1, a2, b1, b2);
    (d1 > 0 ? higher : lower).push([a1, x, b1]);
    (d2 > 0 ? higher : lower).push([a2, x, b2]);
  }
  return { higher, lower };
}

/** A full radius that leaves a little air around the largest value. */
export function chartMax(values: number[]): number {
  return Math.max(10, Math.ceil(Math.max(0, ...values) * 1.08));
}

const esc = (s: string): string => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const poly = (points: Point[]): string => "M" + points.map((p) => p.x + " " + p.y).join("L") + "Z";

/** The whole picture. Colors come from CSS classes (play.css, `.stat-chart`).
 *  With `compared` off there is one shape and no shading. */
export function statChartSvg(axes: ChartAxis[], max: number, compared: boolean, describe: string): string {
  const n = axes.length;
  const c = { x: 160, y: 132 }, R = 88;
  const ring = (k: number) => poly(axes.map((_a, i) => chartPoint(i, n, k, 1, c, R)));
  const shape = (key: "value" | "other") => axes.map((a, i) => chartPoint(i, n, a[key], max, c, R));
  let out = '<svg class="stat-chart" viewBox="0 0 320 264" role="img" aria-label="' + esc(describe).replace(/"/g, "&quot;") + '">';
  out += '<path class="sc-back" d="' + ring(1) + '"/>';
  for (const k of [0.25, 0.5, 0.75, 1]) out += '<path class="sc-ring" d="' + ring(k) + '"/>';
  for (let i = 0; i < n; i++) {
    const p = chartPoint(i, n, 1, 1, c, R);
    out += '<path class="sc-ring" d="M' + c.x + " " + c.y + "L" + p.x + " " + p.y + '"/>';
  }
  out += '<path class="sc-fill" d="' + poly(shape("value")) + '"/>';
  if (compared) {
    const areas = compareAreas(axes, max, c, R);
    if (areas.lower.length) out += '<path class="sc-lower" d="' + areas.lower.map(poly).join("") + '"/>';
    if (areas.higher.length) out += '<path class="sc-higher" d="' + areas.higher.map(poly).join("") + '"/>';
    out += '<path class="sc-other" d="' + poly(shape("other")) + '"/>';
  }
  out += '<path class="sc-line" d="' + poly(shape("value")) + '"/>';
  for (const p of shape("value")) out += '<circle class="sc-dot" cx="' + p.x + '" cy="' + p.y + '" r="3.2"/>';
  axes.forEach((a, i) => {
    const ang = angleOf(i, n), cos = Math.cos(ang), sin = Math.sin(ang);
    const x = round(c.x + cos * (R + 13));
    const y = round(c.y + sin * (R + 16) + (sin < -0.5 ? -8 : sin > 0.5 ? 6 : 0));
    const anchor = cos > 0.2 ? "start" : cos < -0.2 ? "end" : "middle";
    const diff = a.value - a.other;
    const mark = compared && diff
      ? '<tspan class="' + (diff > 0 ? "sc-up" : "sc-down") + '" dx="5">' + (diff > 0 ? "▲" : "▼") + Math.abs(diff) + "</tspan>"
      : "";
    out += '<text class="sc-label" x="' + x + '" y="' + y + '" text-anchor="' + anchor + '">' + esc(a.label) + "</text>" +
      '<text class="sc-value" x="' + x + '" y="' + round(y + 15) + '" text-anchor="' + anchor + '">' + a.value + mark + "</text>";
  });
  return out + "</svg>";
}
