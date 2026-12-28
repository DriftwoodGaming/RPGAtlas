/* RPGAtlas — js/art-battlers.js
   Battle art: monsters (painted at whatever size the screen asks for, in the
   colour the Database gives them) and layered battle / title backdrops.
   GPL-3.0-or-later (see LICENSE). */
"use strict";

(() => {
  const A = AtlasArt;
  const { clamp, lerp, ramp, tone, hash, noise, cells, mix, rgbOf, ell, circ, rect, cap, poly, uni, melt, cut, curve } = A;
  const hexOf = (c) => "#" + rgbOf(c).map((v) => Math.round(clamp(v, 0, 255)).toString(16).padStart(2, "0")).join("");
  const blend = (a, b, t) => hexOf(mix(a, b, t));
  const INK = "#1c1226";

  // Everything below is drawn on a 132-unit stage; this maps it to real pixels.
  // `fit` below 1 shrinks the picture around its feet, for one with wide wings.
  function stage(size, fit) {
    const n = size / 132, k = n * (fit || 1), P = A.pen(size, size), ox = 66 * (n - k), oy = 122 * (n - k);
    const U = (x) => (x - ox) / k, V = (y) => (y - oy) / k;
    const up = (s) => ({ f: (x, y) => s.f(U(x), V(y)) * k, bb: s.bb.map((v, i) => v * k + (i % 2 ? oy : ox)) });
    const Z = {
      P, k,
      fill(s, c, o) {
        o = Object.assign({}, o); o.r = (o.r || 12) * k;
        const { tex, clip } = o;
        if (tex) o.tex = (x, y) => tex(U(x), V(y));
        if (clip) o.clip = (x, y) => clip(U(x), V(y));
        P.fill(up(s), c, o); return Z;
      },
      flat(s, c, o) { return Z.fill(s, c, Object.assign({ flat: true, e: 0 }, o)); },
      shadow(x, y, rx, ry, a) { P.shadow(x * k + ox, y * k + oy, rx * k, ry * k, a); return Z; },
      glow(x, y, r, c, a) { P.glow(x * k + ox, y * k + oy, r * k, c, a); return Z; },
      outline(a) { P.outline(a == null ? 0.82 : a); return Z; },
    };
    // Mirrored pairs: fn(side, x => mirrored x)
    Z.pair = (fn) => { for (const s of [-1, 1]) fn(s, (x) => 66 + s * x); return Z; };
    return Z;
  }
  const skinTex = (size, amt, seed) => (x, y) => { const c = cells(x * 1.0, y, size, seed || 3, 0.9); return (c.id - 0.5) * amt - (c.f2 - c.f1 < 0.9 ? amt * 0.8 : 0) - (c.dx + c.dy) / (size * 9); };
  const fur = (amt, seed) => (x, y) => (hash(Math.floor(x + Math.sin(y * 0.35) * 2), y >> 2, seed || 5) - 0.5) * amt;
  const bands = (h, amt) => (x, y) => ((((y % h) + h) % h) < 1.4 ? -amt : ((y % h) + h) % h < 3 ? amt * 0.6 : 0);

  function eye(Z, x, y, r, iris, o) {
    o = o || {};
    Z.flat(ell(x, y, r * 1.12, r), "#fff8ec", { t: 0.2, e: 0.6 });
    Z.flat(circ(x + (o.lx || 0), y + (o.ly || 0), r * 0.66), iris, { tex: (q, v) => (v - y) * 0.03 });
    Z.flat(o.slit ? ell(x + (o.lx || 0), y + (o.ly || 0), r * 0.18, r * 0.58) : circ(x + (o.lx || 0), y + (o.ly || 0), r * 0.34), INK, { t: -0.3 });
    Z.flat(circ(x - r * 0.3, y - r * 0.36, r * 0.22), "#ffffff", { t: 0.3 });
    if (o.angry) { // a lid that slopes down toward the nose
      const l = y - r * (o.angry > 0 ? 0.95 : 0.12), q = y - r * (o.angry > 0 ? 0.12 : 0.95), w = r * 1.3;
      Z.fill(poly([[x - w, l], [x + w, q], [x + w, y - r * 1.5], [x - w, y - r * 1.5]], 0.4), o.lid || INK, { r: 3, e: 0 });
      Z.flat(cap(x - w, l, x + w, q, Math.max(0.8, r * 0.16)), INK, { t: -0.2 });
    }
  }
  function glowEye(Z, x, y, r, c) { Z.flat(ell(x, y, r * 1.2, r), c, { t: 0.18, e: 0.6 }); Z.flat(circ(x, y, r * 0.45), "#ffffff", { t: 0.3 }); Z.glow(x, y, r * 3, c, 0.4); }
  function teeth(Z, x0, x1, y, h, n, up) { const w = (x1 - x0) / n; for (let i = 0; i < n; i++) Z.fill(poly([[x0 + i * w, y], [x0 + (i + 1) * w, y], [x0 + (i + 0.5) * w, y + (up ? -h : h)]]), "#f8f2e0", { r: 2.4, e: 0.2 }); }
  function claw(Z, x, y, dx, dy, r) { Z.fill(cap(x, y, x + dx, y + dy, r, 0.5), "#efe6cc", { r: r * 1.2 }); }

  const MON = {
    slime(Z, c) {
      Z.shadow(66, 121, 56, 9, 0.42);
      Z.fill(melt(16, ell(66, 95, 53, 26), ell(66, 68, 33, 30), ell(35, 106, 22, 13), ell(99, 108, 20, 12)), c, { r: 32, k: 0.92, ao: 0.08, tex: (x, y) => 0.05 * Math.sin((x + y) * 0.09) });
      Z.flat(melt(10, ell(66, 100, 38, 14), ell(66, 84, 22, 14)), c, { t: 0.14, a: 0.4 });
      for (const [x, y, r] of [[34, 100, 5], [94, 92, 6.4], [84, 108, 3.6], [47, 111, 3], [102, 106, 2.6]]) { Z.fill(circ(x, y, r), c, { r, t: 0.14, e: 0.2 }); Z.flat(circ(x - r * 0.3, y - r * 0.4, r * 0.28), "#ffffff", { t: 0.3 }); }
      Z.flat(ell(49, 57, 7, 11, 0.55), "#ffffff", { t: 0.3, a: 0.85 }); Z.flat(circ(42, 73, 3), "#ffffff", { t: 0.3, a: 0.8 });
      for (const x of [53, 80]) { Z.flat(ell(x, 82, 6, 8.6), INK, { t: -0.3 }); Z.flat(ell(x - 1.6, 78, 2.2, 3), "#ffffff", { t: 0.3 }); }
      Z.fill(curve(55, 95, 66, 104, 78, 95, 1.6, 1.6), blend(c, "#101020", 0.72), { flat: true, e: 0 }); Z.outline();
    },
    bat(Z, c) {
      Z.shadow(66, 122, 26, 5, 0.3);
      const w = blend(c, "#2a1238", 0.3);
      Z.pair((s, X) => {
        Z.fill(poly([[X(10), 58], [X(28), 30], [X(62), 20], [X(58), 46], [X(64), 74], [X(50), 66], [X(44), 86], [X(32), 74], [X(22), 90], [X(12), 78]], 1.5), w, { r: 9, tex: (x, y) => 0.05 * Math.sin(Math.atan2(y - 30, Math.abs(x - 66) - 26) * 14) });
        for (const [x, y] of [[62, 74], [44, 86], [22, 90]]) Z.fill(cap(X(28), 31, X(x), y - 2, 1.6, 0.8), c, { r: 2, e: 0.3 });
        Z.fill(curve(X(10), 56, X(20), 40, X(28), 30, 4, 2.6), c, { r: 4 }); Z.fill(cap(X(28), 30, X(62), 20, 2.4, 1), c, { r: 3 }); claw(Z, X(28), 29, s * -1, -9, 2.2);
      });
      Z.pair((s, X) => { Z.fill(poly([[X(3), 42], [X(17), 12], [X(23), 44]], 2), c, { r: 6 }); Z.fill(poly([[X(9), 40], [X(16), 20], [X(19), 42]], 1), "#d88aa0", { r: 5, e: 0.2 }); });
      Z.fill(melt(8, ell(66, 74, 20, 24), circ(66, 52, 20)), c, { r: 18, ao: 0.14, tex: fur(0.16) }); Z.fill(ell(66, 82, 12, 15), blend(c, "#f0d8e8", 0.42), { r: 9, e: 0.2, tex: fur(0.12) });
      Z.pair((s, X) => { eye(Z, X(8.4), 49, 6, "#f0b82c", { angry: s < 0 ? 1 : -1, lid: c, slit: true }); claw(Z, X(8), 97, s * 2, 8, 2.6); claw(Z, X(4), 98, 0, 8, 2.4); });
      Z.flat(ell(66, 62, 9, 5), "#5a1428", { t: -0.2, e: 0.5 }); teeth(Z, 59, 73, 58, 6.4, 4); Z.fill(ell(66, 55, 3.4, 2.2), blend(c, "#301020", 0.5), { r: 2 }); Z.outline();
    },
    orc(Z, c) { brute(Z, c, { armor: "#7a5a3c", metal: "#9aa0ac", tusks: true, hair: "#2a2228", weapon: "axe" }); },
    goblin(Z, c) { brute(Z, c, { small: true, armor: "#9a6a3c", metal: "#b0a08c", ears: true, weapon: "dagger", grin: true }); },
    ghost(Z, c) {
      Z.shadow(66, 123, 26, 4, 0.22); Z.glow(66, 62, 62, c, 0.28);
      Z.fill(curve(24, 66, 12, 70, 14, 50, 9, 5), c, { r: 8 }); Z.fill(curve(108, 66, 121, 72, 118, 52, 9, 5), c, { r: 8 });
      const pts = [[30, 52], [102, 52], [108, 96], [100, 88], [94, 114], [84, 98], [76, 122], [66, 102], [56, 122], [48, 98], [38, 114], [32, 88], [24, 96]];
      Z.fill(melt(8, circ(66, 46, 35), poly(pts, 2)), c, { r: 26, k: 0.95, tex: (x, y) => 0.06 * Math.sin(x * 0.24 + Math.sin(y * 0.08) * 2) - (y > 86 ? (y - 86) * 0.006 : 0) });
      for (const x of [53, 80]) { Z.flat(ell(x, 48, 7.6, 11), "#1a1838", { t: -0.25, e: 0.3 }); Z.flat(circ(x + 1, 50, 2.6), "#9adcff", { t: 0.2 }); Z.glow(x + 1, 50, 9, "#9adcff", 0.4); }
      Z.flat(ell(66, 72, 9, 12), "#1a1838", { t: -0.25, e: 0.3 }); Z.flat(ell(50, 26, 9, 5, -0.6), "#ffffff", { t: 0.3, a: 0.7 }); Z.outline(0.6);
    },
    golem(Z, c) {
      Z.shadow(66, 122, 56, 8, 0.46);
      const t = skinTex(16, 0.22, 8), o = (k) => Object.assign({ r: 11, tex: t }, k), g = "#58e0e8";
      Z.pair((s, X) => { Z.fill(poly([[X(8), 88], [X(34), 88], [X(38), 121], [X(6), 121]], 2), c, o({ t: s > 0 ? -0.08 : 0 })); });
      Z.fill(poly([[34, 44], [98, 44], [108, 60], [94, 98], [38, 98], [24, 60]], 3), c, o({ r: 16 }));
      Z.pair((s, X) => { Z.fill(circ(X(45), 50, 17), c, o({ t: s > 0 ? -0.05 : 0.03 })); Z.fill(poly([[X(40), 62], [X(58), 60], [X(62), 84], [X(44), 86]], 2), c, o()); Z.fill(poly([[X(40), 84], [X(63), 80], [X(65), 104], [X(52), 112], [X(38), 104]], 3), c, o({ t: s > 0 ? -0.05 : 0.02 })); });
      Z.fill(poly([[48, 16], [84, 16], [90, 32], [82, 48], [50, 48], [42, 32]], 2.5), c, o()); Z.fill(poly([[44, 26], [88, 26], [86, 33], [46, 33]], 1), blend(c, "#000000", 0.35), { r: 4 });
      for (const x of [55, 77]) glowEye(Z, x, 34, 4, g);
      Z.flat(poly([[66, 54], [78, 68], [66, 84], [54, 68]]), g, { t: 0.05, e: 0.6 }); Z.flat(poly([[66, 59], [73, 68], [66, 78], [59, 68]]), "#e0ffff", { t: 0.1 }); Z.glow(66, 68, 26, g, 0.34);
      for (const l of [[[78, 72], [90, 80], [88, 92]], [[54, 72], [42, 78]], [[24, 90], [30, 98]]]) for (let i = 1; i < l.length; i++) Z.flat(cap(...l[i - 1], ...l[i], 1), g, { t: 0.02 });
      Z.fill(uni(ell(36, 36, 13, 5), ell(28, 42, 7, 4)), "#6a9a42", { r: 4, tex: fur(0.2) }); Z.fill(ell(98, 37, 9, 4), "#6a9a42", { r: 4, tex: fur(0.2) }); Z.outline();
    },
    wasp(Z, c) {
      Z.shadow(66, 122, 24, 5, 0.3);
      Z.pair((s, X) => { for (const [a, b, r, q] of [[38, 28, 30, 12], [40, 50, 22, 9]]) Z.fill(ell(X(a), b, r, q, s * -0.42), "#cfe8f4", { r: 7, a: 0.78, tex: (x, y) => (Math.abs(Math.sin(x * 0.22 + y * 0.12)) < 0.14 ? -0.16 : 0.04) }); });
      const stripe = (x, y) => (Math.sin((y + (x - 66) * (x - 66) * 0.012) * 0.5) > 0.15 ? -0.52 : 0);
      Z.fill(curve(66, 72, 60, 96, 74, 112, 17, 5), c, { r: 14, tex: stripe }); Z.fill(cap(74, 112, 80, 122, 2.6, 0.5), "#3a2a30", { r: 3 });
      Z.pair((s, X) => { for (const [x, y, a, b] of [[12, 62, 34, 78], [10, 70, 26, 94]]) { Z.fill(cap(X(x), y, X(a), y + 2, 2), "#3a2a30", { r: 2 }); Z.fill(cap(X(a), y + 2, X(a - 5), b, 1.8, 0.7), "#3a2a30", { r: 2 }); } });
      Z.fill(ell(66, 62, 16, 14), blend(c, "#4a2c18", 0.45), { r: 12, tex: fur(0.3) }); Z.fill(ell(66, 40, 18, 15), c, { r: 13 });
      Z.pair((s, X) => { Z.fill(ell(X(11), 38, 7.6, 10, s * 0.3), "#b02c34", { r: 7, tex: skinTex(4, 0.2) }); Z.flat(ell(X(12) - 2, 33, 2, 3), "#ffffff", { t: 0.3, a: 0.8 }); Z.fill(curve(X(5), 27, X(9), 14, X(22), 13, 1.6, 1), "#3a2a30", { r: 2 }); Z.fill(circ(X(22), 13, 2.2), "#3a2a30", { r: 2 }); Z.fill(curve(X(5), 52, X(9), 60, X(2), 63, 2.4, 0.8), "#3a2a30", { r: 2 }); }); Z.outline();
    },
    wolf(Z, c) {
      Z.shadow(66, 121, 54, 7, 0.42);
      const f = fur(0.2), d = blend(c, "#101024", 0.3), pale = blend(c, "#f4f0ec", 0.6);
      Z.fill(curve(102, 78, 128, 74, 122, 40, 11, 3), c, { r: 9, tex: f });
      for (const [x, y, a, b] of [[94, 88, 106, 118], [50, 88, 44, 118]]) { Z.fill(cap(x, y, a, b, 9, 5), d, { r: 8, tex: f }); Z.fill(ell(a - 3, b + 1, 8, 4), d, { r: 4 }); }
      Z.fill(melt(12, ell(88, 74, 28, 22), ell(56, 72, 26, 26)), c, { r: 20, ao: 0.16, tex: f });
      for (const [x, y, a, b] of [[84, 92, 86, 119], [62, 90, 58, 119]]) { Z.fill(cap(x, y, a, b, 10, 6), c, { r: 9, tex: f }); Z.fill(ell(a - 3, b + 1, 9, 4.4), c, { r: 4 }); for (const i of [-8, -4, 0]) claw(Z, a + i, b + 3, -2, 2, 1.4); }
      const spikes = []; for (let i = 0; i < 9; i++) { const a = -2.5 + i * 0.42, x = 54 + Math.cos(a) * 24, y = 62 + Math.sin(a) * 24; spikes.push(poly([[x + Math.sin(a) * 8, y - Math.cos(a) * 8], [x + Math.cos(a) * 14, y + Math.sin(a) * 14], [x - Math.sin(a) * 8, y + Math.cos(a) * 8]], 1)); }
      Z.fill(uni(circ(54, 62, 25), ...spikes), d, { r: 10, tex: f });
      for (const [x, k] of [[36, -3], [62, 4]]) { Z.fill(poly([[x - 8, 44], [x + k, 16], [x + 9, 42]], 1.5), c, { r: 7 }); Z.fill(poly([[x - 3, 42], [x + k, 25], [x + 5, 41]]), "#c88a90", { r: 4, e: 0.2 }); }
      Z.fill(melt(9, ell(48, 54, 23, 20), ell(32, 66, 17, 11)), c, { r: 14, tex: f }); Z.fill(melt(5, ell(30, 70, 15, 8), ell(44, 72, 10, 8)), pale, { r: 8, e: 0.1, tex: f });
      Z.flat(poly([[17, 71], [46, 70], [44, 80], [24, 81]], 1), "#5a1424", { t: -0.15, e: 0.5 }); teeth(Z, 18, 44, 70, 6, 6); teeth(Z, 24, 42, 81, 4.6, 4, true); Z.fill(ell(16, 60, 5, 4), "#2a2230", { r: 3 });
      eye(Z, 38, 50, 4.4, "#ffd23c", { slit: true, angry: -1, lid: d }); eye(Z, 57, 49, 4.4, "#ffd23c", { slit: true, angry: -1, lid: d }); Z.outline();
    },
    shroom(Z, c) {
      Z.shadow(66, 121, 40, 7, 0.42); const stem = "#eadcc0";
      Z.pair((s, X) => { Z.fill(ell(X(17), 117, 13, 7), stem, { r: 6, t: -0.05 }); Z.fill(cap(X(24), 82, X(40), 92, 6, 7), stem, { r: 7 }); });
      Z.fill(melt(6, ell(66, 98, 27, 20), rect(44, 62, 44, 34, 8)), stem, { r: 18, ao: 0.16, tex: (x) => 0.05 * Math.sin(x * 0.6) });
      Z.fill(ell(66, 62, 44, 11), "#c8a88c", { r: 6, tex: (x) => (Math.sin(Math.atan2(5, x - 66) * 60 + x * 1.1) > 0.3 ? -0.14 : 0.04) });
      Z.fill(cut(melt(6, ell(66, 58, 57, 46), ell(66, 58, 60, 12)), rect(0, 65, 132, 80)), c, { r: 26, ao: 0.1 });
      for (const [x, y, a, b] of [[44, 34, 11, 8], [78, 24, 9, 6], [98, 44, 9, 8], [66, 50, 10, 6.4], [22, 52, 7, 6], [60, 17, 4, 3], [112, 59, 5, 3]]) Z.fill(ell(x, y, a, b, (x - 66) * 0.012), "#fbf2e2", { r: 6, e: 0.3 });
      Z.pair((s, X) => { Z.flat(ell(X(10), 82, 5, 7.6), INK, { t: -0.3 }); Z.flat(ell(X(10) - 1.4, 79, 1.8, 2.6), "#ffffff", { t: 0.3 }); Z.fill(cap(X(16), 72, X(5), 75, 1.5), "#8a6a50", { r: 2, e: 0 }); }); Z.flat(ell(66, 95, 6.4, 4.4), "#5a1c30", { t: -0.2, e: 0.3 }); teeth(Z, 61, 71, 91.6, 3.4, 3);
      for (const [x, y] of [[14, 84], [118, 78], [24, 26], [110, 20]]) Z.flat(circ(x, y, 1.8), blend(c, "#ffffff", 0.5), { a: 0.7 }); Z.outline();
    },
    skeleton(Z, c) {
      Z.shadow(66, 122, 38, 6, 0.42); const o = { r: 5 }, d = { r: 5, t: -0.12 }, metal = "#9aa4b4";
      const bone = (x, y, a, b, r, k) => Z.fill(uni(cap(x, y, a, b, r), circ(x, y, r * 1.5), circ(a, b, r * 1.5)), c, k || o);
      bone(58, 88, 48, 103, 3.4); bone(48, 104, 46, 118, 3); bone(74, 88, 84, 103, 3.4, d); bone(84, 104, 88, 118, 3, d); Z.fill(ell(42, 120, 9, 3.6), c, o); Z.fill(ell(92, 120, 9, 3.6), c, d);
      Z.fill(cap(66, 48, 66, 86, 3.4), c, { r: 4, tex: bands(5, 0.24) }); Z.fill(poly([[50, 82], [82, 82], [76, 94], [66, 90], [56, 94]], 2), c, o);
      for (let i = 0; i < 5; i++) { const y = 50 + i * 6.4, w = 19 - i * 1.6; Z.pair((s, X) => Z.fill(curve(X(2), y, X(w + 3), y - 2, X(w - 5), y + 7, 2.2, 1.6), c, { r: 3, t: s > 0 ? -0.07 : 0 })); }
      bone(88, 50, 100, 68, 3, d); bone(100, 69, 92, 84, 2.8, d); Z.fill(circ(96, 80, 18), "#8a5a34", { r: 7, tex: (x) => (Math.floor(x) % 8 === 0 ? -0.2 : 0) }); Z.fill(cut(circ(96, 80, 18.6), circ(96, 80, 15)), metal, { r: 4 }); Z.fill(circ(96, 80, 5.6), metal, { r: 5 });
      bone(44, 50, 30, 66, 3); bone(30, 67, 26, 82, 2.8); Z.fill(poly([[21, 77], [17, 20], [23, 10], [28, 20], [30, 77]], 0.6), metal, { flat: true, tex: (x, y) => (x < 24 + (y - 20) * 0.02 ? 0.18 : -0.1) + (hash(x >> 2, y >> 3, 4) > 0.86 ? -0.2 : 0) }); Z.fill(rect(14, 76, 24, 5, 2), "#c89a3c", { r: 3 }); Z.fill(cap(26, 82, 26, 92, 2.6), "#6a4630", { r: 3 }); Z.fill(circ(26, 85, 4.6), c, o);
      Z.pair((s, X) => Z.fill(ell(X(22), 48, 8, 6), metal, { r: 5, t: s > 0 ? -0.08 : 0 }));
      Z.fill(melt(5, circ(66, 25, 18), rect(55, 32, 22, 13, 4)), c, { r: 14 }); for (const x of [58, 74]) { Z.flat(ell(x, 27, 5.4, 6), INK, { t: -0.3, e: 0.4 }); glowEye(Z, x, 28, 1.9, "#ff6a3c"); }
      Z.flat(poly([[63.4, 37], [66, 31.6], [68.6, 37]]), INK, { t: -0.3 }); Z.flat(rect(57, 40, 18, 1.4), INK, { t: -0.3 }); for (let x = 59; x < 75; x += 3.4) Z.flat(rect(x, 38, 1, 6), INK, { t: -0.25 }); Z.outline();
    },
    imp(Z, c) {
      Z.shadow(66, 122, 30, 6, 0.38); const d = blend(c, "#2a0c28", 0.45);
      Z.pair((s, X) => Z.fill(poly([[X(12), 62], [X(30), 32], [X(60), 24], [X(54), 46], [X(60), 62], [X(44), 62], [X(38), 78], [X(26), 70]], 1.5), d, { r: 8, tex: (x, y) => 0.06 * Math.sin(Math.atan2(y - 32, Math.abs(x - 66) - 28) * 12) }));
      Z.fill(curve(76, 98, 112, 118, 108, 86, 3.6, 2), c, { r: 4 }); Z.fill(poly([[100, 88], [109, 72], [117, 88], [109, 84]], 1), c, { r: 4 });
      Z.pair((s, X) => { Z.fill(cap(X(9), 98, X(14), 116, 6, 4.4), c, { r: 6, t: s > 0 ? -0.08 : 0 }); Z.fill(ell(X(17), 119, 9, 4), c, { r: 4 }); });
      Z.fill(ell(66, 86, 19, 19), c, { r: 15, ao: 0.12 }); Z.fill(ell(66, 90, 11, 12), blend(c, "#ffd8b0", 0.35), { r: 9, e: 0.15 });
      Z.fill(cap(84, 78, 98, 92, 4.6, 4), c, { r: 5, t: -0.08 }); Z.fill(circ(99, 94, 5.4), c, { r: 5 }); Z.fill(cap(48, 78, 30, 72, 4.6, 4), c, { r: 5 }); Z.fill(circ(28, 71, 5.4), c, { r: 5 });
      Z.fill(cap(22, 104, 34, 34, 1.8), "#5a3a2a", { r: 2 }); Z.fill(uni(curve(24, 34, 26, 44, 34, 40, 2, 2), curve(34, 40, 42, 44, 45, 36, 2, 2), poly([[21, 37], [24, 20], [28, 37]]), poly([[31, 36], [36, 14], [39, 37]]), poly([[42, 39], [48, 23], [49, 40]])), "#b8a8a0", { r: 3 });
      Z.pair((s, X) => { Z.fill(poly([[X(18), 46], [X(44), 34], [X(24), 60]], 1.5), c, { r: 6 }); Z.fill(curve(X(12), 34, X(20), 26, X(17), 12, 5, 1), "#e8d8b8", { r: 5, tex: bands(5, 0.12) }); });
      Z.fill(melt(6, circ(66, 50, 23), ell(66, 60, 18, 13)), c, { r: 18 }); Z.pair((s, X) => eye(Z, X(9.4), 50, 6.4, "#f8d02c", { slit: true, angry: s < 0 ? 1 : -1, lid: c }));
      Z.flat(poly([[52, 62], [80, 62], [74, 71], [58, 71]], 1.5), "#4a0c20", { t: -0.2, e: 0.5 }); teeth(Z, 53, 79, 61.6, 5, 6); Z.outline();
    },
    crystal(Z, c) {
      Z.shadow(66, 122, 36, 6, 0.34); Z.glow(66, 62, 64, c, 0.22);
      const gem = (x, y, w, h, a) => { const r = (u, v) => [x + u * Math.cos(a) - v * Math.sin(a), y + u * Math.sin(a) + v * Math.cos(a)]; const T = r(0, -h), L = r(-w, -h * 0.35), R = r(w, -h * 0.35), l = r(-w * 0.8, h * 0.5), q = r(w * 0.8, h * 0.5), B = r(0, h), m = r(w * 0.1, -h * 0.2), n = r(0, h * 0.4); Z.fill(poly([T, R, q, B, l, L]), c, { flat: true, e: 0.6, t: -0.12 }); Z.flat(poly([T, m, L]), c, { t: 0.24 }); Z.flat(poly([T, R, m]), c, { t: 0.06 }); Z.flat(poly([L, m, n, l]), c, { t: 0.12 }); Z.flat(poly([m, R, q, n]), c, { t: -0.08 }); Z.flat(poly([l, n, B]), c, { t: -0.02 }); Z.flat(poly([n, q, B]), c, { t: -0.24 }); Z.flat(cap(...T, ...m, 0.6), "#ffffff", { a: 0.6 }); };
      for (const [x, y, w, h, a] of [[18, 82, 7, 17, -0.4], [113, 78, 8, 19, 0.4], [26, 34, 6, 14, -0.7], [107, 30, 6, 15, 0.7], [36, 108, 6, 12, 0.3], [98, 110, 6, 12, -0.3]]) gem(x, y, w, h, a);
      gem(66, 62, 30, 56, 0); Z.fill(ell(66, 62, 15, 10), "#1a1230", { flat: true, t: -0.2, e: 0.6 }); eye(Z, 66, 62, 9, "#ff5a7a", { slit: true }); Z.glow(66, 62, 24, "#ff9ab0", 0.3); Z.outline(0.7);
    },
    serpent(Z, c) {
      Z.shadow(66, 121, 54, 8, 0.44); const belly = blend(c, "#f8ecc0", 0.62), sc = skinTex(6, 0.2, 6);
      Z.fill(curve(104, 104, 128, 96, 122, 74, 7, 1.4), c, { r: 7, tex: sc }); Z.fill(ell(66, 108, 48, 13), c, { r: 12, tex: sc }); Z.fill(ell(66, 92, 39, 13), c, { r: 12, tex: sc, t: -0.02 }); Z.fill(ell(68, 78, 28, 12), c, { r: 11, tex: sc });
      Z.fill(curve(76, 76, 108, 56, 74, 34, 15, 13), c, { r: 13, tex: sc }); Z.fill(curve(68, 76, 94, 58, 66, 40, 8, 8), belly, { r: 8, e: 0.2, tex: bands(6, 0.2) });
      Z.fill(poly([[24, 44], [40, 14], [66, 6], [94, 16], [104, 46], [84, 62], [44, 62]], 4), blend(c, "#141430", 0.18), { r: 11, tex: sc }); Z.pair((s, X) => Z.fill(ell(X(25), 40, 6, 12, s * -0.3), "#f0c84c", { r: 6, e: 0.4 }));
      Z.fill(melt(7, ell(64, 32, 20, 17), ell(62, 46, 16, 12)), c, { r: 13, tex: skinTex(6, 0.1, 6) }); Z.flat(ell(62, 54, 12, 7), "#5a1028", { t: -0.15, e: 0.5 }); Z.fill(cap(54, 48, 53, 60, 2.2, 0.4), "#fbf4e0", { r: 2.4 }); Z.fill(cap(70, 48, 71, 60, 2.2, 0.4), "#fbf4e0", { r: 2.4 });
      Z.fill(uni(curve(62, 56, 62, 66, 58, 74, 1.4, 0.8), curve(61, 68, 64, 71, 66, 76, 1, 0.6)), "#e83a5a", { r: 2, e: 0.3 }); eye(Z, 53, 32, 5.4, "#ffc82c", { slit: true, angry: 1, lid: c }); eye(Z, 75, 32, 5.4, "#ffc82c", { slit: true, angry: -1, lid: c }); Z.outline();
    },
    rat(Z, c) {
      Z.shadow(66, 121, 48, 7, 0.42); const f = fur(0.24), pink = "#e0a0a4";
      Z.fill(curve(100, 104, 132, 112, 118, 66, 4, 1.4), pink, { r: 4, tex: bands(4, 0.1) }); Z.fill(melt(10, ell(80, 88, 34, 28), ell(52, 82, 24, 22)), c, { r: 22, ao: 0.16, tex: f });
      for (const [x, y] of [[92, 116], [54, 116]]) { Z.fill(ell(x, y - 8, 11, 12), c, { r: 9, tex: f }); Z.fill(ell(x - 6, y + 3, 11, 3.6), pink, { r: 3 }); }
      for (const [x, y] of [[62, 42], [34, 46]]) { Z.fill(circ(x, y, 14), c, { r: 6, tex: f }); Z.fill(circ(x - 1, y + 1, 9.4), pink, { r: 8, e: 0.2 }); }
      Z.fill(melt(9, ell(46, 64, 23, 19), ell(24, 74, 14, 10)), c, { r: 15, tex: f }); Z.fill(circ(11, 73, 4.4), pink, { r: 4 }); Z.flat(ell(24, 85, 9, 4), "#5a1828", { t: -0.2, e: 0.4 }); Z.fill(rect(17, 80, 9, 8, 1), "#f8f0d8", { r: 3 }); Z.flat(rect(21, 80, 1, 8), "#a89878");
      eye(Z, 32, 61, 5, "#e8403c", { angry: -1, lid: c }); eye(Z, 51, 60, 5, "#e8403c", { angry: -1, lid: c }); for (const [y, b] of [[74, 66], [77, 78], [80, 88]]) Z.flat(cap(24, y, 2, b, 0.6, 0.3), "#f0e8dc"); Z.outline();
    },
    spider(Z, c) {
      Z.shadow(66, 118, 58, 9, 0.4); const f = fur(0.24), d = blend(c, "#100818", 0.3);
      Z.pair((s, X) => { for (const [a, b, p, q, t] of [[36, 40, 56, 112, 0], [44, 30, 64, 92, 0.1], [40, 52, 44, 119, 0.05], [30, 60, 26, 121, 0.1]]) { Z.fill(cap(X(12), 78, X(a), b, 4.4, 3.4), d, { r: 4, t }); Z.fill(cap(X(a), b, X(p), q, 3.4, 0.8), d, { r: 3.4, t, tex: bands(14, 0.2) }); } });
      Z.fill(ell(66, 48, 33, 30), c, { r: 24, tex: f }); Z.flat(poly([[66, 28], [78, 44], [66, 50], [54, 44]]), "#e8483c", { t: 0.02, e: 0.4 }); Z.flat(poly([[66, 50], [76, 64], [56, 64]]), "#e8483c", { t: -0.06, e: 0.4 });
      Z.fill(ell(66, 88, 23, 19), c, { r: 15, tex: f }); Z.pair((s, X) => { eye(Z, X(8), 86, 6, "#e83c4c", {}); for (const [x, y, r] of [[18, 82, 3], [15, 75, 2.4], [6, 75, 2.6]]) { Z.flat(circ(X(x), y, r), "#e83c4c", { t: -0.08, e: 0.5 }); Z.flat(circ(X(x) - 0.8, y - 0.8, 0.8), "#ffffff", { t: 0.3 }); } Z.fill(curve(X(7), 100, X(14), 108, X(5), 117, 4.4, 0.8), "#efe2c0", { r: 4 }); }); Z.outline();
    },
    plant(Z, c) {
      Z.shadow(66, 121, 46, 8, 0.42); const leaf = "#4f9a3e", lip = c;
      for (const [x, y, a] of [[22, 104, 0.5], [110, 104, -0.5], [32, 116, 0.1], [100, 116, -0.1]]) Z.fill(ell(x, y, 25, 8.4, a), leaf, { r: 7, tex: (q, v) => (Math.abs((v - y) - (q - x) * Math.tan(a)) < 0.9 ? 0.18 : Math.sin(q * 0.5) * 0.05) });
      Z.fill(curve(66, 118, 88, 92, 64, 66, 8, 7), leaf, { r: 8 }); Z.pair((s, X) => { Z.fill(curve(X(6), 100, X(44), 96, X(48), 62, 4.4, 2), leaf, { r: 4.4 }); Z.fill(curve(X(48), 62, X(48), 50, X(36), 52, 2.4, 1), leaf, { r: 3 }); });
      for (let i = 0; i < 9; i++) { const a = -2.9 + i * 0.35; Z.fill(ell(66 + Math.cos(a) * 34, 48 + Math.sin(a) * 32, 15, 9, a), lip, { r: 7, t: (i % 2) * 0.05 }); }
      Z.fill(circ(66, 48, 34), lip, { r: 18, k: 0.85, tex: skinTex(12, 0.12, 4) }); Z.flat(ell(66, 54, 25, 20), "#54102c", { t: -0.15, e: 0.6, tex: (x, y) => (y - 54) * 0.008 }); teeth(Z, 43, 89, 38, 12, 7); teeth(Z, 47, 85, 71, 10, 6, true); Z.fill(curve(66, 68, 58, 62, 48, 74, 6, 4), "#e85a7a", { r: 5 });
      Z.pair((s, X) => eye(Z, X(13), 25, 5.4, "#f4d02c", { angry: s < 0 ? 1 : -1, lid: lip })); Z.outline();
    },
    mimic(Z, c) {
      Z.shadow(66, 122, 52, 7, 0.44); const pl = (h) => (x, y) => (Math.floor(y) % h === 0 ? -0.2 : 0) + (hash(x >> 3, y >> 1, 4) - 0.5) * 0.1, gold = "#e0ae3c";
      Z.fill(poly([[16, 52], [116, 52], [122, 30], [108, 12], [24, 12], [10, 30]], 3), c, { r: 14, tex: pl(9) }); for (const x of [26, 94]) Z.fill(poly([[x, 12], [x + 12, 12], [x + 14, 52], [x - 1, 52]], 1), gold, { r: 4 }); Z.fill(rect(12, 46, 108, 8, 2), gold, { r: 4 });
      Z.flat(rect(18, 54, 96, 28, 2), "#3c0c24", { t: -0.2, e: 0.5, tex: (x, y) => -(y - 54) * 0.004 }); teeth(Z, 18, 114, 53, 15, 9); for (const x of [40, 88]) glowEye(Z, x, 70, 6, "#ffd23c");
      Z.fill(rect(16, 80, 100, 40, 3), c, { r: 8, tex: pl(10) }); teeth(Z, 22, 110, 82, 12, 8, true); for (const x of [26, 94]) Z.fill(rect(x, 80, 12, 40, 1), gold, { r: 4 }); Z.fill(rect(14, 80, 104, 6, 2), gold, { r: 3 });
      Z.fill(curve(70, 74, 62, 96, 82, 112, 12, 8), "#e2506c", { r: 9, tex: (x) => (Math.abs(x - 70) < 1 ? -0.14 : 0) }); Z.outline();
    },
    eye(Z, c) {
      Z.shadow(66, 123, 30, 5, 0.32); for (let i = 0; i < 8; i++) { const a = -2.75 + i * 0.336, x = 66 + Math.cos(a) * 36, y = 68 + Math.sin(a) * 36, X = 66 + Math.cos(a) * 58, Y = 60 + Math.sin(a) * 50; Z.fill(curve(x, y, (x + X) / 2 + Math.sin(i * 2) * 8, (y + Y) / 2, X, Y, 4.4, 3), c, { r: 4, tex: bands(5, 0.1) }); Z.fill(circ(X, Y, 6), c, { r: 5 }); eye(Z, X, Y, 4, "#58c84a", { slit: true }); }
      for (const x of [44, 60, 74, 90]) Z.fill(curve(x, 96, x + 4, 110, x - 3, 120, 4.4, 1), c, { r: 4 });
      Z.fill(circ(66, 68, 42), c, { r: 26, tex: skinTex(12, 0.16, 9) }); Z.fill(ell(66, 60, 26, 23), blend(c, "#200818", 0.4), { r: 4 }); eye(Z, 66, 60, 20, "#e8482c", { slit: true }); for (let i = 0; i < 10; i++) { const a = i * 0.63; Z.flat(cap(66 + Math.cos(a) * 21, 60 + Math.sin(a) * 18.5, 66 + Math.cos(a + 0.1) * 15.5, 60 + Math.sin(a + 0.1) * 14, 0.7, 0.3), "#d84a4a", { a: 0.8 }); }
      Z.flat(ell(66, 95, 22, 8), "#4a0c1c", { t: -0.2, e: 0.5 }); teeth(Z, 46, 86, 90, 7, 7); teeth(Z, 50, 82, 102, 5, 6, true); Z.outline();
    },
    treant(Z, c) {
      Z.shadow(66, 122, 50, 8, 0.44); const b = (x, y) => (hash(Math.floor(x + Math.sin(y * 0.1) * 3), y >> 3, 7) - 0.5) * 0.3, leaf = "#5a9a3c";
      for (const [x, y] of [[26, 118], [46, 121], [86, 121], [106, 118]]) Z.fill(curve(66, 96, (66 + x) / 2, 108, x, y, 11, 3), c, { r: 7, tex: b });
      Z.pair((s, X) => { Z.fill(curve(X(16), 62, X(44), 66, X(50), 40, 8, 4), c, { r: 7, tex: b }); for (const [dx, dy] of [[-8, -14], [2, -17], [10, -10]]) Z.fill(cap(X(50), 41, X(50 + dx), 41 + dy, 3, 0.8), c, { r: 3 }); });
      Z.fill(melt(8, cap(66, 50, 66, 104, 24, 25), ell(66, 44, 26, 18)), c, { r: 20, tex: b });
      for (const [x, y, r] of [[34, 30, 17], [98, 30, 17], [50, 16, 16], [82, 16, 16], [66, 26, 20], [20, 42, 11], [112, 42, 11]]) Z.fill(circ(x, y, r), leaf, { r: r * 0.9, t: (hash(x, y, 2) - 0.5) * 0.1, tex: skinTex(6, 0.24, 11), e: 0.35 });
      Z.pair((s, X) => { Z.flat(ell(X(10), 64, 7, 6, s * 0.3), "#1c1010", { t: -0.3, e: 0.5 }); glowEye(Z, X(10), 64, 3.4, "#ffc23c"); Z.fill(curve(X(18), 58, X(10), 53, X(3), 60, 3, 2), c, { r: 3, tex: b }); }); Z.fill(poly([[62, 68], [66, 64], [71, 82], [61, 82]], 1.5), c, { r: 4, t: 0.06 });
      Z.flat(poly([[46, 88], [56, 92], [66, 88], [76, 92], [87, 88], [82, 102], [70, 98], [60, 103], [50, 100]], 1), "#1c1010", { t: -0.3, e: 0.6 }); Z.outline();
    },
    darkknight(Z, c) {
      Z.shadow(66, 122, 44, 7, 0.44); const p = { r: 8, k: 1.1 }, e = "#ff4838", trim = "#c89a3c", cape = "#7a1c30";
      Z.fill(poly([[40, 42], [92, 42], [112, 116], [94, 112], [80, 119], [54, 119], [38, 112], [22, 116]], 2), cape, { r: 12, tex: (x) => 0.1 * Math.sin(x * 0.42) });
      Z.pair((s, X) => { Z.fill(cap(X(11), 86, X(14), 114, 9, 7.6), c, Object.assign({}, p, { t: s > 0 ? -0.08 : 0 })); Z.fill(ell(X(17), 118, 11, 5), c, p); Z.fill(circ(X(13), 99, 6.4), c, { r: 5, t: 0.05 }); });
      Z.fill(poly([[42, 46], [90, 46], [86, 74], [80, 92], [52, 92], [46, 74]], 3), c, { r: 14, k: 1.1 }); Z.flat(cap(66, 50, 66, 86, 0.8), c, { t: 0.24 }); for (const y of [72, 80, 88]) Z.fill(curve(48, y, 66, y + 5, 84, y, 1.6, 1.6), trim, { r: 2, e: 0.4 }); Z.fill(poly([[66, 52], [73, 60], [66, 70], [59, 60]]), e, { r: 4 }); Z.glow(66, 60, 14, e, 0.4);
      Z.pair((s, X) => { Z.fill(cap(X(30), 56, X(37), 78, 7, 6), c, p); Z.fill(circ(X(37), 84, 7.4), c, p); Z.fill(ell(X(29), 46, 14, 11, s * 0.3), c, { r: 9, t: 0.04 }); for (const [x, y] of [[36, 38], [28, 36]]) Z.fill(poly([[X(x - 4), y + 4], [X(x + 5), y - 13], [X(x + 5), y + 5]], 0.6), c, { r: 4 }); Z.fill(curve(X(17), 50, X(30), 60, X(42), 50, 1.6, 1.4), trim, { r: 2, e: 0.4 }); });
      Z.fill(poly([[22, 120], [25, 34], [29, 22], [33, 34], [36, 120]], 0.5), "#8a94a8", { flat: true, tex: (x) => (x < 29 ? 0.16 : -0.12) }); Z.fill(rect(16, 78, 26, 6, 2), trim, { r: 3 }); Z.fill(cap(29, 70, 29, 82, 3), "#4a3028", { r: 3 }); Z.fill(circ(29, 84, 8), c, p);
      Z.pair((s, X) => Z.fill(curve(X(12), 20, X(26), 18, X(24), 2, 5, 0.8), "#d8ccb0", { r: 4, tex: bands(5, 0.1) })); Z.fill(melt(3, circ(66, 26, 17), poly([[52, 26], [80, 26], [76, 46], [66, 51], [56, 46]], 1)), c, { r: 12, k: 1.1 });
      Z.flat(poly([[53, 27], [64, 31], [64, 35], [54, 33]]), INK, { t: -0.3, e: 0.5 }); Z.flat(poly([[79, 27], [68, 31], [68, 35], [78, 33]]), INK, { t: -0.3, e: 0.5 }); glowEye(Z, 59, 31, 2, e); glowEye(Z, 73, 31, 2, e); Z.fill(cap(66, 12, 66, 44, 1.6), trim, { r: 2 }); Z.outline();
    },
    sorcerer(Z, c) {
      Z.shadow(66, 122, 42, 7, 0.42); const g = "#6ae8a0", folds = (x, y) => (y > 60 ? 0.1 * Math.sin((x - 66) * (0.5 - (y - 60) * 0.0035)) : 0);
      Z.fill(poly([[50, 48], [82, 48], [106, 120], [84, 116], [66, 121], [48, 116], [26, 120]], 3), c, { r: 14, tex: folds }); Z.fill(poly([[60, 50], [72, 50], [75, 116], [66, 119], [57, 116]], 1), "#d0a23c", { r: 6, tex: (x, y) => (Math.floor(y) % 14 < 1 ? -0.2 : 0) });
      Z.fill(curve(88, 54, 108, 66, 108, 86, 10, 13), c, { r: 10, tex: folds }); Z.fill(circ(108, 96, 6), "#d8d0b4", { r: 5 }); for (const i of [-4, 0, 4]) claw(Z, 108 + i, 100, i * 0.4, 8, 1.8); Z.fill(curve(44, 54, 28, 58, 24, 66, 10, 11), c, { r: 10 }); Z.fill(circ(22, 72, 6), "#d8d0b4", { r: 5 });
      Z.fill(cap(20, 122, 24, 28, 2.6), "#5a3c2a", { r: 3 }); Z.fill(uni(curve(24, 30, 10, 20, 20, 6, 3, 1), curve(24, 30, 40, 20, 30, 6, 3, 1)), "#5a3c2a", { r: 3 }); Z.fill(circ(25, 18, 8), g, { r: 7 }); Z.flat(circ(22.6, 15, 2), "#ffffff", { t: 0.3 }); Z.glow(25, 18, 24, g, 0.4);
      Z.fill(melt(4, circ(66, 34, 22), poly([[56, 18], [66, 2], [78, 16]], 2), poly([[46, 40], [86, 40], [90, 60], [42, 60]], 3)), c, { r: 14 }); Z.flat(ell(66, 38, 14, 16), "#120c1c", { t: -0.3, e: 0.6 }); for (const x of [60, 72]) glowEye(Z, x, 38, 2.8, g); Z.fill(circ(66, 60, 4.4), g, { r: 4 }); Z.outline();
    },
    elemental(Z, c) {
      Z.shadow(66, 123, 34, 5, 0.28); Z.glow(66, 66, 66, c, 0.34); const hot = blend(c, "#ffe27a", 0.55), core = "#fff4c0", flame = (k, col, t) => {
        const T = (x, y, a, b, r) => curve(x, y, (x + a) / 2 + (x < 66 ? -5 : 5) * k, (y + b) / 2 + 4, a, b, r * k, 0.6); const q = (v, m) => m + (v - m) * k;
        Z.flat(melt(7 * k, ell(66, q(84, 88), 31 * k, 30 * k), ell(66, q(56, 88), 24 * k, 24 * k), T(66, q(44, 88), 72, q(2, 88), 17), T(50, q(54, 88), 30 + (1 - k) * 34, q(18, 88), 13), T(84, q(54, 88), 104 - (1 - k) * 34, q(22, 88), 13), T(40, q(82, 88), 12 + (1 - k) * 44, q(52, 88), 12), T(92, q(82, 88), 121 - (1 - k) * 44, q(56, 88), 12), ell(66, q(110, 88), 22 * k, 10 * k)), col, { t, e: 0, tex: (x, y) => (noise(x, y + 40, 12, 14) - 0.5) * 0.2 });
      };
      flame(1, c, -0.04); flame(0.8, hot, -0.08); flame(0.56, hot, 0.16); flame(0.3, core, 0.1); Z.pair((s, X) => { Z.flat(poly([[X(4), 62], [X(20), 52], [X(17), 66], [X(8), 68]], 1), "#3a0c14", { t: -0.2 }); Z.flat(circ(X(12), 61.6, 2.6), "#ffffff", { t: 0.3 }); }); Z.flat(poly([[48, 80], [56, 84], [66, 80], [76, 84], [84, 80], [76, 95], [66, 91], [56, 95]], 1), "#3a0c14", { t: -0.2 });
      for (const [x, y, r] of [[18, 26, 2.6], [112, 34, 2], [100, 8, 2.4], [30, 8, 1.8], [120, 96, 2]]) Z.flat(circ(x, y, r), hot, { t: 0.1 }); Z.outline(0.6);
    },
    demon(Z, c) {
      Z.shadow(66, 122, 52, 7, 0.46); const d = blend(c, "#180818", 0.5), hide = skinTex(16, 0.1, 5);
      Z.pair((s, X) => Z.fill(poly([[X(14), 56], [X(34), 16], [X(62), 6], [X(57), 34], [X(65), 58], [X(52), 58], [X(50), 82], [X(36), 70], [X(26), 84]], 1.5), d, { r: 9, tex: (x, y) => 0.07 * Math.sin(Math.atan2(y - 16, Math.abs(x - 66) - 32) * 12) }));
      Z.fill(curve(82, 104, 118, 122, 120, 94, 5, 2), c, { r: 5 }); Z.fill(poly([[113, 96], [121, 80], [128, 96], [121, 92]], 1), d, { r: 4 });
      Z.pair((s, X) => { Z.fill(curve(X(12), 88, X(26), 96, X(18), 114, 12, 6), d, { r: 9, tex: fur(0.26) }); Z.fill(ell(X(20), 119, 10, 5), "#3a2c34", { r: 4 }); });
      Z.fill(melt(8, ell(66, 58, 31, 20), ell(66, 82, 20, 18)), c, { r: 18, tex: hide }); Z.flat(cap(66, 52, 66, 90, 0.8), c, { t: -0.2 }); for (const y of [74, 82, 90]) Z.flat(curve(54, y, 66, y + 3, 78, y, 0.7, 0.7), c, { t: -0.18 }); Z.pair((s, X) => Z.flat(curve(X(3), 66, X(15), 71, X(24), 62, 0.9, 0.9), c, { t: -0.2 }));
      Z.pair((s, X) => { Z.fill(circ(X(31), 52, 13), c, { r: 11, tex: hide }); Z.fill(cap(X(36), 58, X(43), 76, 9, 7.4), c, { r: 8 }); Z.fill(cap(X(43), 77, X(39), 94, 7.6, 8), c, { r: 8 }); Z.fill(rect(X(43) - 9, 80, 17, 8, 3), "#c89a3c", { r: 4 }); for (const i of [-5, 0, 5]) claw(Z, X(39) + i, 100, i * 0.3, 9, 2.4); });
      Z.pair((s, X) => { Z.fill(curve(X(11), 26, X(38), 26, X(33), 2, 7.6, 1), "#d8cbb0", { r: 6, tex: bands(6, 0.14) }); Z.fill(poly([[X(14), 32], [X(30), 28], [X(17), 42]], 1), c, { r: 4 }); }); Z.fill(melt(5, circ(66, 32, 18), ell(66, 43, 14, 11)), c, { r: 14 });
      Z.pair((s, X) => { Z.fill(poly([[X(1), 30], [X(15), 22], [X(16), 27], [X(3), 34]], 1), d, { r: 3 }); glowEye(Z, X(8), 32, 3, "#ffd23c"); }); Z.flat(poly([[54, 43], [78, 43], [73, 51], [59, 51]], 1.4), "#3c0818", { t: -0.2, e: 0.5 }); teeth(Z, 55, 77, 42.6, 5, 5); teeth(Z, 59, 73, 52, 4, 3, true); Z.fill(poly([[62, 52], [70, 52], [66, 64]], 1), d, { r: 3 }); Z.outline();
    },
    dragon(Z, c) {
      Z.shadow(66, 122, 60, 8, 0.48); const sc = skinTex(6, 0.18, 6), d = blend(c, "#180c1c", 0.4), belly = blend(c, "#ffe8b0", 0.66);
      Z.fill(poly([[70, 62], [86, 16], [128, 4], [120, 28], [130, 50], [114, 50], [112, 70], [96, 62], [88, 80]], 2), d, { r: 10, tex: (x, y) => 0.07 * Math.sin(Math.atan2(y - 14, x - 86) * 14) }); Z.fill(poly([[52, 60], [40, 20], [8, 6], [14, 26], [3, 44], [18, 46], [20, 64], [36, 60], [42, 76]], 2), d, { r: 10, t: 0.05, tex: (x, y) => 0.07 * Math.sin(Math.atan2(y - 18, 40 - x) * 14) });
      Z.fill(curve(72, 66, 80, 30, 86, 16, 4.4, 3), c, { r: 4 }); Z.fill(curve(54, 64, 46, 34, 40, 20, 4.4, 3), c, { r: 4 }); Z.fill(cap(86, 16, 128, 4, 3, 1), c, { r: 3 }); Z.fill(cap(40, 20, 8, 6, 3, 1), c, { r: 3 });
      Z.fill(curve(92, 104, 134, 118, 122, 78, 11, 2), c, { r: 9, tex: sc }); Z.fill(poly([[115, 82], [122, 66], [130, 82]], 1), d, { r: 4 });
      Z.pair((s, X) => { Z.fill(ell(X(26), 100, 16, 18), c, { r: 13, tex: sc, t: s > 0 ? -0.06 : 0 }); Z.fill(ell(X(30), 117, 14, 6), c, { r: 5 }); for (const i of [-8, 0, 8]) claw(Z, X(30) + i, 118, i * 0.2, 5, 2.4); }); Z.fill(melt(9, ell(66, 88, 30, 28), ell(66, 62, 18, 20)), c, { r: 20, tex: sc });
      Z.fill(melt(6, ell(66, 92, 18, 24), ell(65, 62, 10, 20)), belly, { r: 13, e: 0.3, tex: bands(7, 0.2) }); Z.pair((s, X) => { Z.fill(cap(X(22), 74, X(30), 88, 6, 5), c, { r: 6, tex: sc }); for (const i of [-4, 0, 4]) claw(Z, X(30) + i, 91, i * 0.3, 6, 1.9); });
      Z.pair((s, X) => { Z.fill(curve(X(10), 26, X(28), 20, X(30), 4, 5.4, 0.8), "#e4d6b4", { r: 5, tex: bands(5, 0.12) }); Z.fill(poly([[X(14), 34], [X(34), 30], [X(19), 44]], 1), d, { r: 4 }); }); for (const [x, h] of [[66, 15], [59, 10], [73, 10]]) Z.fill(poly([[x - 4, 24], [x, 24 - h], [x + 4, 24]], 0.5), d, { r: 3 });
      Z.fill(melt(6, ell(66, 34, 20, 16), ell(66, 48, 15, 12)), c, { r: 13, tex: skinTex(6, 0.1, 6) }); Z.pair((s, X) => { eye(Z, X(11), 34, 5, "#ffd02c", { slit: true, angry: s < 0 ? 1 : -1, lid: d }); Z.flat(ell(X(5), 46, 1.8, 1.4), INK, { t: -0.3 }); });
      Z.flat(poly([[53, 52], [79, 52], [75, 61], [57, 61]], 1.4), "#4a0c18", { t: -0.15, e: 0.5 }); teeth(Z, 54, 78, 51.6, 5.4, 6); Z.fill(poly([[58, 62], [74, 62], [66, 68]], 1.5), c, { r: 4 }); Z.outline();
    },
    crab(Z, c) {
      Z.shadow(66, 118, 58, 8, 0.42); const t = skinTex(12, 0.14, 7);
      Z.pair((s, X) => { for (const [y, a, b] of [[88, 58, 104], [94, 52, 114], [98, 42, 119]]) { Z.fill(cap(X(30), y, X(a - 6), y - 6, 4), c, { r: 4, t: -0.08 }); Z.fill(cap(X(a - 6), y - 6, X(a), b, 3.6, 1), c, { r: 4, t: -0.05 }); } Z.fill(cap(X(32), 72, X(48), 58, 6, 6), c, { r: 6 }); Z.fill(cut(ell(X(48), 38, 17, 21, s * 0.25), poly([[X(40), 12], [X(56), 14], [X(48), 40]])), c, { r: 12, tex: t }); teeth(Z, Math.min(X(43), X(52)), Math.max(X(43), X(52)), 34, 4, 3, true); Z.fill(cap(X(8), 64, X(12), 44, 2.4), c, { r: 3 }); });
      Z.fill(melt(6, ell(66, 84, 42, 25), ell(66, 74, 34, 18)), c, { r: 22, tex: t }); for (const [x, y] of [[40, 72], [54, 64], [78, 64], [92, 72]]) Z.fill(circ(x, y, 3.4), blend(c, "#fff0d0", 0.5), { r: 3 }); Z.pair((s, X) => eye(Z, X(12), 41, 7, "#3a2a3a", { angry: s < 0 ? 1 : -1, lid: c }));
      Z.flat(curve(52, 92, 66, 100, 80, 92, 1.8, 1.8), INK, { t: -0.2 }); for (const [x, y] of [[36, 98], [96, 98], [44, 104]]) { Z.fill(circ(x, y, 3), "#dff4ff", { r: 3, a: 0.8 }); } Z.outline();
    },
    mummy(Z, c) {
      Z.shadow(66, 122, 38, 7, 0.42); const wrapT = (x, y) => { const v = y + Math.sin(x * 0.09 + Math.floor(y / 7)) * 3, q = ((v % 7) + 7) % 7; return (q < 1.2 ? -0.3 : q < 2.6 ? 0.12 : 0) + (hash(Math.floor(v / 7), 1, 6) - 0.5) * 0.14; }, o = { r: 11, tex: wrapT };
      Z.pair((s, X) => { Z.fill(cap(X(11), 88, X(15), 114, 10, 8), c, Object.assign({}, o, { t: s > 0 ? -0.08 : 0 })); Z.fill(ell(X(18), 118, 12, 5), c, { r: 5 }); }); Z.fill(melt(6, ell(66, 60, 27, 18), ell(66, 82, 20, 18)), c, { r: 17, tex: wrapT });
      Z.fill(cap(88, 54, 106, 62, 8.4, 7), c, o); Z.fill(cap(106, 62, 108, 38, 7, 6), c, o); Z.fill(circ(108, 32, 7.4), c, { r: 6 }); Z.fill(cap(44, 54, 26, 64, 8.4, 7), c, o); Z.fill(cap(26, 64, 18, 44, 7, 6), c, o); Z.fill(circ(17, 38, 7.4), c, { r: 6 }); for (const [x, y, s] of [[108, 32, 1], [17, 38, -1]]) for (const i of [-4, 0, 4]) Z.fill(cap(x + i, y - 4, x + i + s, y - 11, 2.2, 1.6), c, { r: 2.4 });
      Z.fill(curve(26, 66, 20, 84, 28, 98, 2.6, 1.6), c, { r: 3, t: -0.05 }); Z.fill(curve(106, 64, 114, 80, 104, 94, 2.6, 1.6), c, { r: 3, t: -0.05 }); Z.fill(melt(4, circ(66, 30, 21), ell(66, 42, 15, 10)), c, { r: 15, tex: wrapT }); Z.flat(poly([[47, 26], [84, 22], [86, 32], [49, 36]], 1.5), "#20141c", { t: -0.25, e: 0.6 }); glowEye(Z, 58, 30, 3.6, "#f0d02c"); glowEye(Z, 75, 28, 3.6, "#f0d02c"); Z.flat(curve(56, 45, 66, 42, 76, 46, 1.4, 1.4), "#20141c", { t: -0.2 }); Z.outline();
    },
  };
  function brute(Z, c, o) {
    const big = !o.small, d = { r: 9 }, leather = { r: 8, tex: (x, y) => (hash(x >> 2, y >> 2, 6) - 0.5) * 0.12 }, w = big ? 1 : 0.76, by = big ? 0 : 14;
    Z.shadow(66, 122, 46 * w, 7, 0.44);
    Z.pair((s, X) => { Z.fill(cap(X(13 * w), 90 + by * 0.4, X(17 * w), 112, 11 * w, 8 * w), c, Object.assign({}, d, { t: s > 0 ? -0.08 : 0 })); Z.fill(uni(rect(X(17 * w) - 9 * w, 104, 18 * w, 10, 3), ell(X(20 * w), 117, 13 * w, 5.4)), o.armor, { r: 5, t: -0.12 }); });
    Z.fill(melt(9, ell(66, 60 + by, 32 * w, 21 * w), ell(66, 82 + by * 0.6, 27 * w, 19 * w)), c, { r: 20, ao: 0.1 });
    Z.fill(poly([[66 - 28 * w, 84 + by * 0.6], [66 + 28 * w, 84 + by * 0.6], [66 + 24 * w, 106], [66 + 8 * w, 100], [66, 110], [66 - 8 * w, 100], [66 - 24 * w, 106]], 2), o.armor, leather); Z.fill(rect(66 - 28 * w, 80 + by * 0.6, 56 * w, 7, 2), "#5a3c2a", { r: 3 }); Z.fill(circ(66, 83.4 + by * 0.6, 5.4), o.metal, { r: 5 });
    if (big) { Z.fill(cap(42, 46, 88, 80, 3.4), "#5a3c2a", { r: 3 }); Z.fill(poly([[86, 36], [112, 42], [108, 60], [88, 56]], 3), o.metal, { r: 8 }); for (const x of [94, 104]) Z.fill(poly([[x - 4, 42], [x + 1, 24], [x + 5, 43]], 0.6), "#e8dcc0", { r: 3 }); } else Z.fill(poly([[44, 60], [88, 60], [84, 84], [48, 84]], 3), o.armor, leather);
    // far arm, then the weapon arm raised
    Z.fill(cap(66 + 30 * w, 58 + by, 66 + 42 * w, 78 + by * 0.8, 10 * w, 8.4 * w), c, d); Z.fill(cap(66 + 42 * w, 78 + by * 0.8, 66 + 34 * w, 94 + by * 0.3, 8.4 * w, 9 * w), c, d); Z.fill(rect(66 + 30 * w, 80 + by * 0.7, 18 * w, 8, 3), "#5a3c2a", { r: 4 });
    const hx = 66 - 47 * w, hy = 66 + by * 0.8;
    if (o.weapon === "axe") { Z.fill(cap(hx + 2, 112, hx - 1, 14, 3), "#6a4630", { r: 3 }); Z.fill(cut(poly([[hx - 1, 14], [hx + 26, 6], [hx + 31, 26], [hx + 26, 46], [hx - 1, 36]], 2), circ(hx + 5, 48, 9)), o.metal, { r: 5, tex: (x) => (x > hx + 25 ? 0.2 : 0) }); Z.fill(poly([[hx - 1, 18], [hx - 15, 25], [hx - 1, 32]], 1), o.metal, { r: 4 }); } else { Z.fill(poly([[hx - 4, 62], [hx - 9, 30], [hx - 3, 17], [hx + 4, 32], [hx + 5, 62]], 0.6), "#c0ccd8", { flat: true, tex: (x, y) => (x < hx - 2 + (62 - y) * -0.06 ? 0.14 : -0.1) }); Z.fill(rect(hx - 10, 62, 21, 5, 2), "#c89a3c", { r: 3 }); }
    Z.fill(cap(66 - 30 * w, 58 + by, 66 - 44 * w, 76 + by * 0.8, 10 * w, 8.4 * w), c, d); Z.fill(cap(66 - 44 * w, 76 + by * 0.8, hx, hy + 6, 8.4 * w, 7.4 * w), c, d); Z.fill(circ(hx, hy + 5, 8.6 * w), c, { r: 7 }); Z.fill(cap(66 - 47 * w, 80 + by * 0.6, 66 - 38 * w, 74 + by * 0.8, 8.6 * w), "#5a3c2a", { r: 5, clip: (x, y) => y > 72 + by * 0.8 });
    // head
    const Y = big ? 30 : 40, k = big ? 1 : 1.06; if (o.ears) Z.pair((s, X) => { Z.fill(poly([[X(14), Y - 6], [X(52), Y - 18], [X(20), Y + 12]], 1.5), c, { r: 6 }); Z.fill(poly([[X(22), Y - 4], [X(42), Y - 13], [X(24), Y + 5]], 1), blend(c, "#f0a080", 0.4), { r: 4, e: 0.2 }); }); else Z.pair((s, X) => Z.fill(poly([[X(17), Y - 4], [X(32), Y - 13], [X(21), Y + 8]], 1.5), c, { r: 5 }));
    if (o.hair) { for (const [x, h] of [[54, 12], [62, 18], [71, 17], [79, 10]]) Z.fill(poly([[x - 6, Y - 12], [x + 1, Y - 16 - h], [x + 6, Y - 12]], 1), o.hair, { r: 4 }); }
    Z.fill(melt(6, ell(66, Y - 2, 21 * k, 18 * k), ell(66, Y + 10, 20 * k, 13 * k)), c, { r: 15 }); if (o.hair) Z.fill(ell(66, Y - 16, 17, 6), o.hair, { r: 4 });
    Z.fill(poly([[46, Y - 5], [64, Y + 0.6], [68, Y + 0.6], [86, Y - 5], [84, Y - 10], [48, Y - 10]], 1.4), c, { r: 4, t: 0.03 }); for (const [x, a] of [[56, 1], [76, -1]]) { eye(Z, x, Y + 1, big ? 3.8 : 5, big ? "#e8a020" : "#f0d02c", { angry: a, lid: c }); } Z.fill(ell(66, Y + 7, 5.4, 4), c, { r: 4, t: 0.05 }); for (const x of [63.6, 68.4]) Z.flat(circ(x, Y + 8, 1.1), INK, { t: -0.2 });
    if (o.grin) { Z.flat(poly([[50, Y + 12], [82, Y + 12], [75, Y + 21], [57, Y + 21]], 1.6), "#4a1420", { t: -0.2, e: 0.5 }); teeth(Z, 51, 81, Y + 11.6, 5, 7); } else { Z.flat(curve(52, Y + 16, 66, Y + 12, 80, Y + 16, 1.4, 1.4), "#38141c", { t: -0.2 }); }
    if (o.tusks) for (const x of [55, 77]) Z.fill(curve(x, Y + 17, x + (x < 66 ? -3 : 3), Y + 10, x + (x < 66 ? -2 : 2), Y + 4, 3, 0.6), "#f4ead0", { r: 3 }); Z.outline();
  }
  const KINDS = ["slime", "bat", "orc", "ghost", "golem", "wasp", "wolf", "shroom", "skeleton", "imp", "crystal", "serpent"];
  const MORE = ["rat", "spider", "goblin", "plant", "mimic", "eye", "treant", "darkknight", "sorcerer", "elemental", "demon", "dragon", "crab", "mummy"];
  const LABELS = { shroom: "Mushroom", crystal: "Living Crystal", plant: "Man-eater Plant", eye: "Watcher Eye", darkknight: "Dark Knight", sorcerer: "Cultist Sorcerer", elemental: "Flame Elemental" };
  const label = (k) => LABELS[k] || k[0].toUpperCase() + k.slice(1);
  const FIT = {};
  // How much more room than others a monster gets in battle.
  const SIZES = { dragon: 1.25, demon: 1.25, treant: 1.25 };
  function monster(kind, color, size) {
    const Z = stage(size, FIT[kind]);
    (MON[kind] || MON.slime)(Z, color);
    return Z.P;
  }

  // ---------- backdrops ----------
  /* A scene is sky, far layers and a floor, painted at half size (pixel art) and
     scaled up by whole pixels. The top TOP rows are cut off at the end, which
     leaves 408 x 312: exactly half the default 816 x 624 screen, with the horizon
     a third of the way down so the fighters stand on the ground. */
  const W = 408, H = 336, HZ = 128, TOP = 24;
  const wave = (x, seed, a, b) => (A.noise(x, 7, a, seed) - 0.5) * 2 * b;
  function sky(P, stops, o) {
    const cols = stops.map(rgbOf), n = cols.length - 1;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const t = clamp((y / (o && o.h || HZ + 14)) * n, 0, n - 0.001), i = Math.floor(t), q = Math.floor((t - i) * 6 + ((x + y * 2) & 3) / 4) / 6;
      P.put(x, y, mix(cols[i], cols[i + 1], clamp(q, 0, 1)));
    }
  }
  function clouds(P, color, seed, n, y0, y1) {
    const r = A.rng(seed);
    for (let i = 0; i < n; i++) { const x = r() * W, y = lerp(y0, y1, r()), s = 9 + r() * 13, parts = []; for (let k = 0; k < 6; k++) parts.push(ell(x + (k - 2.5) * s * 0.8, y - Math.sin((k + 0.5) / 6 * 3.14) * s * 0.6, s * 0.8, s * 0.52)); P.fill(uni(...parts), color, { r: s * 0.6, e: 0, k: 0.8, t: 0.08, clip: (q, v) => v < y + s * 0.16 }); }
  }
  function ridge(P, color, base, o) {
    const r = ramp(color);
    for (let x = 0; x < W; x++) {
      const X = x + (o.off || 0); let h = 0, face = 0;
      if (o.jag) for (let i = Math.floor(X / o.jag) - 2; i <= Math.floor(X / o.jag) + 2; i++) { // the tallest peak here wins
        const px = (i + 0.2 + hash(i, 1, o.seed) * 0.6) * o.jag, q = o.amp * (0.5 + hash(i, 2, o.seed) * 0.6) - Math.abs(X - px) * (o.amp / o.jag) * 1.15;
        if (q > h) { h = q; face = X + wave(X * 3, 5, 6, 3) < px ? 0.1 : -0.12; }
      }
      const top = Math.round(base - h - wave(X, o.seed, 48, o.roll || 0) - wave(X, o.seed + 1, 12, o.bump || 0));
      for (let y = Math.max(0, top); y < (o.to || HZ + 30); y++) {
        let t = (o.t || 0.55) - (y - top) * 0.004 + (A.noise(X + y, y, 12, o.seed + 3) - 0.5) * 0.2; t += face; if (y - top < 2) t += 0.12;
        if (o.snow && y - top < o.snow + wave(X, 9, 6, 6)) { P.put(x, y, tone(ramp("#e8f0f8"), 0.6 + face * 1.6, x, y, 0.5)); continue; }
        P.put(x, y, tone(r, t, x, y, 0.7));
      }
    }
  }
  // Floor in perspective: `fn(u, v, depth)` gives a colour for a ground point.
  function floor(P, y0, fn) {
    for (let y = y0; y < H; y++) { const d = (y - y0 + 5) / (H - y0 + 5), z = 74 / (y - y0 + 9); for (let x = 0; x < W; x++) P.put(x, y, fn((x - W / 2) * z * 1.1, z * 150, d, x, y)); }
  }
  // Reuse the map's own ground painters so battles match the place you stand.
  const sheets = {};
  function sheet(key) {
    if (!sheets[key]) { const d = new Uint8ClampedArray(192 * 192 * 4); for (let s = 0; s < 16; s++) { const b = A.tiles.buffer(key, s).d, ox = (s % 4) * 48, oy = (s >> 2) * 48; for (let y = 0; y < 48; y++) d.set(b.subarray(y * 192, y * 192 + 192), ((oy + y) * 192 + ox) * 4); } sheets[key] = d; }
    return sheets[key];
  }
  function ground(P, y0, key, haze, amount) {
    const s = sheet(key), hz = rgbOf(haze);
    floor(P, y0, (u, v, d) => { const i = (A.wrap(Math.floor(v), 192) * 192 + A.wrap(Math.floor(u), 192)) * 4; return mix([s[i], s[i + 1], s[i + 2]], hz, clamp((1 - d) * (1 - d) * (amount == null ? 0.7 : amount), 0, 1)); });
  }
  function prop(P, key, x, y, s, shade) {
    const b = A.tiles.buffer(key, 0).d, n = 48 * s;
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const k = (Math.floor(j / s) * 48 + Math.floor(i / s)) * 4; if (b[k + 3] < 250) { if (b[k + 3]) P.tint(x - n / 2 + i, y - n + j, [16, 12, 36], b[k + 3] / 255); continue; } P.put(x - n / 2 + i, y - n + j, shade ? mix([b[k], b[k + 1], b[k + 2]], shade[0], shade[1]) : [b[k], b[k + 1], b[k + 2]]); }
  }
  function propRow(P, keys, y, s, gap, seed, shade) { const r = A.rng(seed); for (let x = -10; x < W + 20; x += gap * (0.7 + r() * 0.6)) prop(P, keys[Math.floor(r() * keys.length)], Math.round(x), Math.round(y + r() * 5), s, shade); }
  // Interior wall from a map wall tile, darker toward the edges.
  function hall(P, key, y1, o) {
    const s = sheet(key); o = o || {};
    for (let y = 0; y < y1; y++) for (let x = 0; x < W; x++) { const i = ((y + (o.dy || 0)) % 192 * 192 + (x % 192)) * 4, v = Math.hypot((x - W / 2) / W, (y - y1 * 0.6) / H) * (o.dark == null ? 1 : o.dark); P.put(x, y, mix([s[i], s[i + 1], s[i + 2]], o.tint || [14, 10, 30], clamp(v + (o.base || 0.12), 0, 0.9))); }
    P.bar(0, y1 - 3, W, 1, "#000000", 0.3); P.bar(0, y1 - 2, W, 2, "#000000", 0.6);
  }
  function pane(P, x, y, w, h, glass) {
    P.fill(rect(x - w - 3, y - 3, w * 2 + 6, h * 2 + 6, 1), "#6e4a2e", { r: 2 });
    P.fill(rect(x - w, y, w * 2, h * 2), glass, { flat: true, e: 0.5, tex: (q, v) => ((q + v) % 22 < 4 ? 0.2 : 0) });
    P.bar(x - 1, y, 2, h * 2, "#6e4a2e"); P.bar(x - w, y + h - 1, w * 2, 2, "#6e4a2e"); P.fill(rect(x - w - 5, y + h * 2 + 2, w * 2 + 10, 3), "#8a5c34", { r: 2 });
  }
  function light(P, x, y, r, c, a) { P.glow(x, y, r, c, a); P.glow(x, y, r * 0.55, c, a * 0.7); }
  function torchAt(P, x, y) { P.fill(cap(x, y + 8, x, y + 18, 2.2, 1.4), "#7b5230", { r: 2 }); P.fill(rect(x - 5, y + 5, 10, 4, 1), "#5a5664", { r: 2 }); A.tiles.flameAt(P, x, y, 1.2); light(P, x, y, 58, "#ffb050", 0.26); }
  function vignette(P, a) { for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const q = Math.hypot((x - W / 2) / (W * 0.62), (y - H * 0.52) / (H * 0.72)); if (q > 0.72) P.tint(x, y, [12, 8, 28], clamp((q - 0.72) * a, 0, 0.6)); } }
  function beam(P, x, w, a, c) { for (let y = 0; y < H * 0.86; y++) for (let i = 0; i < w + y * 0.24; i++) P.tint(x - y * 0.36 + i, y, rgbOf(c), a * (1 - y / H)); }
  function fog(P, c, y0, a) { const k = rgbOf(c); for (let y = y0 - 16; y < y0 + 16; y++) for (let x = 0; x < W; x++) P.tint(x, y, k, a * clamp(1 - Math.abs(y - y0) / 16, 0, 1) * (0.5 + A.noise(x, y * 3, 48, 71) * 0.8)); }

  const DAY = ["#3f86d0", "#74b4e8", "#bfe2f4", "#e8f4ee"];
  const SCENES = {
    grassland: ["Grassland", (P) => { sky(P, DAY); clouds(P, "#ffffff", 3, 7, 22, 84); ridge(P, "#7fa8cc", 112, { seed: 2, jag: 76, amp: 44, roll: 8, bump: 2, snow: 9 }); ridge(P, "#6faa7c", 120, { seed: 5, roll: 11, bump: 2 }); ridge(P, "#5a9a50", 129, { seed: 8, roll: 6, bump: 3 }); ground(P, HZ, "flowers", "#8cc27c"); propRow(P, ["tree", "bush", "tree"], HZ + 12, 1, 62, 4, ["#8cc27c", 0.18]); }],
    forest: ["Forest", (P) => { sky(P, ["#2c5a50", "#4f8c62", "#a6cc80", "#dcecA8".toLowerCase()]); propRow(P, ["forest"], HZ + 4, 1, 30, 2, ["#9cc88a", 0.55]); propRow(P, ["pine", "tree"], HZ + 10, 2, 46, 5, ["#4f8a5c", 0.42]); ground(P, HZ + 2, "forest_floor", "#7fae62", 0.6); propRow(P, ["tree", "pine", "tree"], HZ + 26, 2, 96, 9, ["#183c30", 0.2]); propRow(P, ["fern", "bush", "bush_flower"], HZ + 30, 1, 58, 12); for (const x of [120, 210, 330]) beam(P, x, 16, 0.2, "#f8ffc0"); vignette(P, 1); }],
    mountain: ["Mountain Pass", (P) => { sky(P, ["#3c6cb4", "#7aa8dc", "#d4e4ee", "#f0e8dc"]); clouds(P, "#f4f8ff", 8, 6, 30, 96); ridge(P, "#7f90b4", 104, { seed: 3, jag: 92, amp: 70, bump: 3, snow: 20 }); ridge(P, "#8a7f8c", 118, { seed: 6, jag: 60, amp: 34, bump: 3 }); ridge(P, "#96785c", 130, { seed: 9, roll: 6, bump: 5 }); ground(P, HZ, "gravel", "#b0a090"); propRow(P, ["rock", "pine", "rock_moss"], HZ + 14, 1, 70, 6); }],
    desert: ["Desert", (P) => { sky(P, ["#3c94cc", "#8cc8dc", "#f4dca4", "#fbe8bc"]); P.fill(circ(318, 54, 13), "#fff6cc", { flat: true, t: 0.2, e: 0 }); P.glow(318, 54, 54, "#fff0b0", 0.4); ridge(P, "#d0986c", 116, { seed: 4, jag: 128, amp: 34, bump: 2, t: 0.6 }); ridge(P, "#e0b06c", 124, { seed: 7, roll: 12, t: 0.6 }); ground(P, HZ, "sand", "#f0cc88"); propRow(P, ["cactus", "rock", "cactus", "bones"], HZ + 16, 1, 84, 5); }],
    beach: ["Beach", (P) => { sky(P, ["#2f8cd4", "#6cc0ea", "#c4eaf4", "#f4f4e0"]); clouds(P, "#ffffff", 14, 7, 34, 98); for (let y = HZ - 20; y < HZ + 12; y++) for (let x = 0; x < W; x++) { const d = (y - HZ + 20) / 32; P.put(x, y, tone(ramp("#2f94c4"), 0.46 + d * 0.28 + (A.noise(x, y * 6, 24, 5) > 0.68 ? 0.16 : 0), x, y, 0.6)); } ground(P, HZ + 10, "sand", "#f4e0a8", 0.4); for (let x = 0; x < W; x++) { const y = HZ + 10 + wave(x, 4, 24, 3); P.bar(x, y, 1, 3, "#f4fcff"); P.bar(x, y + 3, 1, 2, "#a8dcdc", 0.6); } prop(P, "palm", 52, HZ + 30, 3); prop(P, "palm", 352, HZ + 24, 2); prop(P, "palm", 392, HZ + 34, 3); for (const [k, x, y] of [["rock_small", 140, 40], ["starfish", 206, 46], ["rock_small", 286, 38], ["log", 246, 34]]) prop(P, k, x, HZ + y, 1); }],
    snow: ["Snowfield", (P) => { sky(P, ["#5a7cb0", "#94b4d8", "#d4e4f0", "#f0f4f8"]); ridge(P, "#8ca4cc", 106, { seed: 5, jag: 84, amp: 60, bump: 2, snow: 30 }); ridge(P, "#c4d6e8", 124, { seed: 8, roll: 9, t: 0.6 }); propRow(P, ["snowtree"], HZ + 8, 1, 30, 3, ["#c4d6ea", 0.3]); ground(P, HZ, "snow", "#dce8f4", 0.5); propRow(P, ["snowtree"], HZ + 24, 2, 128, 8); propRow(P, ["rock_snow", "bush_snow"], HZ + 28, 1, 92, 5); const r = A.rng(9); for (let i = 0; i < 240; i++) P.put(r() * W, r() * H, [255, 255, 255]); }],
    swamp: ["Swamp", (P) => { sky(P, ["#2c3c3c", "#4c6450", "#8a9a68", "#b0b47c"]); propRow(P, ["deadtree", "willow"], HZ + 8, 2, 52, 4, ["#7c8c60", 0.5]); ground(P, HZ, "swamp", "#8a9a68", 0.7); propRow(P, ["willow", "deadtree", "willow"], HZ + 24, 2, 118, 11, ["#24342c", 0.24]); propRow(P, ["reeds", "fern"], HZ + 28, 1, 48, 6); fog(P, "#c0c890", HZ + 6, 0.44); fog(P, "#c0c890", HZ + 52, 0.2); vignette(P, 1.1); }],
    cave: ["Cave", (P) => { hall(P, "cavewall", HZ + 8, { base: 0.2, dark: 1.2 }); const r = A.rng(5); for (let x = 0; x < W; x += 14 + r() * 26) { const l = 14 + r() * 34; P.fill(poly([[x - 7, -2], [x + 7, -2], [x + 1, l]], 1), "#4c4460", { r: 6, t: -0.12 }); } ground(P, HZ + 4, "cavefloor", "#2c2440", 0.8); propRow(P, ["stalagmite", "rock", "crystals", "stalagmite"], HZ + 22, 1, 58, 7); light(P, 96, 96, 80, "#a888ff", 0.18); light(P, 300, 80, 90, "#68b8ff", 0.16); vignette(P, 1.3); }],
    crystal: ["Crystal Cavern", (P) => { hall(P, "cavewall", HZ + 8, { base: 0.26, tint: [28, 16, 66], dark: 1.1 }); propRow(P, ["crystals", "crystals_green"], HZ + 10, 2, 74, 3, ["#38206c", 0.3]); ground(P, HZ + 4, "crystalfloor", "#38206c", 0.7); propRow(P, ["crystals", "crystals_red", "crystals"], HZ + 28, 1, 72, 8); for (const [x, y, c] of [[70, 90, "#c088ff"], [210, 70, "#78c8ff"], [340, 96, "#ff90d8"]]) light(P, x, y, 84, c, 0.24); vignette(P, 1); }],
    dungeon: ["Dungeon", (P) => { hall(P, "wall_dungeon", HZ + 6, { base: 0.1, dark: 1.2 }); for (const x of [34, 142, 266, 374]) { P.fill(rect(x - 13, 0, 26, HZ + 8, 1), "#6c7086", { r: 7, tex: (q, y) => (y % 24 === 0 ? -0.2 : 0) }); P.fill(rect(x - 17, HZ - 6, 34, 14, 2), "#7c8096", { r: 4 }); } ground(P, HZ + 5, "dungeonfloor", "#1c1a30", 0.8); torchAt(P, 88, 62); torchAt(P, 204, 62); torchAt(P, 320, 62); propRow(P, ["barrel", "crate", "bones"], HZ + 18, 1, 150, 5); vignette(P, 1.3); }],
    castle: ["Castle Hall", (P) => { hall(P, "wall_castle", HZ + 6, { base: 0.04, dark: 0.8 }); for (const x of [88, 204, 320]) { P.fill(uni(circ(x, 44, 17), rect(x - 17, 44, 34, 48)), "#c8b87c", { r: 3 }); P.fill(uni(circ(x, 44, 14), rect(x - 14, 44, 28, 45)), "#8cc4ec", { flat: true, tex: (q, y) => (Math.floor(q - x + 14) % 9 === 0 || Math.floor(y) % 12 === 0 ? -0.4 : hash(Math.floor((q - x + 14) / 9), Math.floor(y / 12), 6) * 0.34 - 0.1) }); beam(P, x - 8, 20, 0.16, "#fff4c8"); } for (const x of [30, 146, 262, 378]) { P.fill(rect(x - 11, 0, 22, HZ + 6), "#a8acc0", { r: 6 }); P.fill(poly([[x - 8, 20], [x + 8, 20], [x + 8, 74], [x, 66], [x - 8, 74]]), "#a02c40", { r: 4 }); P.fill(poly([[x, 34], [x + 4, 42], [x, 50], [x - 4, 42]]), "#f0c850", { r: 2 }); } ground(P, HZ + 5, "marble", "#5c5c80", 0.6); floor2(P, HZ + 5, 58, "carpet"); vignette(P, 0.9); }],
    ruins: ["Ancient Ruins", (P) => { sky(P, ["#6c5c9c", "#c07c94", "#f0b07c", "#f8dca0"]); clouds(P, "#f8c8a8", 6, 5, 40, 90); ridge(P, "#8a6c88", 116, { seed: 5, jag: 90, amp: 30, roll: 6 }); ground(P, HZ, "sandstonefloor", "#e0b084", 0.6); propRow(P, ["pillar", "pillar_broken", "pillar", "statue"], HZ + 16, 2, 84, 7, ["#c07c74", 0.2]); propRow(P, ["pillar_broken", "bush", "rock_moss"], HZ + 26, 1, 92, 3); }],
    volcano: ["Volcano", (P) => { sky(P, ["#1c1020", "#4a1824", "#a83420", "#f07c2c"]); ridge(P, "#4c2430", 100, { seed: 6, jag: 150, amp: 76, bump: 4 }); for (const x of [96, 246]) for (let y = 42; y < HZ; y++) P.bar(x + wave(y, 6, 24, 8), y, 2, 1, y % 3 ? "#ff8a2c" : "#ffd060"); ridge(P, "#38202c", 126, { seed: 9, roll: 8, bump: 5 }); ground(P, HZ, "lava", "#7c2c1c", 0.6); propRow(P, ["lava_rock", "rock", "lava_rock"], HZ + 20, 1, 60, 6); const r = A.rng(4); for (let i = 0; i < 90; i++) P.bar(r() * W, r() * HZ * 1.3, 1, 1, r() < 0.5 ? "#ffb040" : "#ff6a28"); light(P, 204, HZ + 10, 170, "#ff7028", 0.2); vignette(P, 1.1); }],
    town: ["Town Street", (P) => { sky(P, DAY); clouds(P, "#ffffff", 11, 5, 18, 60); const kinds = [["wall_plaster", "roof_red"], ["wall_brick", "roof_blue"], ["wall_plaster", "roof_green"], ["wall_stone", "roof_slate"]]; for (let i = 0; i < 5; i++) { const x0 = i * 88 - 16, [w, r] = kinds[i % 4], a = sheet(w), b = sheet(r), top = 26 + (i * 17) % 22; for (let y = top; y < HZ + 5; y++) for (let x = 0; x < 82; x++) { const roofed = y < top + 42, inset = roofed ? Math.max(0, (top + 14 - y) * 0.9) : 5; if (x < inset || x > 82 - inset) continue; const k = ((y % 192) * 192 + ((x + 48) % 96)) * 4, c = roofed ? b : a; P.put(x0 + x, y, mix([c[k], c[k + 1], c[k + 2]], [20, 16, 40], y > top + 42 && y < top + 48 ? 0.4 : 0.04)); } const dx = x0 + (i % 2 ? 22 : 58), wx = x0 + (i % 2 ? 56 : 24); P.fill(uni(circ(dx, HZ - 24, 9), rect(dx - 9, HZ - 24, 18, 30)), "#8a5c34", { r: 2, tex: (q) => (Math.floor(q - dx + 9) % 5 === 0 ? -0.2 : 0) }); P.put(dx + 5, HZ - 10, [240, 200, 80]); P.put(dx + 5, HZ - 9, [240, 200, 80]); pane(P, wx, HZ - 34, 9, 11, i % 3 ? "#8cc8e8" : "#ffd772"); } ground(P, HZ + 4, "cobblestone", "#b0a8a0", 0.5); propRow(P, ["barrel", "lamp_post", "flowerpot", "crate"], HZ + 18, 1, 90, 6); }],
    interior: ["House Interior", (P) => { hall(P, "wall_plaster", HZ + 4, { base: 0, dark: 0.7, tint: [60, 30, 20] }); pane(P, 72, 46, 17, 20, "#8cc8f0"); pane(P, 336, 46, 17, 20, "#8cc8f0"); prop(P, "fireplace", 204, HZ + 6, 2); ground(P, HZ + 3, "woodfloor", "#7c4c2c", 0.4); for (const [k, x] of [["bookshelf", 24], ["bookshelf", 72], ["clock", 118], ["flowerpot", 290], ["barrel", 334], ["barrel", 372], ["pot", 400]]) prop(P, k, x, HZ + 9, 1); light(P, 204, 104, 110, "#ffb050", 0.24); vignette(P, 1); }],
    ocean: ["Open Sea", (P) => { sky(P, DAY); clouds(P, "#ffffff", 21, 8, 30, 104); for (let y = HZ - 14; y < H; y++) { const d = (y - HZ + 14) / (H - HZ + 14); for (let x = 0; x < W; x++) { const v = A.noise(x * (0.8 - d * 0.4), y * (6 - 3 * d), 12, 5) * 0.7 + A.noise(x, y * 3, 48, 6) * 0.3; P.put(x, y, tone(ramp("#2c74b4"), 0.42 + (1 - d) * 0.24 + (v > 0.7 ? 0.24 : v > 0.58 ? 0.08 : 0), x, y, 0.5)); } } ground(P, 186, "bridge", "#8a5c34", 0.2); P.bar(0, 183, W, 4, "#7b5230"); P.bar(0, 183, W, 1, "#c8905c"); for (let x = 10; x < W; x += 58) P.fill(rect(x, 160, 8, 28, 1), "#8a5c34", { r: 3 }); P.fill(rect(-4, 160, W + 8, 5, 1), "#a5753f", { r: 2 }); }],
    sky: ["Above the Clouds", (P) => { sky(P, ["#2c5cb4", "#5c94dc", "#a8d0f4", "#f8e8d8"], { h: H }); clouds(P, "#ffffff", 5, 12, 60, 128); ridge(P, "#c4d8f4", 128, { seed: 7, roll: 10, bump: 6, t: 0.62 }); ground(P, HZ + 6, "cloud", "#e4ecf8", 0.4); for (const x of [60, 210, 340]) beam(P, x, 26, 0.18, "#fff8d8"); }],
    night: ["Moonlit Field", (P) => { sky(P, ["#0c1034", "#1c2860", "#3c5090", "#6c7cb0"]); const r = A.rng(31); for (let i = 0; i < 150; i++) P.put(r() * W, r() * HZ * 0.9, r() < 0.3 ? [255, 244, 200] : [190, 206, 255]); P.fill(circ(312, 60, 17), "#f4f0d8", { r: 14, e: 0, tex: (x, y) => (A.noise(x, y, 6, 4) - 0.5) * 0.16 }); P.glow(312, 60, 60, "#d8e0ff", 0.3); ridge(P, "#30406c", 112, { seed: 2, jag: 76, amp: 40, roll: 8 }); ridge(P, "#284860", 124, { seed: 5, roll: 10 }); ground(P, HZ, "grass", "#34506c", 0.8); propRow(P, ["tree", "pine", "bush"], HZ + 16, 1, 56, 4); for (let y = HZ - 20; y < H; y++) for (let x = 0; x < W; x++) P.tint(x, y, [18, 26, 74], 0.46); for (let i = 0; i < 26; i++) { const x = r() * W, y = HZ + r() * 60; P.put(x, y, [230, 255, 150]); P.glow(x, y, 5, "#d8ff90", 0.4); } }],
    abyss: ["Dark Abyss", (P) => { sky(P, ["#08061a", "#1c0c3c", "#4c1c6c", "#8c3c94"], { h: H * 0.7 }); const r = A.rng(12); for (let i = 0; i < 90; i++) P.put(r() * W, r() * HZ, [200, 160, 255]); for (let y = 0; y < HZ + 10; y++) for (let x = 0; x < W; x++) { const a = Math.atan2((y - 64) * 1.6, x - 204), d = Math.hypot((y - 64) * 1.6, x - 204), v = Math.sin(a * 3 + d * 0.06); if (v > 0.55 && d > 26) P.tint(x, y, [190, 90, 230], (v - 0.55) * clamp(1 - d / 210, 0, 1) * 1.4); } P.fill(ell(204, 64, 27, 17), "#05030f", { flat: true, t: -0.3, e: 0 }); P.glow(204, 64, 56, "#d080ff", 0.3); ground(P, HZ + 4, "runefloor", "#3c1458", 0.8); propRow(P, ["pillar_broken", "crystals_red", "pillar"], HZ + 20, 1, 78, 5, ["#3c1458", 0.3]); vignette(P, 1.3); }],
  };
  // A strip of another ground laid down the middle (carpets).
  function floor2(P, y0, half, key) { const s = sheet(key); for (let y = y0; y < H; y++) { const z = 74 / (y - y0 + 9), w = half / z / 1.1; for (let x = Math.ceil(W / 2 - w); x < W / 2 + w; x++) { const u = (x - W / 2) * z * 1.1, i = (A.wrap(Math.floor(z * 150), 192) * 192 + A.wrap(Math.floor(u), 192)) * 4; P.put(x, y, Math.abs(u) > half - 5 ? rgbOf("#e0b048") : mix([s[i], s[i + 1], s[i + 2]], [40, 20, 50], clamp(1 - (y - y0) / 60, 0, 0.5))); } } }

  function cropped(P, y0, h) {
    const Q = A.pen(W, h);
    Q.d.set(P.d.subarray(y0 * W * 4, (y0 + h) * W * 4));
    return Q;
  }

  // The title screen: sunrise over a layered valley with a castle.
  function title() {
    const P = A.pen(W, H); sky(P, ["#241c54", "#5c3c84", "#c8648c", "#f8a878", "#fcdc9c"], { h: 212 });
    const r = A.rng(77); for (let i = 0; i < 80; i++) P.put(r() * W, r() * 110, [255, 240, 220]);
    P.fill(circ(276, 184, 26), "#fff2c0", { flat: true, t: 0.16, e: 0 }); P.glow(276, 184, 110, "#ffd890", 0.42); clouds(P, "#f8b0a0", 9, 7, 96, 166);
    ridge(P, "#8a5c90", 196, { seed: 3, jag: 92, amp: 58, bump: 2, to: H, t: 0.6 }); ridge(P, "#6c4c80", 208, { seed: 6, jag: 62, amp: 34, bump: 2, to: H });
    const c = "#4a3868", tw = (x, y, a, b) => { P.fill(rect(x - a, y, a * 2, b), c, { r: 5, k: 0.7 }); for (let i = -a; i < a; i += 5) P.bar(x + i, y - 3, 3, 3, c); P.bar(x - 1, y + 9, 2, 5, "#ffd070"); };
    tw(110, 180, 26, 50); tw(84, 162, 8, 68); tw(136, 164, 8, 66); tw(110, 146, 10, 84); for (const [x, y, a] of [[84, 159, 10], [136, 161, 10], [110, 143, 12]]) { P.fill(poly([[x - a, y], [x, y - a * 2.1], [x + a, y]]), "#8a3458", { r: 5 }); P.fill(poly([[x, y - a * 2.1], [x + 8, y - a * 2.1 - 3], [x, y - a * 2.1 - 6]]), "#f0c050", { r: 2, e: 0 }); }
    P.glow(110, 170, 40, "#ffc070", 0.12); ridge(P, "#3f4470", 228, { seed: 9, roll: 12, bump: 4, to: H }); propRow(P, ["forest"], 246, 1, 27, 4, ["#343a64", 0.7]); ridge(P, "#2c4058", 248, { seed: 12, roll: 9, bump: 3, to: H }); propRow(P, ["pine", "tree", "pine"], 274, 1, 30, 7, ["#22304c", 0.6]); ridge(P, "#1c2c3c", 276, { seed: 15, roll: 7, bump: 4, to: H });
    propRow(P, ["pine"], 312, 2, 70, 15, ["#141c30", 0.72]); return cropped(P, TOP, H - TOP);
  }

  /* Ground under the party -> the scene to show when a map names none. */
  const BY_GROUND = [
    [/^(cave|mushroom)/, "cave"], [/^crystalfloor/, "crystal"], [/^(lava|ash|wall_hell)/, "volcano"], [/^(snow|ice)/, "snow"], [/^(swamp|mud|poison)/, "swamp"], [/^(shallows|waterlily)/, "beach"], [/^sand$/, "desert"], [/^sandstone/, "ruins"],
    [/^(dungeon|rune|stonefloor|metalfloor)/, "dungeon"], [/^(marble|carpet|checkered|mosaic)/, "castle"], [/^(woodfloor|darkwood|parquet|rug)/, "interior"], [/^(cobble|brickfloor|terracotta|flagstone)/, "town"], [/^bridge/, "beach"], [/^(tallgrass|forest_floor|grass_lush|grass_autumn|magic)/, "forest"], [/^gravel/, "mountain"], [/^cloud/, "sky"],
  ];
  function sceneFor(art) { for (const [re, k] of BY_GROUND) if (re.test(art || "")) return k; return "grassland"; }
  function backdrop(key) { const s = SCENES[key]; if (!s) return null; const P = A.pen(W, H); s[1](P); return cropped(P, TOP, H - TOP); }

  // js/art-monsters.js paints with the same brushes and adds its own monsters.
  const brush = { skinTex, fur, bands, eye, glowEye, teeth, claw, blend, INK };
  function add(painters, names) { Object.assign(MON, painters); Object.assign(LABELS, names); MORE.push(...Object.keys(painters)); }
  A.battlers = { KINDS, MORE, label, monster, add, brush, FIT, SIZES, SCENES, backdrop, sceneFor, title, W, H };
})();
