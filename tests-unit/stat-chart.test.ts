/* RPGAtlas — tests-unit/stat-chart.test.ts
   The stat polygon: corners land where they should, and the areas where one
   shape reaches further than the other are found and named the right way
   round. GPL-3.0-or-later (see LICENSE). */

import { describe, expect, it } from "vitest";
import { chartMax, chartPoint, compareAreas, statChartSvg, type ChartAxis, type Point } from "../src/shared/stat-chart";

const C = { x: 0, y: 0 };
const axes = (values: number[], others: number[]): ChartAxis[] =>
  values.map((value, i) => ({ label: "S" + i, value, other: others[i] }));
const area = (p: Point[]): number =>
  Math.abs(p.reduce((sum, a, i) => { const b = p[(i + 1) % p.length]; return sum + a.x * b.y - b.x * a.y; }, 0)) / 2;
const total = (list: Point[][]): number => list.reduce((sum, p) => sum + area(p), 0);
const shape = (values: number[]): Point[] => values.map((v, i) => chartPoint(i, values.length, v, 10, C, 100));

describe("chartPoint", () => {
  it("puts the first corner straight up and the rest clockwise", () => {
    expect(chartPoint(0, 4, 10, 10, C, 100)).toEqual({ x: 0, y: -100 });
    expect(chartPoint(1, 4, 5, 10, C, 100).x).toBe(50);
  });
  it("stays inside the chart whatever the value", () => {
    expect(chartPoint(0, 4, 99, 10, C, 100).y).toBe(-100);
    expect(Math.abs(chartPoint(0, 4, -5, 10, C, 100).y)).toBe(0);
    expect(Math.abs(chartPoint(0, 4, 5, 0, C, 100).y)).toBe(0);
  });
});

describe("compareAreas", () => {
  it("finds nothing between two equal shapes", () => {
    expect(compareAreas(axes([5, 5, 5, 5, 5], [5, 5, 5, 5, 5]), 10, C, 100)).toEqual({ higher: [], lower: [] });
  });
  it("is all higher or all lower when one shape holds the other", () => {
    const up = compareAreas(axes([8, 8, 8, 8, 8], [4, 4, 4, 4, 4]), 10, C, 100);
    expect(up.higher).toHaveLength(5);
    expect(up.lower).toHaveLength(0);
    expect(compareAreas(axes([4, 4, 4, 4, 4], [8, 8, 8, 8, 8]), 10, C, 100).higher).toHaveLength(0);
  });
  it("splits a slice where the edges cross, and the areas add up", () => {
    const a = [9, 3, 6, 4, 8], b = [4, 7, 6, 8, 2];
    const { higher, lower } = compareAreas(axes(a, b), 10, C, 100);
    expect(higher.length).toBeGreaterThan(0);
    expect(lower.length).toBeGreaterThan(0);
    expect(total(higher) - total(lower)).toBeCloseTo(area(shape(a)) - area(shape(b)), 0);
  });
});

describe("statChartSvg", () => {
  it("marks each stat that differs, and only those", () => {
    const svg = statChartSvg(axes([9, 5, 5, 5, 2], [5, 5, 5, 5, 5]), 10, true, "Ardan");
    expect(svg).toContain("▲4");
    expect(svg).toContain("▼3");
    expect(svg.match(/<tspan/g)).toHaveLength(2);
  });
  it("draws one plain shape when nothing is compared", () => {
    const svg = statChartSvg(axes([9, 5, 5], [5, 5, 5]), 10, false, "Ardan");
    expect(svg).not.toMatch(/sc-(other|higher|lower|up|down)/);
  });
  it("keeps names from breaking the page", () => {
    expect(statChartSvg(axes([1, 1, 1], [1, 1, 1]), 10, false, 'A "<b>"')).toContain('aria-label="A &quot;&lt;b&gt;&quot;"');
  });
  it("leaves air around the largest value", () => {
    expect(chartMax([50, 20])).toBe(54);
    expect(chartMax([])).toBe(10);
  });
});
