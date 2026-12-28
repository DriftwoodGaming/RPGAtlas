/* RPGAtlas — src/shared/effect-art.ts
   The pictures battle effects are made with: weapons, claws, leaves, feathers,
   skulls, hearts, runes and so on. They are painted by the same pen as the tiles,
   people and monsters (js/art-core.js), so they share one light and one palette.

   Every picture is described on a 96 x 96 stage and painted once, the first time
   it is needed. Weapons and arrows point up. `npm run art:sheet` paints them all
   onto one big sheet to look at. To add one: write its lines in ART, with a name
   and a heading; the editor's lists, the sheet and the tests find it by themselves.
   Copyright (C) 2026 RPGAtlas contributors — GPL-3.0-or-later (see LICENSE). */
/* eslint-disable @typescript-eslint/no-explicit-any */

import type { G } from "./effect-brushes.js";

const STAGE = 96;
/** Pixels each picture is painted at: more than it is usually shown at. */
export const ART_SIZE = 144;

interface Stage { fill: (s: any, color: string, o?: any) => Stage; flat: (s: any, color: string, o?: any) => Stage; outline: (strength?: number) => Stage }
interface Art { name: string; group: string; draw: (Z: Stage, A: any) => void }

const STEEL = "#b8c6dc", GOLD = "#e8b83c", WOOD = "#9a6438", LEATHER = "#6a4230", INK = "#241630";
/** Turn a list of points by `turn` around (x, y). */
const spin = (pts: number[][], x: number, y: number, turn: number) => pts.map(([u, v]) => [x + (u - x) * Math.cos(turn) - (v - y) * Math.sin(turn), y + (u - x) * Math.sin(turn) + (v - y) * Math.cos(turn)]);
const round = (n: number, fn: (q: number, i: number) => void) => { for (let i = 0; i < n; i++) fn((i / n) * Math.PI * 2, i); };
const starPts = (n: number, r0: number, r1: number, x = 48, y = 48, turn = -Math.PI / 2) => Array.from({ length: n * 2 }, (_, i) => { const q = turn + (i * Math.PI) / n, r = i % 2 ? r1 : r0; return [x + Math.cos(q) * r, y + Math.sin(q) * r]; });

function blade(Z: Stage, A: any, pts: number[][], color: string, edge: string): void {
  Z.fill(A.poly(pts), color, { r: 7 });
  Z.flat(A.poly(pts.map(([x, y]) => [x < 48 ? x + 1.6 : 48, y])), edge, { t: 0.18 });
  Z.flat(A.poly(pts.map(([x, y]) => [x > 48 ? x - 1.6 : 48, y])), color, { t: -0.1 });
}
function haft(Z: Stage, A: any, y0: number, y1: number, r = 2.6): void {
  Z.fill(A.cap(48, y0, 48, y1, r), WOOD, { r: 3, tex: (_x: number, y: number) => (Math.floor(y / 5) % 2 ? -0.05 : 0.03) });
}
function noteHead(Z: Stage, A: any, x: number, y: number, color: string): void { Z.fill(A.ell(x, y, 11, 8, -0.4), color, { r: 8 }); }
function jaw(Z: Stage, A: any): void { // upper jaw, teeth downwards
  Z.fill(A.cut(A.ell(48, 50, 42, 36), A.rect(0, 52, 96, 60)), "#8a2c3c", { r: 14 });
  Z.fill(A.cut(A.ell(48, 56, 32, 24), A.rect(0, 53, 96, 60)), "#4a1024", { r: 8, t: -0.1 });
  [[10, 12, 26], [24, 11, 17], [37, 11, 13], [48, 11, 12], [59, 11, 13], [72, 11, 17], [86, 12, 26]].forEach(([x, w, h]) => Z.fill(A.poly([[x - w / 2, 48], [x + w / 2, 48], [x + (48 - x) * 0.1, 50 + h]], 1), "#fbf4e2", { r: 5 }));
}
/** A stroke that looks like a carved, glowing sign. */
function sign(Z: Stage, A: any, color: string, ...lines: number[][]): void {
  const strokes = (r: number) => A.uni(...lines.map(([x0, y0, x1, y1]) => A.cap(x0, y0, x1, y1, r)));
  Z.fill(strokes(6), color, { r: 6 }); Z.flat(strokes(2.2), "#ffffff", { t: 0.2 });
}

export const ART: Record<string, Art> = {
  // ---------- weapons ----------
  sword: { name: "Sword", group: "Weapons", draw(Z, A) {
    blade(Z, A, [[48, 3], [55, 14], [54, 64], [42, 64], [41, 14]], STEEL, "#eef6ff");
    Z.fill(A.cap(48, 66, 48, 86, 3.6), LEATHER, { r: 4, tex: (_x: number, y: number) => (Math.floor(y / 3) % 2 ? -0.1 : 0.06) });
    Z.fill(A.uni(A.cap(30, 63, 66, 63, 3.6), A.circ(29, 62, 4.6), A.circ(67, 62, 4.6)), GOLD, { r: 5 }); Z.fill(A.circ(48, 88, 5.4), GOLD, { r: 5 }); Z.fill(A.circ(48, 63, 4), "#d84848", { r: 4, t: 0.1 }); Z.outline();
  } },
  holysword: { name: "Sword of light", group: "Weapons", draw(Z, A) {
    blade(Z, A, [[48, 1], [58, 18], [55, 62], [41, 62], [38, 18]], "#ffe8a8", "#ffffff");
    for (const s of [-1, 1]) for (let i = 0; i < 3; i++) Z.fill(A.curve(48 + s * 5, 64 + i * 2, 48 + s * (22 - i * 4), 62 + i * 3, 48 + s * (34 - i * 7), 46 + i * 7, 4, 1), i ? "#ffffff" : GOLD, { r: 4 });
    Z.fill(A.cap(48, 66, 48, 88, 3.6), "#f8f4ff", { r: 4 }); Z.fill(A.circ(48, 65, 6), "#58b8ff", { r: 6, t: 0.08 }); Z.fill(A.circ(48, 90, 4.6), GOLD, { r: 5 }); Z.outline(0.6);
  } },
  darksword: { name: "Cursed sword", group: "Weapons", draw(Z, A) {
    blade(Z, A, [[48, 2], [57, 16], [54, 24], [60, 32], [54, 40], [58, 50], [54, 62], [42, 62], [38, 50], [42, 40], [36, 32], [42, 24], [39, 16]], "#4a3a6a", "#b088f0");
    Z.fill(A.uni(A.curve(48, 64, 34, 66, 26, 54, 4.6, 1.6), A.curve(48, 64, 62, 66, 70, 54, 4.6, 1.6)), "#38283e", { r: 5 });
    Z.fill(A.cap(48, 66, 48, 88, 3.6), "#2c1c38", { r: 4 }); Z.fill(A.circ(48, 63, 5), "#ff4a6a", { r: 5, t: 0.14 }); Z.fill(A.poly([[43, 86], [53, 86], [48, 95]], 1), "#8a6ab8", { r: 3 }); Z.outline();
  } },
  axe: { name: "Battle axe", group: "Weapons", draw(Z, A) {
    haft(Z, A, 12, 90, 3);
    for (const s of [-1, 1]) {
      const X = (x: number) => 48 + s * x, head = A.poly([[X(3), 22], [X(14), 17], [X(30), 4], [X(38), 22], [X(38), 40], [X(30), 56], [X(14), 42], [X(3), 38]], 1);
      Z.fill(head, STEEL, { r: 9 }); Z.flat(A.both(head, A.cut(A.circ(X(10), 30, 60), A.ell(X(10), 30, 24, 40))), "#f2f8ff", { t: 0.14 }); Z.fill(A.circ(X(12), 30, 3), GOLD, { r: 3 });
    }
    Z.fill(A.rect(42, 20, 12, 20, 2), "#7a5a3c", { r: 4 }); Z.fill(A.poly([[43, 16], [53, 16], [48, 3]], 1), STEEL, { r: 4 }); Z.fill(A.circ(48, 91, 4), GOLD, { r: 4 }); Z.outline();
  } },
  hammer: { name: "War hammer", group: "Weapons", draw(Z, A) {
    haft(Z, A, 30, 91, 3.4); Z.fill(A.box(48, 24, 30, 15, 4), "#8c96aa", { r: 9 });
    for (const x of [17, 79]) Z.fill(A.box(x, 24, 6, 19, 3), "#aeb8cc", { r: 5 });
    Z.fill(A.box(48, 24, 6, 17, 2), GOLD, { r: 4 }); Z.fill(A.poly(starPts(4, 7, 2.6, 32, 24)), "#ffe9a0", { r: 3 }); Z.fill(A.poly(starPts(4, 7, 2.6, 64, 24)), "#ffe9a0", { r: 3 });
    Z.fill(A.cap(48, 74, 48, 86, 4.2), LEATHER, { r: 4, tex: (_x: number, y: number) => (Math.floor(y / 3) % 2 ? -0.1 : 0.06) }); Z.fill(A.circ(48, 91, 5), GOLD, { r: 5 }); Z.outline();
  } },
  spear: { name: "Spear", group: "Weapons", draw(Z, A) {
    haft(Z, A, 26, 94, 2.4); blade(Z, A, [[48, 1], [57, 20], [51, 32], [45, 32], [39, 20]], STEEL, "#f4faff");
    Z.fill(A.rect(43, 30, 10, 7, 2), GOLD, { r: 3 }); Z.fill(A.curve(50, 37, 62, 42, 58, 56, 3.4, 1), "#d84848", { r: 3 }); Z.outline();
  } },
  dagger: { name: "Throwing knife", group: "Weapons", draw(Z, A) {
    blade(Z, A, [[48, 6], [59, 40], [52, 54], [44, 54], [37, 40]], "#8894ac", "#dfeaf8"); Z.fill(A.cap(48, 54, 48, 74, 3.4), "#38405a", { r: 4, tex: (_x: number, y: number) => (Math.floor(y / 3) % 2 ? -0.12 : 0.08) });
    Z.fill(A.cut(A.circ(48, 82, 8), A.circ(48, 82, 4)), "#8894ac", { r: 3 }); Z.outline();
  } },
  shuriken: { name: "Throwing star", group: "Weapons", draw(Z, A) {
    round(4, (q) => { Z.fill(A.poly(spin([[48, 3], [58, 40], [40, 42]], 48, 48, q)), "#8a98b4", { r: 6 }); Z.flat(A.poly(spin([[48, 7], [48, 40], [42, 42]], 48, 48, q)), "#e4eefc", { t: 0.12 }); });
    Z.fill(A.circ(48, 48, 12), "#66728e", { r: 6 }); Z.flat(A.circ(48, 48, 5), INK, { t: -0.3 }); Z.outline();
  } },
  scythe: { name: "Scythe", group: "Weapons", draw(Z, A) {
    Z.fill(A.curve(66, 12, 56, 50, 68, 90, 3.2, 2.8), "#6a4a5c", { r: 3 });
    const edge = A.cut(A.ell(47, 44, 43, 38), A.ell(51, 59, 45, 40)); Z.fill(edge, "#9aa6c4", { r: 7 }); Z.flat(A.cut(edge, A.ell(48, 48, 43, 38)), "#f0f4ff", { t: 0.16 });
    Z.fill(A.circ(65, 17, 6.4), "#7a4ab0", { r: 5 }); Z.fill(A.circ(68, 90, 3.6), GOLD, { r: 3 }); Z.outline();
  } },
  arrow: { name: "Arrow", group: "Weapons", draw(Z, A) {
    Z.fill(A.cap(48, 16, 48, 84, 2), "#e0bc84", { r: 2 }); blade(Z, A, [[48, 2], [57, 21], [48, 17], [39, 21]], STEEL, "#f4faff");
    for (const s of [-1, 1]) { Z.fill(A.poly([[48 + s, 68], [48 + s * 9, 76], [48 + s * 9, 94], [48 + s, 86]]), "#e05848", { r: 3 }); Z.flat(A.cap(48 + s * 2, 80, 48 + s * 8, 86, 0.8), "#ffffff"); } Z.outline();
  } },
  shield: { name: "Shield", group: "Weapons", draw(Z, A) {
    const body = (k: number) => A.poly([[48, 6 + k], [62, 12 + k * 0.8], [82 - k, 13 + k * 0.7], [81 - k, 46], [70 - k * 0.7, 72 - k * 0.5], [48, 92 - k * 1.2], [26 + k * 0.7, 72 - k * 0.5], [15 + k, 46], [14 + k, 13 + k * 0.7], [34, 12 + k * 0.8]], 1);
    Z.fill(body(0), GOLD, { r: 7 }); Z.fill(body(7), "#3f7ad8", { r: 18 }); Z.flat(A.both(body(7), A.rect(48, 0, 50, 96)), "#2c5cb8", { a: 0.35 });
    Z.fill(A.poly(starPts(4, 24, 7, 48, 46)), "#fff0b8", { r: 6 }); Z.fill(A.circ(48, 46, 6), "#ffffff", { r: 6 }); Z.outline();
  } },
  fist: { name: "Fist", group: "Weapons", draw(Z, A) {
    Z.fill(A.box(48, 78, 19, 14, 4), "#b03838", { r: 7 }); Z.fill(A.box(48, 70, 22, 5, 2), GOLD, { r: 4 }); Z.fill(A.box(48, 48, 29, 23, 10), "#e8b088", { r: 14 });
    for (let i = 0; i < 4; i++) Z.fill(A.box(26 + i * 14.6, 31, 7.6, 15, 6.4), "#f0bc94", { r: 8 });
    Z.fill(A.melt(4, A.cap(20, 50, 44, 56, 7.6), A.circ(46, 55, 7)), "#f6c8a0", { r: 7 }); Z.outline();
  } },
  bomb: { name: "Bomb", group: "Weapons", draw(Z, A) {
    Z.fill(A.circ(46, 58, 32), "#3c4058", { r: 24 }); Z.flat(A.ell(34, 44, 9, 6, -0.7), "#c8d4ee", { t: 0.1, a: 0.8 }); Z.fill(A.box(60, 28, 9, 7, 2, 0.6), "#666e8a", { r: 4 });
    Z.fill(A.curve(63, 23, 72, 8, 80, 16, 2.4, 2), "#d8c090", { r: 2 }); Z.fill(A.poly(starPts(6, 14, 5, 82, 16)), "#ffb830", { r: 5 }); Z.flat(A.circ(82, 16, 4), "#ffffff"); Z.outline();
  } },
  chain: { name: "Chain", group: "Weapons", draw(Z, A) {
    const link = (y: number) => A.cut(A.box(48, y, 13, 20, 12), A.box(48, y, 6, 13, 6));
    Z.fill(link(22), "#8c96b0", { r: 5 }); Z.fill(link(74), "#8c96b0", { r: 5 }); Z.fill(A.cap(48, 36, 48, 60, 5), "#b4c0d8", { r: 5 }); Z.outline();
  } },
  // ---------- beasts ----------
  claws: { name: "Beast claws", group: "Beasts", draw(Z, A) {
    [[18, 30], [38, 14], [58, 14], [78, 30]].forEach(([x, y], i) => Z.fill(A.curve(30 + i * 12, 72, x, y + 34, x + (48 - x) * 0.1, y - 8, 8, 0.6), "#f6ead0", { r: 7 }));
    Z.fill(A.melt(8, A.ell(48, 76, 30, 16), A.circ(28, 64, 8), A.circ(41, 57, 9), A.circ(55, 57, 9), A.circ(68, 64, 8)), "#7a4a5c", { r: 14 }); Z.outline();
  } },
  jaws: { name: "Fangs", group: "Beasts", draw(Z, A) { jaw(Z, A); Z.outline(); } },
  bat: { name: "Bat", group: "Beasts", draw(Z, A) {
    for (const s of [-1, 1]) { const X = (x: number) => 48 + s * x; Z.fill(A.poly([[X(6), 44], [X(18), 24], [X(46), 16], [X(40), 36], [X(45), 58], [X(32), 50], [X(24), 66], [X(14), 56]], 1), "#5a3a86", { r: 7 }); Z.fill(A.cap(X(16), 26, X(24), 62, 1.4), "#7a54ac", { r: 1.6 }); Z.fill(A.cap(X(18), 25, X(42), 54, 1.4), "#7a54ac", { r: 1.6 }); Z.fill(A.poly([[X(1), 34], [X(9), 18], [X(12), 36]], 1), "#4a2c70", { r: 4 }); }
    Z.fill(A.melt(4, A.circ(48, 42, 13), A.ell(48, 58, 10, 13)), "#4a2c70", { r: 10 }); for (const x of [43, 53]) { Z.flat(A.circ(x, 40, 3), "#ffd84a"); Z.fill(A.poly([[x - 2, 48], [x + 2, 48], [x, 54]]), "#ffffff", { r: 2 }); } Z.outline();
  } },
  dragon: { name: "Dragon head", group: "Beasts", draw(Z, A) { // facing left
    Z.fill(A.curve(80, 88, 92, 58, 60, 46, 3, 15), "#c03a30", { r: 14, tex: (x: number, y: number) => 0.06 * Math.sin((x + y) * 0.5) });
    for (let i = 0; i < 5; i++) Z.fill(A.poly([[62 + i * 7, 30 + i * i * 1.4], [74 + i * 7, 36 + i * i * 1.8], [78 + i * 4, 16 + i * i * 1.7]], 1), "#f0b048", { r: 4 });
    Z.fill(A.curve(58, 32, 74, 10, 92, 8, 5.4, 1), "#f4e4c0", { r: 5 }); Z.fill(A.curve(50, 32, 58, 12, 72, 2, 4.4, 0.8), "#f4e4c0", { r: 4 });
    Z.fill(A.poly([[52, 66], [18, 78], [12, 70], [46, 56]], 3), "#a02c2c", { r: 7 }); Z.flat(A.poly([[48, 62], [16, 72], [10, 58], [40, 52]]), "#5a0c1c", { t: -0.1 });
    Z.fill(A.melt(8, A.circ(54, 42, 18), A.cap(50, 46, 14, 52, 11, 8)), "#d84838", { r: 14 });
    [[12, 60], [21, 59], [30, 58], [39, 58]].forEach(([x, y]) => Z.fill(A.poly([[x - 4, y - 2], [x + 4, y - 2], [x, y + 9]], 0.6), "#fff8e4", { r: 3 })); [[20, 72], [30, 69]].forEach(([x, y]) => Z.fill(A.poly([[x - 3, y], [x + 3, y], [x, y - 8]], 0.6), "#fff8e4", { r: 3 }));
    Z.flat(A.ell(46, 36, 6, 4.4, 0.3), "#ffe04a"); Z.flat(A.ell(45, 36, 1.6, 4), INK, { t: -0.3 }); Z.fill(A.cap(38, 32, 54, 30, 2.4), "#902424", { r: 2 }); Z.flat(A.circ(11, 47, 1.8), INK, { t: -0.3 }); Z.outline();
  } },
  phoenix: { name: "Firebird", group: "Beasts", draw(Z, A) { // from the front, wings up
    for (const s of [-1, 1]) {
      const X = (x: number) => 48 + s * x;
      for (let i = 0; i < 6; i++) Z.fill(A.curve(X(6), 50, X(20 + i * 3), 40 - i * 2 + i * i, X(24 + i * 4.2), 5 + i * 9, 5, 1), ["#ffe27a", "#ffc040", "#ff9a30", "#ff7a28", "#f05a28", "#d84028"][i], { r: 5 });
      for (let i = 0; i < 3; i++) Z.fill(A.curve(X(2), 62, X(6 + i * 7), 74, X(4 + i * 10), 94 - i * 6, 4, 0.8), i ? "#ff9a30" : "#ffe27a", { r: 4 });
    }
    Z.fill(A.melt(6, A.ell(48, 54, 10, 15), A.circ(48, 32, 8)), "#ff8a2c", { r: 10 }); Z.fill(A.ell(48, 58, 6, 10), "#ffe27a", { r: 6 }); Z.fill(A.poly([[45, 33], [51, 33], [48, 41]], 0.6), "#fff0b0", { r: 3 });
    for (const x of [-7, 0, 7]) Z.fill(A.curve(48, 26, 48 + x * 0.6, 18, 48 + x, 12 + Math.abs(x) * 0.4, 2.4, 0.8), "#ffe27a", { r: 2 }); for (const x of [44, 52]) Z.flat(A.circ(x, 30, 1.8), INK, { t: -0.3 }); Z.outline(0.55);
  } },
  butterfly: { name: "Butterfly", group: "Beasts", draw(Z, A) {
    for (const s of [-1, 1]) { const X = (x: number) => 48 + s * x; Z.fill(A.ell(X(22), 34, 23, 17, s * -0.6), "#58a8f0", { r: 9 }); Z.fill(A.ell(X(17), 64, 15, 18, s * 0.5), "#8a7af0", { r: 8 }); Z.flat(A.ell(X(26), 31, 9, 6, s * -0.6), "#d8f2ff", { t: 0.1 }); Z.flat(A.circ(X(19), 67, 5), "#ffd8f4", { t: 0.1 }); Z.fill(A.curve(48, 24, X(4), 14, X(13), 8, 1.4, 1), INK, { r: 1 }); Z.flat(A.circ(X(13), 8, 2.4), GOLD); }
    Z.fill(A.cap(48, 28, 48, 74, 4.4, 2.4), "#4a3a68", { r: 4 }); Z.outline();
  } },
  frog: { name: "Frog", group: "Beasts", draw(Z, A) { // from the front
    for (const s of [-1, 1]) { const X = (x: number) => 48 + s * x; Z.fill(A.ell(X(30), 76, 15, 11, s * 0.3), "#4a9a34", { r: 9 }); Z.fill(A.circ(X(22), 26, 14), "#5cb83e", { r: 10 }); }
    Z.fill(A.melt(8, A.ell(48, 48, 39, 27), A.ell(48, 68, 30, 20)), "#68c848", { r: 18 }); Z.fill(A.ell(48, 74, 22, 13), "#d8f0a0", { r: 9 });
    for (const x of [26, 70]) { Z.fill(A.circ(x, 25, 9.4), "#fff8d8", { r: 6 }); Z.flat(A.ell(x, 26, 6, 3.4), INK, { t: -0.3 }); }
    Z.flat(A.curve(18, 48, 48, 64, 78, 48, 1.8, 1.8), "#2c5a24", { t: -0.1 }); for (const x of [43, 53]) Z.flat(A.circ(x, 41, 1.6), "#2c5a24", { t: -0.1 }); for (const x of [17, 79]) Z.flat(A.ell(x, 55, 5, 3), "#ff9a88", { a: 0.6 }); Z.outline();
  } },
  web: { name: "Spider web", group: "Beasts", draw(Z, A) {
    const ends = Array.from({ length: 8 }, (_, i) => [48 + Math.cos((i * Math.PI) / 4 + 0.2) * 45, 48 + Math.sin((i * Math.PI) / 4 + 0.2) * 45]), lines: any[] = ends.map(([x, y]) => A.cap(48, 48, x, y, 1.5));
    for (const k of [0.3, 0.55, 0.8]) ends.forEach(([x, y], i) => { const [u, v] = ends[(i + 1) % 8], at = (a: number, b: number) => 48 + ((a + b) / 2 - 48) * k * 0.86, e = (a: number) => 48 + (a - 48) * k; lines.push(A.cap(e(x), e(y), at(x, u), at(y, v), 1.2), A.cap(at(x, u), at(y, v), e(u), e(v), 1.2)); });
    Z.fill(A.uni(...lines), "#f0f0fa", { r: 2, e: 0 }); Z.outline(0.3);
  } },
  // ---------- nature ----------
  leaf: { name: "Leaf", group: "Nature", draw(Z, A) {
    const body = A.both(A.circ(24, 48, 50), A.circ(72, 48, 50)); Z.fill(A.cap(48, 84, 52, 95, 2.4), "#6a5a30", { r: 2 });
    Z.fill(body, "#58b048", { r: 12 }); Z.flat(A.both(body, A.rect(48, 0, 48, 96)), "#3c8a40", { a: 0.4 }); Z.fill(A.cap(48, 12, 48, 88, 1.6, 2.2), "#c8ec8a", { r: 2, e: 0.2 });
    for (let i = 0; i < 5; i++) for (const s of [-1, 1]) Z.flat(A.cap(48, 30 + i * 11, 48 + s * (12 - Math.abs(i - 2) * 1.6), 21 + i * 11, 0.9), "#a8dc70"); Z.outline();
  } },
  petal: { name: "Petal", group: "Nature", draw(Z, A) {
    Z.fill(A.cut(A.melt(10, A.ell(48, 40, 25, 30), A.cap(48, 60, 48, 86, 12, 3)), A.poly([[40, 4], [56, 4], [48, 22]])), "#f8a0c0", { r: 18 }); Z.flat(A.ell(40, 40, 6, 16, 0.2), "#ffe4f0", { t: 0.12, a: 0.7 }); Z.flat(A.cap(48, 60, 48, 84, 3, 1), "#e06898", { a: 0.6 }); Z.outline(0.55);
  } },
  rose: { name: "Rose", group: "Nature", draw(Z, A) {
    Z.fill(A.curve(48, 54, 52, 74, 44, 95, 2.6, 2.2), "#4a8a3c", { r: 2 }); Z.fill(A.ell(62, 74, 13, 6, -0.5), "#58a848", { r: 5 }); Z.fill(A.ell(33, 82, 12, 6, 0.5), "#58a848", { r: 5 });
    round(5, (q) => Z.fill(A.ell(48 + Math.cos(q - 0.3) * 16, 36 + Math.sin(q - 0.3) * 14, 18, 16, q), "#d83050", { r: 9, t: -0.04 })); round(3, (q) => Z.fill(A.ell(48 + Math.cos(q + 0.5) * 8, 34 + Math.sin(q + 0.5) * 7, 13, 11, q), "#f04868", { r: 7 }));
    Z.fill(A.circ(48, 33, 8), "#ff7088", { r: 6 }); Z.fill(A.curve(43, 35, 47, 26, 53, 33, 1.4, 1.2), "#a81c3c", { r: 1, e: 0 }); Z.outline();
  } },
  snowflake: { name: "Snowflake", group: "Nature", draw(Z, A) {
    const arms: any[] = []; round(6, (q) => { const at = (x: number, y: number) => { const [p] = spin([[x, y]], 48, 48, q); return p; }, add = (a: number[], b: number[], r: number) => { const u = at(a[0], a[1]), v = at(b[0], b[1]); arms.push(A.cap(u[0], u[1], v[0], v[1], r)); }; add([48, 48], [48, 6], 3); for (const s of [-1, 1]) { add([48, 22], [48 + s * 11, 12], 2.3); add([48, 34], [48 + s * 9, 26], 2.1); } });
    Z.fill(A.uni(...arms), "#a8e0ff", { r: 4 }); Z.fill(A.poly(starPts(6, 12, 8)), "#e8f8ff", { r: 5 }); Z.outline(0.5);
  } },
  icicle: { name: "Icicle", group: "Nature", draw(Z, A) { // point down
    Z.fill(A.poly([[30, 6], [66, 6], [62, 30], [52, 62], [47, 95], [42, 62], [34, 30]], 1), "#7cc4f4", { r: 10 }); Z.flat(A.poly([[36, 9], [47, 9], [47, 80], [44, 60], [38, 30]]), "#e8faff", { t: 0.12 }); Z.flat(A.poly([[56, 9], [63, 9], [59, 29], [51, 58]]), "#4a96dc"); Z.outline(0.6);
  } },
  drop: { name: "Water drop", group: "Nature", draw(Z, A) { Z.fill(A.melt(10, A.circ(48, 62, 27), A.cap(48, 46, 48, 10, 14, 1)), "#48a0f0", { r: 20 }); Z.flat(A.ell(37, 64, 5, 11, 0.3), "#e4f6ff", { t: 0.14, a: 0.85 }); Z.flat(A.ell(56, 78, 11, 4, -0.3), "#a4dcff", { a: 0.6 }); Z.outline(0.6); } },
  bubble: { name: "Bubble", group: "Nature", draw(Z, A) { Z.flat(A.circ(48, 48, 42), "#9adcff", { a: 0.22 }); Z.fill(A.cut(A.circ(48, 48, 43), A.circ(48, 48, 38)), "#bce8ff", { r: 3, e: 0 }); Z.flat(A.cut(A.circ(48, 48, 35), A.circ(54, 54, 36)), "#ffffff", { t: 0.2 }); Z.flat(A.ell(66, 70, 8, 4, -0.8), "#ffd0f0", { t: 0.1 }); Z.flat(A.circ(30, 33, 5), "#ffffff", { t: 0.3 }); } },
  mushroom: { name: "Mushroom", group: "Nature", draw(Z, A) {
    Z.fill(A.melt(6, A.cap(48, 50, 48, 82, 10, 13)), "#f0e2c4", { r: 10 }); const cap = A.cut(A.ell(48, 48, 40, 38), A.rect(0, 54, 96, 50)); Z.fill(cap, "#a850c8", { r: 18 }); Z.fill(A.ell(48, 54, 38, 5), "#d8b8d8", { r: 3 });
    for (const [x, y, r] of [[30, 32, 7], [54, 22, 8], [70, 40, 6], [46, 42, 4]]) Z.fill(A.circ(x, y, r), "#f4e8ff", { r: 5, e: 0.2 }); Z.outline();
  } },
  stone: { name: "Boulder", group: "Nature", draw(Z, A) {
    Z.fill(A.poly([[30, 8], [62, 5], [86, 26], [91, 56], [72, 86], [38, 91], [10, 72], [6, 36]], 2), "#8a7a6a", { r: 22, dith: 0.8, tex: (x: number, y: number) => (A.cells(x, y, 24, 5, 0.9).id - 0.5) * 0.16 });
    for (const [a, b, c, d] of [[36, 22, 50, 46], [50, 46, 40, 68], [50, 46, 74, 52], [66, 20, 74, 34]]) Z.flat(A.cap(a, b, c, d, 1.4), "#4a3e3a", { t: -0.1 }); Z.outline();
  } },
  star: { name: "Star", group: "Nature", draw(Z, A) { Z.fill(A.poly(starPts(5, 43, 20, 48, 51), 2), "#ffd23c", { r: 14 }); Z.flat(A.poly(starPts(5, 20, 9, 45, 47)), "#fff4b8", { t: 0.12, a: 0.8 }); Z.outline(0.6); } },
  moon: { name: "Crescent moon", group: "Nature", draw(Z, A) { Z.fill(A.cut(A.circ(46, 48, 42), A.circ(64, 40, 35)), "#f4e8a8", { r: 12 }); for (const [x, y, r] of [[20, 56, 5], [32, 76, 4], [16, 40, 3]]) Z.fill(A.circ(x, y, r), "#d8c478", { r: 3, e: 0.1, t: -0.05 }); Z.outline(0.55); } },
  sun: { name: "Sun", group: "Nature", draw(Z, A) { round(12, (q, i) => Z.fill(A.poly(spin([[41, 22], [55, 22], [48, i % 2 ? 9 : 2]], 48, 48, q), 0.6), i % 2 ? "#ffb02c" : "#ffd040", { r: 5 })); Z.fill(A.circ(48, 48, 28), "#ffc83c", { r: 20 }); Z.flat(A.circ(43, 42, 15), "#fff2b0", { a: 0.7, t: 0.1 }); Z.outline(0.55); } },
  cloud: { name: "Storm cloud", group: "Nature", draw(Z, A) { Z.fill(A.melt(7, A.circ(26, 56, 18), A.circ(48, 40, 24), A.circ(70, 54, 19), A.box(48, 64, 40, 11, 10)), "#6a7490", { r: 18, ao: 0.2 }); Z.flat(A.ell(42, 32, 13, 7, -0.4), "#c4d0e8", { a: 0.6 }); Z.outline(0.6); } },
  feather: { name: "Feather", group: "Nature", draw(Z, A) {
    const vane = A.cut(A.both(A.circ(20, 40, 46), A.circ(76, 40, 46)), A.uni(A.poly([[74, 46], [54, 54], [74, 56]]), A.poly([[22, 62], [42, 66], [24, 72]])));
    Z.fill(vane, "#f4f2ff", { r: 10, tex: (x: number, y: number) => 0.06 * Math.sin((y + Math.abs(x - 48)) * 0.9) }); Z.fill(A.curve(48, 6, 50, 50, 46, 95, 1, 2), "#d8c8a0", { r: 2, e: 0.3 }); Z.outline(0.5);
  } },
  wing: { name: "Wing", group: "Nature", draw(Z, A) { // the right one, root at the lower left
    for (let i = 6; i >= 0; i--) Z.fill(A.curve(16, 74, 34 + i * 3, 62 - i * 8, 90 - i * 7, 76 - i * 12, 9, 3), i % 2 ? "#e4e8fa" : "#ffffff", { r: 7 });
    for (let i = 3; i >= 0; i--) Z.fill(A.curve(12, 78, 28, 62 - i * 9, 52 - i * 4, 62 - i * 11, 8, 4), "#ffffff", { r: 6 }); Z.outline(0.55);
  } },
  // ---------- spirits ----------
  skull: { name: "Skull", group: "Spirits", draw(Z, A) {
    Z.fill(A.melt(8, A.ell(48, 40, 35, 32), A.box(48, 68, 19, 14, 5)), "#ece4d4", { r: 22 });
    for (const s of [-1, 1]) { Z.fill(A.ell(48 + s * 15, 46, 10.6, 11.6, s * 0.3), "#2a1430", { r: 8, t: -0.2, e: 0.7 }); Z.flat(A.circ(48 + s * 14, 47, 3.4), "#c868ff", { t: 0.16 }); }
    Z.flat(A.poly([[48, 54], [53, 63], [43, 63]]), "#2a1430", { t: -0.2 }); for (let i = 0; i < 5; i++) Z.flat(A.cap(34 + i * 7, 72, 34 + i * 7, 81, 1), "#6a5868", { t: -0.1 }); Z.flat(A.cap(60, 14, 54, 28, 1), "#8a7a80"); Z.outline();
  } },
  ghost: { name: "Spirit", group: "Spirits", draw(Z, A) {
    Z.fill(A.melt(9, A.circ(48, 34, 25), A.curve(48, 46, 50, 78, 76, 90, 22, 1.4)), "#c4ecff", { r: 20 }); for (const x of [39, 57]) Z.flat(A.ell(x, 34, 4.6, 7), "#28305a", { t: -0.2 }); Z.flat(A.ell(48, 49, 5, 6), "#28305a", { t: -0.2 });
    Z.fill(A.curve(28, 48, 18, 56, 14, 48, 5, 2.4), "#c4ecff", { r: 5 }); Z.fill(A.curve(68, 48, 78, 56, 84, 48, 5, 2.4), "#c4ecff", { r: 5 }); Z.outline(0.4);
  } },
  eye: { name: "Evil eye", group: "Spirits", draw(Z, A) {
    const lid = A.both(A.circ(48, 84, 56), A.circ(48, 12, 56)); Z.fill(lid, "#f8f0f4", { r: 12 }); Z.fill(A.both(lid, A.circ(48, 48, 19)), "#d83c50", { r: 12, tex: (x: number, y: number) => 0.1 * Math.sin(Math.atan2(y - 48, x - 48) * 18) }); Z.flat(A.ell(48, 48, 4.6, 15), INK, { t: -0.3 }); Z.flat(A.circ(41, 40, 4), "#ffffff", { t: 0.3 });
    Z.fill(A.cut(A.both(A.circ(48, 88, 63), A.circ(48, 8, 63)), lid), "#6a2c78", { r: 4 }); for (let i = 0; i < 5; i++) { const x = 18 + i * 15; Z.fill(A.curve(x, 28 - (2 - Math.abs(i - 2)) * 4, x + (x - 48) * 0.1, 16, x + (x - 48) * 0.25, 9 - (2 - Math.abs(i - 2)) * 3 + 3, 2.2, 0.7), "#6a2c78", { r: 2 }); } Z.outline();
  } },
  hand: { name: "Grasping hand", group: "Spirits", draw(Z, A) { // reaching up
    const c = "#5a3a92"; Z.fill(A.cap(48, 95, 48, 66, 12, 13), c, { r: 10, t: -0.05 }); Z.fill(A.melt(8, A.box(48, 58, 20, 15, 9), A.cap(48, 66, 48, 80, 13)), c, { r: 13 });
    [[31, 50, 20, 34, 24, 14], [42, 46, 36, 24, 42, 4], [54, 46, 58, 24, 56, 4], [65, 50, 76, 34, 74, 13]].forEach(([a, b, d, e, f, k]) => Z.fill(A.curve(a, b, d, e, f, k, 6.4, 2), c, { r: 6 })); Z.fill(A.curve(30, 62, 14, 60, 9, 44, 6.4, 2), c, { r: 6 });
    [[24, 14], [42, 4], [56, 4], [74, 13], [9, 44]].forEach(([x, y]) => Z.fill(A.cap(x, y + 7, x, y, 2.8, 0.8), "#e8c8ff", { r: 3 })); Z.outline();
  } },
  heart: { name: "Heart", group: "Spirits", draw(Z, A) { Z.fill(A.melt(5, A.cap(30, 34, 48, 76, 20, 5), A.cap(66, 34, 48, 76, 20, 5)), "#f04878", { r: 8 }); Z.flat(A.ell(27, 29, 8, 5, -0.6), "#ffe0ec", { t: 0.16, a: 0.9 }); Z.outline(0.6); } },
  heartbreak: { name: "Broken heart", group: "Spirits", draw(Z, A) {
    const whole = A.melt(5, A.cap(30, 34, 48, 76, 20, 5), A.cap(66, 34, 48, 76, 20, 5)), crack = A.uni(A.cap(47, 14, 41, 34, 3), A.cap(41, 34, 55, 48, 3), A.cap(55, 48, 45, 62, 3), A.cap(45, 62, 48, 90, 3)); Z.fill(A.cut(whole, crack), "#a0305c", { r: 8 }); Z.flat(A.ell(27, 29, 7, 4, -0.6), "#f0a8c4", { a: 0.8 }); Z.outline();
  } },
  // ---------- signs ----------
  note: { name: "Music note", group: "Signs", draw(Z, A) { Z.fill(A.cap(51, 72, 51, 14, 2.8), "#58c8f0", { r: 3 }); Z.fill(A.curve(51, 14, 70, 22, 72, 44, 5, 1), "#58c8f0", { r: 4 }); noteHead(Z, A, 41, 74, "#58c8f0"); Z.outline(); } },
  notes: { name: "Two notes", group: "Signs", draw(Z, A) { for (const x of [34, 76]) { Z.fill(A.cap(x, 72 - (x - 34) * 0.14, x, 22 - (x - 34) * 0.14, 2.8), "#f078c0", { r: 3 }); noteHead(Z, A, x - 10, 74 - (x - 34) * 0.14, "#f078c0"); } Z.fill(A.poly([[32, 16], [79, 9], [79, 21], [32, 28]], 1), "#f078c0", { r: 4 }); Z.outline(); } },
  up: { name: "Up arrow", group: "Signs", draw(Z, A) { Z.fill(A.poly([[48, 6], [82, 44], [62, 44], [62, 88], [34, 88], [34, 44], [14, 44]], 2), "#f0a030", { r: 10 }); Z.flat(A.poly([[48, 15], [66, 37], [54, 37], [54, 80], [42, 80], [42, 37], [30, 37]]), "#fff0b8", { a: 0.6, t: 0.08 }); Z.outline(); } },
  down: { name: "Down arrow", group: "Signs", draw(Z, A) { Z.fill(A.poly([[48, 90], [82, 52], [62, 52], [62, 8], [34, 8], [34, 52], [14, 52]], 2), "#6a78d8", { r: 10 }); Z.flat(A.poly([[48, 81], [66, 59], [54, 59], [54, 16], [42, 16], [42, 59], [30, 59]]), "#c4d0ff", { a: 0.5 }); Z.outline(); } },
  alert: { name: "Exclamation mark", group: "Signs", draw(Z, A) { Z.fill(A.cap(48, 16, 48, 56, 11, 6), "#f04838", { r: 9 }); Z.fill(A.circ(48, 80, 9), "#f04838", { r: 8 }); Z.flat(A.cap(45, 16, 46, 40, 3, 1.6), "#ffd8c8", { t: 0.1 }); Z.outline(); } },
  question: { name: "Question mark", group: "Signs", draw(Z, A) { Z.fill(A.uni(A.curve(26, 30, 28, 8, 50, 10, 8, 8), A.curve(50, 10, 76, 14, 66, 36, 8, 8), A.curve(66, 36, 50, 44, 48, 60, 8, 6)), "#4a98f0", { r: 8 }); Z.fill(A.circ(48, 81, 8.6), "#4a98f0", { r: 8 }); Z.outline(); } },
  sleep: { name: "Sleepy Z", group: "Signs", draw(Z, A) { Z.fill(A.uni(A.cap(22, 20, 74, 20, 7), A.cap(74, 20, 22, 76, 7), A.cap(22, 76, 74, 76, 7)), "#8ab4f8", { r: 7 }); Z.outline(); } },
  anger: { name: "Anger mark", group: "Signs", draw(Z, A) { round(4, (q) => { const [a, b, c] = spin([[54, 8], [56, 40], [88, 42]], 48, 48, q + 0.02); Z.fill(A.curve(a[0], a[1], b[0], b[1], c[0], c[1], 6.4, 6.4, 7), "#e83840", { r: 6 }); }); Z.outline(); } },
  clock: { name: "Clock face", group: "Signs", draw(Z, A) { Z.fill(A.circ(48, 48, 45), GOLD, { r: 7 }); Z.fill(A.circ(48, 48, 37), "#fbf4e0", { r: 10, k: 0.5 }); round(12, (q, i) => { const c = Math.cos(q), s = Math.sin(q); Z.flat(A.cap(48 + c * 33, 48 + s * 33, 48 + c * (i % 3 ? 30 : 25), 48 + s * (i % 3 ? 30 : 25), i % 3 ? 1.2 : 2.2), "#4a3a58"); }); Z.fill(A.circ(48, 48, 4), GOLD, { r: 3 }); Z.outline(); } },
  gear: { name: "Gear", group: "Signs", draw(Z, A) { const teeth: any[] = []; round(8, (q) => teeth.push(A.poly(spin([[40, 4], [56, 4], [59, 20], [37, 20]], 48, 48, q), 1))); Z.fill(A.cut(A.uni(A.circ(48, 48, 33), ...teeth), A.circ(48, 48, 13)), "#c89a48", { r: 7 }); Z.flat(A.cut(A.circ(48, 48, 26), A.circ(48, 48, 23)), "#6a5638"); Z.outline(); } },
  book: { name: "Spell book", group: "Signs", draw(Z, A) { for (const s of [-1, 1]) { const X = (x: number) => 48 + s * x; Z.fill(A.poly([[48, 24], [X(42), 14], [X(42), 74], [48, 86]], 2), "#7a3a9a", { r: 5 }); Z.fill(A.poly([[48, 24], [X(10), 16], [X(37), 14], [X(37), 67], [X(10), 70], [48, 80]], 1), "#fbf0d4", { r: 8 }); for (let i = 0; i < 5; i++) Z.flat(A.cap(X(9), 28 + i * 9, X(31), 25 + i * 9, 1.1), "#a08a78"); } Z.flat(A.cap(48, 24, 48, 80, 1.2), "#7a5a48", { t: -0.1 }); Z.outline(); } },
  coin: { name: "Gold coin", group: "Signs", draw(Z, A) { Z.fill(A.circ(48, 48, 40), "#f0b828", { r: 7 }); Z.fill(A.circ(48, 48, 31), "#ffd450", { r: 6, t: -0.04 }); Z.fill(A.poly(starPts(5, 20, 9, 48, 49), 1), "#fff0a0", { r: 5 }); Z.flat(A.ell(30, 28, 7, 3, -0.8), "#ffffff", { t: 0.2 }); Z.outline(); } },
  gem: { name: "Gem", group: "Signs", draw(Z, A) { Z.fill(A.poly([[26, 14], [70, 14], [90, 38], [48, 88], [6, 38]], 1), "#38c890", { r: 6 }); Z.flat(A.poly([[28, 16], [48, 16], [36, 38], [10, 38]]), "#a8f8d8"); Z.flat(A.poly([[48, 16], [68, 16], [60, 38], [36, 38]]), "#6ae8b8"); Z.flat(A.poly([[36, 40], [60, 40], [48, 84]]), "#58dca8"); Z.flat(A.poly([[11, 40], [34, 40], [45, 78]]), "#7cf0c8"); Z.flat(A.poly([[62, 40], [86, 40], [52, 80]]), "#1e9a70"); Z.outline(); } },
  potion: { name: "Potion", group: "Signs", draw(Z, A) { Z.fill(A.melt(6, A.circ(48, 62, 29), A.rect(39, 16, 18, 30, 3)), "#c8e8f4", { r: 10 }); Z.fill(A.cut(A.circ(48, 62, 25), A.rect(0, 20, 96, 32)), "#e84878", { r: 16 }); Z.fill(A.rect(37, 6, 22, 12, 3), WOOD, { r: 5 }); Z.fill(A.rect(35, 17, 26, 5, 2), "#e4f4fc", { r: 3 }); Z.flat(A.ell(34, 58, 4, 12, 0.3), "#ffffff", { t: 0.2, a: 0.85 }); for (const [x, y, r] of [[54, 66, 4], [46, 76, 3], [60, 56, 2.4]]) Z.flat(A.circ(x, y, r), "#ffb0c8", { t: 0.1 }); Z.outline(); } },
  card: { name: "Magic card", group: "Signs", draw(Z, A) { Z.fill(A.box(48, 48, 29, 42, 5), GOLD, { r: 5 }); Z.fill(A.box(48, 48, 24, 37, 3), "#4a3a98", { r: 5 }); Z.fill(A.poly(starPts(8, 21, 11)), "#ffd86a", { r: 6 }); Z.fill(A.circ(48, 48, 8), "#fff4d0", { r: 6 }); for (const [x, y] of [[31, 19], [65, 19], [31, 77], [65, 77]]) Z.fill(A.poly(starPts(4, 6, 2, x, y)), "#c8b8ff", { r: 3 }); Z.outline(); } },
  crown: { name: "Crown", group: "Signs", draw(Z, A) { Z.fill(A.poly([[12, 74], [6, 28], [28, 48], [48, 14], [68, 48], [90, 28], [84, 74]], 2), GOLD, { r: 9 }); Z.fill(A.rect(12, 70, 72, 14, 3), "#f4cc58", { r: 6 }); for (const [x, y] of [[6, 26], [48, 12], [90, 26]]) Z.fill(A.circ(x + (48 - x) * 0.02, y, 5), "#fff0b0", { r: 4 }); [[30, "#4a98f0"], [48, "#e84858"], [66, "#4a98f0"]].forEach(([x, c]) => Z.fill(A.ell(x, 77, 4.6, 4.6), c as string, { r: 4 })); Z.outline(); } },
  cross: { name: "Holy cross", group: "Signs", draw(Z, A) { const c = (k: number) => A.uni(A.poly([[42 + k, 40], [38 + k, 6 + k], [58 - k, 6 + k], [54 - k, 40], [54 - k, 90 - k], [42 + k, 90 - k]], 1), A.poly([[42, 32 + k], [16 + k, 28 + k], [16 + k, 48 - k], [42, 44 - k], [54, 44 - k], [80 - k, 48 - k], [80 - k, 28 + k], [54, 32 + k]], 1)); Z.fill(c(0), GOLD, { r: 5 }); Z.fill(c(3.4), "#fff6d8", { r: 4 }); Z.fill(A.circ(48, 38, 6.4), "#58b8ff", { r: 5 }); Z.outline(0.6); } },
  // Made-up signs: real runes carry meanings that don't belong in a game for everyone.
  rune1: { name: "Sign of the eye", group: "Signs", draw(Z, A) { sign(Z, A, "#a894ff", [48, 12, 80, 48], [80, 48, 48, 84], [48, 84, 16, 48], [16, 48, 48, 12], [48, 46, 48, 50]); } },
  rune2: { name: "Sign of the tide", group: "Signs", draw(Z, A) { sign(Z, A, "#a894ff", [16, 34, 32, 20], [32, 20, 48, 34], [48, 34, 64, 20], [64, 20, 80, 34], [16, 60, 32, 46], [32, 46, 48, 60], [48, 60, 64, 46], [64, 46, 80, 60], [48, 78, 48, 82]); } },
  rune3: { name: "Sign of the peak", group: "Signs", draw(Z, A) { sign(Z, A, "#a894ff", [16, 78, 48, 14], [48, 14, 80, 78], [32, 78, 64, 78], [48, 48, 48, 56]); } },
  rune4: { name: "Sign of the gate", group: "Signs", draw(Z, A) { sign(Z, A, "#a894ff", [20, 84, 20, 40], [20, 40, 48, 14], [48, 14, 76, 40], [76, 40, 76, 84], [38, 84, 38, 58], [58, 84, 58, 58], [48, 38, 48, 40]); } },
};

const painted = new Map<string, HTMLCanvasElement | null>();
const world = globalThis as any;

/** The picture itself, or null where nothing can be painted (servers, tests).
 *  "icon:12" is icon 12 of the project, so a game's own icons can fly too. */
export function artCanvas(key: string): HTMLCanvasElement | null {
  if (key.startsWith("icon:")) {
    try { return (world.Assets && world.Assets.iconCanvas(Number(key.slice(5)) || 0)) || null; } catch { return null; }
  }
  if (painted.has(key)) return painted.get(key)!;
  const art = ART[key], A = world.AtlasArt;
  let c: HTMLCanvasElement | null = null;
  if (art && A && typeof document !== "undefined") {
    c = A.canvasOf(paintArt(art, A));
  }
  painted.set(key, c);
  return c;
}
/** Paint a picture on a fresh pen of `size` pixels. */
export function paintArt(art: Art, A: any, size = ART_SIZE): any {
  const k = size / STAGE, P = A.pen(size, size);
  const up = (s: any) => ({ f: (x: number, y: number) => s.f(x / k, y / k) * k, bb: s.bb.map((v: number) => v * k) });
  const Z: Stage = {
    fill(s, color, o) {
      o = { ...o }; o.r = (o.r || 8) * k;
      const { tex } = o;
      if (tex) o.tex = (x: number, y: number) => tex(x / k, y / k);
      P.fill(up(s), color, o); return Z;
    },
    flat(s, color, o) { return Z.fill(s, color, { flat: true, e: 0, ...o }); },
    outline(strength) { P.outline(strength == null ? 0.78 : strength); return Z; },
  };
  art.draw(Z, A);
  return P;
}

const coloured = new Map<string, HTMLCanvasElement>();
/** The picture in one colour: `solid` a flat silhouette (for shapes made of light),
 *  otherwise its own light and dark in that colour. */
function inColour(key: string, color: string, solid: boolean): HTMLCanvasElement | null {
  const id = key + color + solid;
  let c = coloured.get(id);
  if (c) return c;
  const src = artCanvas(key);
  if (!src) return null;
  c = document.createElement("canvas");
  c.width = src.width; c.height = src.height;
  const q = c.getContext("2d")!;
  q.drawImage(src, 0, 0);
  q.globalCompositeOperation = solid ? "source-atop" : "color";
  q.fillStyle = color;
  q.fillRect(0, 0, c.width, c.height);
  if (!solid) { q.globalCompositeOperation = "destination-in"; q.drawImage(src, 0, 0); }
  if (coloured.size > 120) coloured.clear();
  coloured.set(id, c);
  return c;
}

export interface PictureLook { turn?: number; a?: number; flip?: boolean; tint?: string; solid?: string; wide?: number; tall?: number }
/** Draw a picture `size` pixels big around (x, y). */
export function picture(g: G, key: string, x: number, y: number, size: number, o: PictureLook = {}): void {
  const a = o.a == null ? 1 : o.a;
  if (a <= 0.004 || size <= 0.5) return;
  const c = o.solid ? inColour(key, o.solid, true) : o.tint ? inColour(key, o.tint, false) : artCanvas(key);
  if (!c) return;
  g.save();
  g.globalAlpha = Math.min(1, a);
  g.translate(x, y);
  if (o.turn) g.rotate(o.turn);
  g.scale((o.flip ? -1 : 1) * (o.wide == null ? 1 : o.wide), o.tall == null ? 1 : o.tall);
  g.drawImage(c, -size / 2, -size / 2, size, size);
  g.restore();
}

/** Is there such a picture ("star", "icon:12")? */
export const hasPicture = (key: string): boolean => key.startsWith("icon:") || Object.prototype.hasOwnProperty.call(ART, key);
/** Every picture for a pick list, under its heading. */
export const artOptions = (): { v: string; l: string; group: string }[] =>
  Object.keys(ART).map((v) => ({ v, l: ART[v].name, group: ART[v].group }));
