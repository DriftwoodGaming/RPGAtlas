/* RPGAtlas — js/art-people.js
   Walking characters, portraits, animals and animated map objects.

   Every person is one figure described by a handful of choices (art style, body,
   hair, outfit, accessories, colours). The same description draws the 48 px
   walking sprite from eight sides and the 96 px dialogue portrait, so a character
   made in the Character Generator gets a matching face for free.
   GPL-3.0-or-later (see LICENSE). */
"use strict";

(() => {
  const A = AtlasArt;
  const { clamp, lerp, ramp, hash, mix, rgbOf, ell, circ, rect, cap, poly, uni, melt, cut, curve } = A;
  const S = 48, INK = [22, 14, 38];
  const hexOf = (c) => "#" + rgbOf(c).map((v) => Math.round(clamp(v, 0, 255)).toString(16).padStart(2, "0")).join("");
  const blend = (a, b, t) => hexOf(mix(a, b, t));

  // ---------- proportions ----------
  /* hy/hx/hh head centre and radii · neck/by torso top and bottom · leg sole line
     sh/wa/hip half widths · lw/aw limb thickness · eye [w, h] in px */
  const BUILD = {
    classic: { hy: 16.6, hx: 8.2, hh: 8.1, neck: 24, by: 33.8, leg: 45.6, sh: 6.2, wa: 5, hip: 5.4, lw: 2.7, aw: 2.2, eye: [2, 3] },
    chibi: { hy: 18.5, hx: 11, hh: 10, neck: 27.5, by: 36, leg: 45.6, sh: 5.6, wa: 5, hip: 5.6, lw: 2.8, aw: 2.2, eye: [3, 4] },
    heroic: { hy: 12, hx: 6, hh: 6.4, neck: 18, by: 31, leg: 45.8, sh: 7.4, wa: 5, hip: 5.2, lw: 2.7, aw: 2.4, eye: [2, 2] },
    storybook: { hy: 15, hx: 8.2, hh: 7.8, neck: 22, by: 33, leg: 45.6, sh: 5.2, wa: 4, hip: 5.2, lw: 2.2, aw: 1.8, eye: [2, 4] },
  };
  function buildOf(p) {
    const b = Object.assign({}, BUILD[p.artStyle] || BUILD.classic);
    if (p.bodyType === "slim") { b.sh *= 0.87; b.wa *= 0.82; b.hip *= 0.9; b.lw *= 0.9; b.aw *= 0.9; }
    if (p.bodyType === "broad") { b.sh *= 1.22; b.wa *= 1.32; b.hip *= 1.2; b.lw *= 1.12; b.aw *= 1.22; }
    if (p.bodyType === "compact") { b.hy += 5; b.neck += 5; b.by += 3; }
    return b;
  }

  // ---------- hair ----------
  /* H describes a head to put hair on: cx, hy, hx, hh, turn (0 facing you … -1
     full side, looking left), back (true = seen from behind), u (scale), sway. */
  function strands(H, seed) {
    return (x, y) => {
      const a = Math.atan2(x - H.cx, H.hy + H.hh * 1.4 - y) * (H.u > 2 ? 24 : 11), i = Math.floor(a), j = Math.floor(a / 3);
      const band = Math.abs((y - (H.hy - H.hh * 0.5)) / H.hh + Math.abs(x - H.cx) / H.hx * 0.16);
      // The shine falls in patches on the lit side; one unbroken arc reads as a headband.
      const lit = hash(j, 2, seed) > 0.3 && x - H.cx < H.hx * 0.5, shine = lit ? 0.04 + 0.17 * hash(i, 1, seed) : 0;
      return (hash(i, 0, seed) - 0.5) * (H.u > 2 ? 0.11 : 0.15) + (hash(j, 0, seed) - 0.5) * 0.1 + (band < shine ? 0.16 : 0) - (hash(i, 3, seed) < 0.16 ? 0.12 : 0);
    };
  }
  // Hair that hangs: strands run down it instead of out from the crown.
  function hanging(H, x0, seed) {
    return (x, y) => { const i = Math.floor((x - x0) / (1.3 * H.u) + Math.sin((y - H.hy) / (4.5 * H.u)) * 0.5); return (hash(i, 0, seed) - 0.5) * 0.15; };
  }
  const FRINGE = {
    short: (q) => 0.1 + 0.14 * Math.abs(((q * 2.4 + 9) % 1) - 0.5), spiky: (q) => 0.02 + 0.5 * Math.abs(((q * 1.7 + 9.2) % 1) - 0.5),
    bob: () => 0.16, long: (q) => 0.32 * Math.abs(q + 0.15) - 0.12, swept: (q) => 0.02 + 0.3 * clamp(q + 0.5, 0, 1),
    curly: (q) => 0.08 + 0.12 * Math.sin(q * 9), ponytail: (q) => 0.24 * Math.abs(q - 0.25) - 0.06, twintails: (q) => 0.12 + 0.16 * Math.abs(((q * 2 + 9) % 1) - 0.5),
    braids: (q) => 0.26 * Math.abs(q) - 0.08, bun: (q) => 0.2 * Math.abs(q + 0.2) - 0.08, afro: () => -0.12,
  };
  FRINGE.pixie = FRINGE.swept;
  // Where the face shows through the hair.
  function faceGap(H, style) {
    const f = FRINGE[style] || FRINGE.short, k = H.turn, side = style === "bob" || style === "long" ? 0.7 : 0.8;
    return (x, y) => {
      if (H.back) return false;
      const q = (x + 0.5 - H.cx - k * H.hx * 0.42) / H.hx, v = (y + 0.5 - H.hy) / H.hh;
      if (v < f(q)) return false;
      const left = k < 0 ? -9 : -side, right = lerp(side, 0.34, -k);
      return q > left && q < right;
    };
  }
  const capShape = (H, grow) => { const g = (grow || 1.4) * H.u; return ell(H.cx - H.turn * 0.5 * H.u, H.hy - 0.7 * H.u, H.hx + g, H.hh + g * 0.9); };

  function hairCap(P, p, H, style, grow) {
    const gap = faceGap(H, style), low = H.hy + H.hh * (style === "bob" ? 0.98 : style === "long" || style === "braids" ? 0.85 : H.back ? 0.96 : 0.42);
    // From behind, short hair runs down to a point in the neck.
    const nape = (x) => (H.back && style !== "bob" ? Math.abs(x + 0.5 - H.cx) * 0.42 : 0);
    P.fill(capShape(H, grow), p.hair, { r: H.hx * 0.9, tex: strands(H, 3), e: 0.45, clip: (x, y) => !gap(x, y) && y < low - nape(x) + (style === "bob" ? 0 : Math.sin(x * 1.9) * 0.8 * H.u) });
    if (H.back && NAPE[style]) for (const [q, v, len] of [[-0.66, 0.1, 0.5], [0.68, 0.12, 0.46], [-0.24, 0.32, 0.56], [0.3, 0.28, 0.66]]) {
      const x = H.cx + q * H.hx, y = H.hy + v * H.hh;
      P.fill(curve(x, y - H.hh * 0.4, x + q * 1.4 * H.u, y, x - q * 1.8 * H.u, y + len * H.hh, H.hx * 0.36, 0.6 * H.u), p.hair, { r: 3.4 * H.u, e: 0.24, t: q > 0.2 ? -0.09 : -0.02, clip: (q2, v2) => v2 > y - H.hh * 0.1 });
    }
  }
  const NAPE = { short: 1, spiky: 1, swept: 1, pixie: 1 };
  // Hair hanging behind the body (drawn before it, or after it from behind).
  function hairBehind(P, p, H, style, to) {
    const u = H.u, o = { r: 4 * u, tex: strands(H, 5) }, away = -H.turn, sw = (H.sway || 0) * u;
    if (style === "long") {
      const w = H.hx * lerp(1, 0.6, away), x = H.cx + away * H.hx * 0.55, top = H.hy - 0.4 * H.hh;
      // From behind the locks grow out of the crown at uneven heights, so no seam shows.
      const below = (a, y) => !H.back || y > H.hy + H.hh * (0.05 + 0.5 * hash(Math.floor(a / u / 1.5), 4, 5));
      if (!H.back) P.fill(ell(x, H.hy + 1 * u, w, H.hh), p.hair, o);
      else P.fill(poly([[x - w * 0.86, top], [x + w * 0.86, top], [x + w * 0.62 + sw, to + 4.5 * u], [x + sw, to + 6.5 * u], [x - w * 0.62 + sw, to + 4.5 * u]], 1 * u), p.hair, { r: 4 * u, t: -0.06, e: 0.3, clip: below });
      // Five locks, the outer ones shorter and further back, each ending in a point.
      for (const [q, len] of [[-0.78, 6], [0.78, 6.4], [-0.4, 8.6], [0.42, 8], [0, 9.8]]) {
        const lx = x + q * w, down = to + len * u;
        P.fill(curve(lx, top, lx + q * 1.6 * u, lerp(top, down, 0.6), lx - q * 1.4 * u + sw, down, w * 0.36, 0.5 * u), p.hair, { r: 2.6 * u, e: 0.4, t: Math.abs(q) > 0.6 ? -0.05 : 0, tex: hanging(H, lx, 5), clip: below });
      }
    } else if (style === "ponytail") {
      const x = H.cx + (away ? away * H.hx * 1.05 : H.back ? 0 : H.hx * 0.7), y = H.hy - H.hh * 0.55;
      P.fill(curve(x, y, x + (away ? away * 6 : H.back ? 0 : 5) * u + sw, y + 2 * u, x + (away ? away * 4 : H.back ? 0 : 4) * u + sw * 1.5, to + 7 * u, 3 * u, 1 * u), p.hair, o);
      P.fill(circ(x, y, 1.7 * u), p.accent, { r: 2 * u });
    }
  }
  const hairSides = (P, p, H, style, to) => {
    const u = H.u, away = -H.turn, sw = (H.sway || 0) * u;
    if (style === "long" && !H.back) {
      for (const s of away > 0.75 ? [0.62] : [-1, 1]) {
        const x = H.cx + s * H.hx * 0.88 + away * 1.4 * u;
        P.fill(curve(x, H.hy, x + s * 1.2 * u, to, x - s * 1.6 * u + sw, to + (away > 0.75 ? 8.5 : 6.5) * u, (away > 0.75 ? 3 : 2.1) * u, 0.6 * u), p.hair, { r: 2.4 * u, e: 0.4, tex: hanging(H, x, 6) });
      }
    }
    if (style === "twintails" || style === "braids") {
      const sides = away > 0.75 ? [0.35] : [-1, 1];
      for (const s of sides) {
        const x = H.cx + s * H.hx * lerp(1, 0.8, away) + away * 2 * u, y = H.hy + (style === "braids" ? 3 : -2) * u;
        if (style === "twintails") {
          P.fill(curve(x, y, x + s * 6 * u + sw, y + 3 * u, x + s * 3.5 * u + sw, to + 8 * u, 3 * u, 0.9 * u), p.hair, { r: 3 * u, tex: strands(H, 6) });
          P.fill(circ(x, y, 1.7 * u), p.accent, { r: 2 * u });
        } else {
          for (let i = 0; i < 5; i++) P.fill(ell(x + sw * i * 0.2, y + (2 + i * 3) * u, 2.3 * u, 2 * u, i % 2 ? 0.5 : -0.5), p.hair, { r: 2.2 * u });
          P.fill(circ(x + sw, y + 17 * u, 1.4 * u), p.accent, { r: 2 * u });
        }
      }
    }
  };
  function hairTop(P, p, H, style) {
    const u = H.u, { cx, hy, hx, hh } = H, away = -H.turn, o = { r: 4 * u, tex: strands(H, 4), e: 0.4 };
    if (style === "bald") return;
    if (style === "mohawk") {
      P.fill(capShape(H, 0.3), p.hair, { r: hx, a: 0.35, e: 0, clip: (x, y) => y < hy - hh * 0.05 && !faceGap(H, "short")(x, y) });
      const w = lerp(2.2, hx * 0.95 / u, away) * u;
      for (let i = 0; i < 5; i++) { const q = i / 4 - 0.5, x = cx + q * 2 * w * (away || 0.6); P.fill(poly([[x - 2.2 * u, hy - hh * 0.6], [x - 0.5 * u + away * 2 * u, hy - hh * 1.62 + Math.abs(q) * 3 * u], [x + 2.4 * u, hy - hh * 0.6]], 0.5 * u), p.hair, o); }
      if (H.back) P.fill(cap(cx, hy - hh, cx, hy + hh * 0.5, 2 * u, 1 * u), p.hair, o);
      return;
    }
    if (style === "afro" || style === "curly") {
      const big = style === "afro", n = big ? 15 : 12, gap = faceGap(H, style), curls = [capShape(H, big ? 3.2 : 1)], size = big ? 4.6 : 3;
      for (let i = 0; i < n; i++) {
        const a = Math.PI * (big ? 1.52 : 1.44) * (i / (n - 1) - 0.5) - Math.PI / 2, q = big ? 1.2 : 1.02 + hash(i, 1, 21) * 0.1;
        curls.push(circ(cx + away * u + Math.cos(a) * hx * q, hy - 0.5 * u + Math.sin(a) * hh * q, size * u * (0.86 + hash(i, 2, 21) * 0.3)));
      }
      const curl = (x, y) => { const c = A.cells(x / u * 1.5 + 40, y / u * 1.5 + 40, 6, 23, 0.8); return -(c.dx + c.dy * 1.3) / 22 - (c.f2 - c.f1 < 1 ? 0.12 : 0) + 0.03; };
      P.fill(uni(...curls), p.hair, { r: 6 * u, k: 0.85, tex: curl, clip: (x, y) => !gap(x, y) && y < hy + hh * (H.back ? 0.95 : 0.66) });
      return;
    }
    hairCap(P, p, H, style);
    if (style === "spiky") {
      const pts = away > 0.75 ? [[-0.7, -1.02, 0.3], [-0.2, -1.42, 0.5], [0.45, -1.36, 0.9], [1.05, -0.96, 1.5], [1.38, -0.3, 2]] : [[-1.32, -0.34, -1.2], [-1.12, -1, -0.8], [-0.5, -1.42, -0.3], [0.16, -1.52, 0.2], [0.78, -1.28, 0.6], [1.26, -0.72, 1]];
      for (const [q, v] of pts) { const px = -v, m = Math.hypot(q, v) || 1; P.fill(poly([[cx + (q / m) * hx * 0.8 + px * 2.6 * u, hy + (v / m) * hh * 0.8 + q * 2.6 * u], [cx + q * hx, hy + v * hh], [cx + (q / m) * hx * 0.8 - px * 2.6 * u, hy + (v / m) * hh * 0.8 - q * 2.6 * u]], 0.4 * u), p.hair, { r: 3 * u, e: 0.3, clip: (x, y) => !faceGap(H, style)(x, y) }); }
    } else if (style === "short" || style === "swept" || style === "pixie") {
      P.fill(curve(cx - 1 * u, hy - hh * 0.95, cx + 3 * u, hy - hh * 1.42, cx + 6 * u, hy - hh * 1.02, 2 * u, 0.6 * u), p.hair, o);
      if (style === "swept" && !H.back) P.fill(curve(cx + 3 * u, hy - hh * 0.95, cx - 4 * u + H.turn * 3 * u, hy - hh * 0.72, cx - hx * 0.86 + H.turn * u, hy + hh * 0.12, 3 * u, 0.8 * u), p.hair, o);
    } else if (style === "bun") {
      P.fill(circ(cx + away * 4 * u, hy - hh * 1.2, 3.8 * u), p.hair, { r: 4 * u, tex: strands(H, 7) });
      P.fill(cap(cx + away * 4 * u - 2.4 * u, hy - hh * 0.92, cx + away * 4 * u + 2.4 * u, hy - hh * 0.92, 0.9 * u), p.accent, { r: 1.6 * u });
    }
  }

  // ---------- headwear (hair styles that cover the head) ----------
  const HEADWEAR = {
    hat(P, p, H) {
      const { cx, hy, hx, hh, u } = H, y = hy - hh * 0.42;
      P.fill(melt(2 * u, ell(cx, y - 4 * u, hx * 0.86, hh * 0.72), rect(cx - hx * 0.86, y - 4 * u, hx * 1.72, 4 * u)), p.hat, { r: 5 * u });
      P.fill(rect(cx - hx * 0.9, y - 2.4 * u, hx * 1.8, 2.6 * u, 0.6 * u), p.accent, { r: 2 * u, e: 0.3 });
      P.fill(ell(cx + H.turn * 2 * u, y + 0.6 * u, hx + 4.4 * u, 2.7 * u), p.hat, { r: 2.4 * u, t: 0.05 });
      if (!H.back) P.fill(curve(cx + hx * 0.8, y - 2 * u, cx + hx * 1.3, y - 7 * u, cx + hx * 1.05 + 2 * u, y - 10 * u, 1.3 * u, 0.5 * u), "#e8e4dc", { r: 1.4 * u });
    },
    wizard(P, p, H) {
      const { cx, hy, hx, hh, u } = H, y = hy - hh * 0.52, tip = Math.max(1.6, y - 16 * u);
      P.fill(curve(cx, y, cx - 1 * u, lerp(y, tip, 0.6), cx + 5.5 * u, tip, hx * 0.92, 0.8 * u), p.hat, { r: 6 * u, clip: (x, v) => v < y + 1, tex: (x, v) => (Math.sin(v * 1.3 + x * 0.3) > 0.86 ? -0.14 : 0) });
      P.fill(rect(cx - hx * 0.96, y - 3.4 * u, hx * 1.92, 3 * u, 0.6 * u), p.accent, { r: 2 * u, e: 0.4 });
      P.fill(ell(cx + H.turn * 2 * u, y + 0.4 * u, hx + 5 * u, 2.9 * u), p.hat, { r: 2.4 * u, t: 0.05 });
      if (!H.back) P.fill(circ(cx + H.turn * 5 * u, y - 2 * u, 1.5 * u), "#fff0b0", { r: 2 * u });
    },
    straw(P, p, H) {
      const { cx, hy, hx, hh, u } = H, y = hy - hh * 0.4, weave = (x, v) => ((Math.floor(x / u) + Math.floor(v / u)) % 2 ? 0.05 : -0.06);
      P.fill(ell(cx, y - 3.6 * u, hx * 0.88, hh * 0.72), "#dcb45e", { r: 5 * u, tex: weave });
      P.fill(rect(cx - hx * 0.9, y - 2.4 * u, hx * 1.8, 2.2 * u), p.accent, { r: 2 * u, e: 0.3 });
      P.fill(ell(cx, y + 0.8 * u, hx + 5.6 * u, 3 * u), "#dcb45e", { r: 2.4 * u, tex: weave, t: 0.04 });
    },
    helmet(P, p, H) {
      const { cx, hy, hx, hh, u } = H, k = H.turn;
      P.fill(capShape(H, 1.9), p.hat, { r: hx * 0.8, k: 1.1, clip: (x, y) => { const q = (x + 0.5 - cx - k * hx * 0.42) / hx, v = (y + 0.5 - hy) / hh; return H.back ? v < 0.85 : v < -0.1 || q > lerp(0.72, 0.2, -k) || (q < -0.72 && k > -0.4 && v < 0.72) ? v < 0.78 : false; } });
      if (!H.back) { P.fill(rect(cx - hx + k * hx * 0.36, hy - hh * 0.3, hx * 2 - (k ? hx * 0.5 : 0), 2 * u, 0.6 * u), p.accent, { r: 2 * u, e: 0.4 }); P.fill(cap(cx + k * hx * 0.72, hy - hh * 0.4, cx + k * hx * 0.72, hy + hh * 0.22, 0.9 * u), p.hat, { r: 1.4 * u, t: 0.06 }); }
      P.fill(curve(cx - 2 * u, hy - hh * 1.12, cx + 3 * u - k * 2 * u, hy - hh * 1.66, cx + (3 - k * 8) * u, hy - hh * 0.8, 1.9 * u, 1 * u), p.accent, { r: 2.4 * u });
    },
    bandana(P, p, H) {
      const { cx, hy, hx, hh, u } = H;
      P.fill(capShape(H, 1.3), p.hat, { r: hx * 0.9, tex: (x, y) => (hash(Math.floor(x / (3 * u)), Math.floor(y / (3 * u)), 9) > 0.8 ? 0.2 : 0), clip: (x, y) => y < hy - hh * (H.back ? 0.05 : 0.22) });
      P.fill(cap(cx - hx, hy - hh * 0.26, cx + hx, hy - hh * 0.26, 1.1 * u), p.hat, { r: 1.6 * u, t: -0.06 });
      const x = cx + (H.back ? 0 : lerp(hx, hx * 1.05, -H.turn));
      P.fill(uni(curve(x, hy - hh * 0.2, x + 3 * u, hy, x + 3 * u + H.sway * u, hy + 5 * u, 1.6 * u, 0.7 * u), curve(x, hy - hh * 0.2, x + 1 * u, hy + 2 * u, x - 0.5 * u + H.sway * u, hy + 5.6 * u, 1.4 * u, 0.6 * u)), p.hat, { r: 2 * u });
    },
    hood(P, p, H) {
      const { cx, hy, hx, hh, u } = H, k = H.turn;
      P.fill(melt(3 * u, ell(cx - k * 1.4 * u, hy, hx + 2.6 * u, hh + 2.6 * u), cap(cx - k * 5 * u, hy - hh, cx + 1 * u - k * 8 * u, hy - hh * 1.36, 2.4 * u, 0.8 * u)), p.hat, { r: 5 * u, clip: (x, y) => {
        if (H.back) return true;
        const q = (x + 0.5 - cx - k * hx * 0.5) / (hx * lerp(0.86, 0.74, -k)), v = (y + 0.5 - hy - 1.4 * u) / (hh * 0.98);
        return q * q + v * v > 1 && !(k < -0.7 && q < -0.2 && Math.abs(v) < 0.8);
      } });
      if (!H.back) P.fill(cut(ell(cx + k * hx * 0.5, hy + 1.4 * u, hx * lerp(0.86, 0.74, -k) + 0.9 * u, hh * 0.98 + 0.9 * u), ell(cx + k * hx * 0.5, hy + 1.4 * u, hx * lerp(0.86, 0.74, -k), hh * 0.98)), p.accent, { flat: true, e: 0, clip: (x, y) => y < hy + hh * 0.86 && !(k < -0.7 && x < cx - hx * 0.6) });
    },
  };
  HEADWEAR.none = () => {};

  // ---------- accessories ----------
  // stage: "back" before the body · "body" over the torso · "head" after the hair.
  const GEAR = {
    cape: { back(P, p, F) {
      if (F.H.back) return;
      const { cx, b, turn } = F, away = -turn, sw = F.sway;
      if (away > 0.75) P.fill(poly([[cx - 1, b.neck], [cx + 4, b.neck], [cx + 9 + sw, b.leg - 5], [cx + 2 + sw, b.leg - 3]], 1), p.accent, { r: 4 });
      else P.fill(poly([[cx - b.sh, b.neck], [cx + b.sh + away * 2, b.neck], [cx + b.sh + 3.4 + away * 2 + sw, b.leg - 4], [cx - b.sh - 3.4 + away * 5 + sw, b.leg - 4]], 1), p.accent, { r: 4, t: -0.1 });
    }, body(P, p, F) {
      const { cx, b } = F;
      if (F.H.back) P.fill(poly([[cx - b.sh * 0.8, b.neck - 1], [cx + b.sh * 0.8, b.neck - 1], [cx + b.sh + 3 + F.sway, b.leg - 4], [cx + F.sway, b.leg - 3], [cx - b.sh - 3 + F.sway, b.leg - 4]], 1), p.accent, { r: 5, tex: (x) => Math.sin((x - cx) * 0.9) * 0.09 });
      else { P.fill(cap(cx - b.sh * 0.8, b.neck + 1, cx + b.sh * 0.8, b.neck + 1, 1.3), p.accent, { r: 2 }); P.fill(circ(cx + F.turn * 3, b.neck + 1.6, 1.4), "#f0c850", { r: 2 }); }
    } },
    scarf: { body(P, p, F) {
      const { cx, b } = F, back = F.H.back;
      P.fill(cap(cx - b.sh * 0.72, b.neck + 0.6, cx + b.sh * 0.72, b.neck + 0.6, 2), p.accent, { r: 2.4, tex: (x) => (Math.round(x) % 4 === 0 ? -0.14 : 0) });
      const s = F.turn < -0.7 ? 1 : 0.5;
      P.fill(curve(cx + b.sh * 0.6 * s, b.neck + 1, cx + b.sh * s + (back ? 0 : 1), b.neck + 5, cx + b.sh * s + F.sway * 1.4, b.neck + 9, 1.8, 1.2), p.accent, { r: 2 });
    } },
    glasses: { head(P, p, F) { eyesAt(F, (x, y, w, h) => { const c = "#3a3440"; for (let i = -1; i <= w; i++) { P.put(x + i, y - 1, rgbOf(c)); P.put(x + i, y + h, rgbOf(c)); } for (let i = 0; i < h; i++) { P.put(x - 1, y + i, rgbOf(c)); P.put(x + w, y + i, rgbOf(c)); } P.tint(x, y, [220, 240, 255], 0.5); }); } },
    headband: { head(P, p, F) { const { cx, hy, hx, hh, u } = F.H; P.fill(capShape(F.H, 1.7), p.accent, { r: hx, clip: (x, y) => y >= hy - hh * 0.42 && y < hy - hh * 0.42 + 2.4 * u }); if (F.H.back || F.turn < -0.4) { const x = cx + (F.H.back ? 0 : hx * 1.05); P.fill(uni(curve(x, hy - hh * 0.3, x + 3, hy, x + 4 + F.sway, hy + 5, 1.2, 0.6), curve(x, hy - hh * 0.3, x + 1, hy + 2, x + 1 + F.sway, hy + 6, 1.1, 0.6)), p.accent, { r: 1.6 }); } } },
    beard: { face(P, p, F) { if (F.H.back) return; const { cx, hy, hx, hh, u } = F.H, x = cx + F.turn * hx * 0.36, long = p.beardLong ? 6 : 0; P.fill(melt(2 * u, ell(x, hy + hh * 0.86, hx * lerp(0.74, 0.62, -F.turn), hh * 0.5), cap(x, hy + hh, x, hy + hh * 1.1 + long * u, 3 * u, 0.8 * u)), p.hair, { r: 4 * u, tex: strands(F.H, 8), clip: (q, y) => y > hy + hh * 0.42 && !(Math.abs(q + 0.5 - x) < 1.6 * u && y < hy + hh * 0.66) }); } },
    moustache: { face(P, p, F) { if (F.H.back) return; const { cx, hy, hx, hh, u } = F.H, x = cx + F.turn * hx * 0.5; for (const s of F.turn < -0.7 ? [-0.4] : [-1, 1]) P.fill(curve(x, hy + hh * 0.5, x + s * 2.4 * u, hy + hh * 0.46, x + s * 4 * u, hy + hh * 0.66, 1.3 * u, 0.5 * u), p.hair, { r: 1.6 * u, e: 0.3 }); } },
    eyepatch: { head(P, p, F) { const { cx, hy, hx, hh, u } = F.H; let n = 0; eyesAt(F, (x, y, w, h) => { if (n++) return; P.fill(ell(x + w / 2, y + h / 2, 2.4 * u, 2.4 * u), "#2a2430", { r: 2 * u, e: 0 }); }); for (let i = -hx; i < hx; i++) { const y = Math.round(hy - hh * 0.1 + i * 0.22); if (!faceGap(F.H, p.style)(cx + i, y)) continue; P.put(cx + i, y, [42, 36, 48]); } } },
    crown: { head(P, p, F) { const { cx, hy, hx, hh, u } = F.H, y = hy - hh * 0.72, w = hx * 0.86, pts = [[cx - w, y + 2 * u]]; for (let i = 0; i <= 6; i++) pts.push([cx - w * 1.06 + (i / 6) * w * 2.12, y - (i % 2 ? 2.4 : 6.2) * u]); pts.push([cx + w, y + 2 * u]); P.fill(poly(pts), "#f2c23e", { r: 2.6 * u }); if (!F.H.back) { P.fill(circ(cx + F.turn * 4 * u, y - 0.6 * u, 1.3 * u), "#d83a4a", { r: 2 * u }); if (F.turn > -0.7) P.fill(circ(cx + F.turn * 4 * u + 5 * u, y - 0.6 * u, 0.9 * u), "#3a8ad8", { r: 2 * u }); } } },
    "cat ears": { head(P, p, F) { const { cx, hy, hx, hh, u } = F.H; for (const s of F.turn < -0.7 ? [0.35] : [-1, 1]) { const x = cx + s * hx * 0.66, y = hy - hh * 0.72; P.fill(poly([[x - 3.6 * u, y + 2 * u], [x + s * 2 * u, y - 6.4 * u], [x + 3.6 * u, y + 2 * u]], 0.5 * u), p.hair, { r: 3 * u }); if (!F.H.back) P.fill(poly([[x - 1.6 * u, y + 0.6 * u], [x + s * 1.4 * u, y - 3.6 * u], [x + 1.6 * u, y + 0.6 * u]]), "#f0a8b0", { flat: true, e: 0 }); } } },
    "pointed ears": { face(P, p, F) { const { cx, hy, hx, u } = F.H; for (const s of F.turn < -0.7 ? [0.3] : [-1, 1]) { const x = cx + s * hx * 0.92; P.fill(poly([[x, hy - 1.4 * u], [x + (s || 1) * 6 * u, hy - 3.6 * u], [x, hy + 3 * u]], 0.4 * u), p.skin, { r: 2 * u }); } } },
    horns: { head(P, p, F) { const { cx, hy, hx, hh, u } = F.H; for (const s of F.turn < -0.7 ? [0.2] : [-1, 1]) { const x = cx + s * hx * 0.7, y = hy - hh * 0.66; P.fill(curve(x, y + 1 * u, x + s * 5 * u, y - 1 * u, x + s * 4 * u, y - 7 * u, 2 * u, 0.5 * u), "#d8cdb4", { r: 2 * u, tex: (q, v) => (Math.floor(v / u) % 2 ? -0.09 : 0) }); } } },
    flower: { head(P, p, F) { const { cx, hy, hx, hh, u } = F.H, x = cx + (F.turn < -0.7 ? 0.1 : -0.75) * hx * (F.H.back ? -1 : 1), y = hy - hh * 0.55; for (let i = 0; i < 5; i++) { const a = i * 1.257; P.fill(circ(x + Math.cos(a) * 1.9 * u, y + Math.sin(a) * 1.9 * u, 1.4 * u), p.accent, { r: 1.6 * u, e: 0.25 }); } P.fill(circ(x, y, 1 * u), "#fff0a8", { r: 2 * u, e: 0 }); } },
    mask: { head(P, p, F) { const { cx, hy, hx, hh, u } = F.H; if (F.H.back) return; P.fill(ell(cx, hy, hx + 0.4 * u, hh + 0.4 * u), p.accent, { r: hx * 0.8, clip: (x, y) => y > hy + hh * 0.38 && faceGapWide(F.H)(x, y) }); } },
    halo: { head(P, p, F) { const { cx, hy, hh, hx, u } = F.H; const y = Math.max(3, hy - hh * 1.5); P.fill(cut(ell(cx, y, hx * 0.86, 2.4 * u), ell(cx, y, hx * 0.62, 1.1 * u)), "#ffe27a", { flat: true, t: 0.16, e: 0 }); } },
    backpack: { back(P, p, F) { if (F.H.back) return; const { cx, b } = F; if (F.turn < -0.3) P.fill(rect(cx + b.wa * 0.4, b.neck + 1, 6.4, 10, 2), "#8a5c34", { r: 3 }); }, body(P, p, F) { const { cx, b } = F; if (F.H.back) { P.fill(rect(cx - 5.4, b.neck + 1, 10.8, 10.6, 2), "#8a5c34", { r: 3 }); P.fill(rect(cx - 5.4, b.neck + 1, 10.8, 4.6, 2), "#a5713e", { r: 2 }); P.fill(rect(cx - 1, b.neck + 4.4, 2, 2.6), "#f0c850", { r: 1 }); P.fill(cap(cx - 5, b.neck - 0.6, cx + 5, b.neck - 0.6, 1.7), "#5a8a5a", { r: 2 }); } else if (F.turn > -0.7) for (const s of [-1, 1]) P.fill(cap(cx + s * b.sh * 0.6, b.neck + 0.6, cx + s * b.sh * 0.6, b.by - 5, 0.8), "#8a5c34", { r: 1.4, e: 0.3 }); } },
    wings: { back(P, p, F) { if (!F.H.back) wingPair(P, p, F); }, body(P, p, F) { if (F.H.back) wingPair(P, p, F); } },
    quiver: { back(P, p, F) { if (F.H.back) return; const { cx, b } = F; const x = cx + b.sh * 0.5 - F.turn * 3; P.fill(cap(x, b.neck + 4, x + 4, b.neck - 6, 1.8), "#8a5c34", { r: 2 }); for (const i of [0, 1.8]) P.fill(cap(x + 4 + i, b.neck - 7, x + 5 + i, b.neck - 10, 0.8), "#e8e0d0", { r: 1 }); }, body(P, p, F) { if (!F.H.back) return; const { cx, b } = F; P.fill(cap(cx + 3, b.by - 3, cx - 4, b.neck - 2, 2.4), "#8a5c34", { r: 2.4 }); for (const i of [0, 2, 4]) P.fill(cap(cx - 4.5 + i * 0.7, b.neck - 3, cx - 6.4 + i, b.neck - 7, 0.8), "#e8e0d0", { r: 1 }); } },
    skull: { face(P, p, F) { if (F.H.back) return; eyesAt(F, (x, y, w, h) => { P.fill(ell(x + w / 2, y + h / 2, w * 0.95 + 0.4, h * 0.72 + 0.3), "#241a30", { flat: true, t: -0.3, e: 0 }); P.put(x + (w >> 1), y + (h >> 1), rgbOf(p.eyes)); }); const { cx, hy, hh, hx } = F.H, m = Math.round(cx + F.turn * hx * 0.5); P.put(m, hy + hh * 0.42, INK); P.put(m - 1, hy + hh * 0.42, INK); for (let i = -2; i <= 2; i++) P.put(m + i * 1.4, hy + hh * 0.72, INK); } },
    tusks: { head(P, p, F) { const { cx, hy, hh, hx, u } = F.H; if (F.H.back) return; for (const s of F.turn < -0.7 ? [0] : [-1, 1]) { const x = cx + F.turn * hx * 0.6 + s * 2.4 * u, y = hy + hh * 0.72; P.fill(poly([[x - 1 * u, y + 1 * u], [x, y - 2.4 * u], [x + 1 * u, y + 1 * u]], 0.3 * u), "#f4ecd4", { r: 1.6 * u, e: 0.5 }); } } },
  };
  function wingPair(P, p, F) {
    const { cx, b } = F, y = b.neck + 3, f = F.sway;
    for (const s of F.turn < -0.7 ? [1] : [-1, 1]) for (let i = 0; i < 4; i++) P.fill(curve(cx + s * 3, y, cx + s * (10 + i), y - 9 + i * 4 - f, cx + s * (17 - i * 2), y + 1 + i * 4 - f, 2.2, 1), "#f2f0f4", { r: 2.4, t: -i * 0.03, e: 0.4 });
  }
  const faceGapWide = (H) => (x) => { const q = (x + 0.5 - H.cx - H.turn * H.hx * 0.42) / H.hx; return H.turn < -0.7 ? q < 0.5 : Math.abs(q) < 0.98; };
  const ACCESSORIES = ["none", "cape", "scarf", "glasses", "headband", "beard", "moustache", "eyepatch", "crown", "cat ears", "pointed ears", "horns", "flower", "mask", "halo", "backpack", "quiver", "wings"];

  // ---------- outfits ----------
  const OUTFITS = ["tunic", "robe", "armor", "coat", "dress", "leather", "noble", "gi", "apron"];
  const LONG = { robe: 1, dress: 1 };

  function torso(P, p, F) {
    const { cx, b, turn } = F, n = -turn, back = F.H.back, w = lerp(1, 0.72, n), o = p.outfit, T = b.neck, B = b.by, sh = b.sh * w, wa = b.wa * w, hip = b.hip * w;
    const mid = lerp(T, B, 0.62), front = cx + turn * wa * 0.55;
    const shape = (flare, to) => poly([[cx - sh * 0.86, T], [cx + sh * 0.86, T], [cx + sh, T + 3], [cx + wa * lerp(1, 0.94, n), mid], [cx + hip * flare + F.sway * 0.3, to], [cx - hip * flare + F.sway * 0.3, to], [cx - wa, mid], [cx - sh - 0.5 * n, T + 3.6]], 0.7);
    const folds = (x, y) => (y > mid ? Math.sin((x - cx) * 1.15) * 0.09 : 0);
    const belt = (y, c, buckle) => { P.fill(rect(cx - wa - 0.5, y, wa * 2 + 1, 2.1, 0.5), c, { r: 1.6, e: 0.4 }); if (!back) P.fill(rect(front - 1.2, y - 0.2, 2.6, 2.5), buckle || "#f0c850", { r: 1.2, e: 0.3 }); };
    const vneck = (c, d) => { if (!back) P.fill(poly([[front - 2.4 * w, T - 1], [front + 2.4 * w, T - 1], [front, T + d]]), c, { flat: true, e: 0.35 }); };
    if (o === "robe") {
      P.fill(shape(1.42, b.leg - 1.6), p.shirt, { r: 4.5, tex: folds });
      P.fill(shape(1.46, b.leg - 1.4), p.accent, { r: 3, e: 0.3, clip: (x, y) => y > b.leg - 4 });
      if (!back) P.fill(poly([[front - 1.3, T], [front + 1.3, T], [front + 1.6, b.leg - 3], [front - 1.6, b.leg - 3]]), p.accent, { r: 2, t: -0.04, e: 0.35 });
      belt(mid, blend(p.accent, "#000000", 0.25), "#f4dc90"); vneck(p.skin, 2.6);
    } else if (o === "dress") {
      P.fill(shape(1.75, b.leg - 5), p.shirt, { r: 4.5, tex: folds });
      P.fill(shape(1.78, b.leg - 4.8), p.accent, { r: 2, e: 0.2, clip: (x, y) => y > b.leg - 6.8 });
      belt(mid - 0.6, p.accent, p.accent); vneck(p.skin, 2.6);
      if (back) P.fill(uni(ell(cx - 2.4, mid + 0.6, 2.4, 1.5, 0.4), ell(cx + 2.4, mid + 0.6, 2.4, 1.5, -0.4)), p.accent, { r: 2 });
    } else if (o === "coat") {
      P.fill(shape(1.36, Math.min(b.leg - 5, B + 6)), p.shirt, { r: 4.5, tex: folds });
      if (!back) { P.fill(poly([[front - 1.8 * w, T - 0.4], [front + 1.8 * w, T - 0.4], [front + 1.4, B], [front - 1.4, B]]), "#e8e2d4", { r: 2, e: 0.5 }); P.fill(poly([[front - 3.4 * w, T - 0.6], [front - 1 * w, T - 0.6], [front - 1.4 * w, T + 5]]), p.accent, { r: 2 }); P.fill(poly([[front + 3.4 * w, T - 0.6], [front + 1 * w, T - 0.6], [front + 1.4 * w, T + 5]]), p.accent, { r: 2 }); }
      belt(mid + 0.4, "#6a4a34");
    } else if (o === "armor") {
      P.fill(shape(1.1, B + 1.6), blend(p.pants, "#000000", 0.1), { r: 4 });
      P.fill(shape(1, mid + 1.5), p.shirt, { r: 5, k: 1.15, tex: (x, y) => (Math.abs(y - (T + 5)) < 0.8 ? -0.14 : 0) });
      if (!back) { P.fill(cap(front, T + 1.4, front, mid, 0.6), p.shirt, { flat: true, t: 0.22, e: 0 }); P.fill(circ(front, T + 3.6, 1.3), p.accent, { r: 1.6 }); }
      for (const s of n > 0.75 ? [0.1] : [-0.62, 0.62]) P.fill(rect(cx + s * wa - 2, mid + 1, 4.4, 4.6, 1), p.shirt, { r: 2.4, t: -0.05 });
      belt(mid + 0.2, "#5a4232", p.accent);
    } else if (o === "leather") {
      P.fill(shape(1.12, B + 1.6), "#e2d8c2", { r: 4.5 });
      P.fill(shape(1.14, B + 1.8), p.shirt, { r: 4.5, clip: (x) => back || Math.abs(x + 0.5 - front) > 1.4 * w, tex: folds });
      P.line(cx - sh * 0.8, T + 1, cx + wa * 0.9, mid, "#5a4030"); P.line(cx - sh * 0.8, T + 2, cx + wa * 0.9, mid + 1, "#8a6444");
      belt(mid + 0.4, "#5a4030"); P.fill(rect(cx + wa * 0.35, mid + 1.6, 3.4, 3.6, 1), "#8a6444", { r: 2 });
    } else if (o === "noble") {
      P.fill(shape(1.28, B + 3.5), p.shirt, { r: 4.5, tex: folds });
      P.fill(shape(1.31, B + 3.7), "#f0c850", { r: 2, e: 0.2, clip: (x, y) => y > B + 1.8 });
      if (!back) { P.fill(rect(front - 1.5, T, 3, B + 3 - T), "#f4eee2", { r: 2, e: 0.45 }); for (let y = T + 3; y < B; y += 3) P.put(front, y, rgbOf("#c8902c")); P.fill(uni(ell(front - 1.6, T + 1, 1.8, 1.3), ell(front + 1.6, T + 1, 1.8, 1.3), ell(front, T + 2.6, 1.6, 1.5)), "#ffffff", { r: 1.8 }); }
      belt(mid, p.accent);
    } else if (o === "gi") {
      P.fill(shape(1.18, B + 2), p.shirt, { r: 4.5, tex: folds });
      if (!back) { vneck(p.skin, 4.6); P.fill(cap(front - 3 * w, T, front + 1.2, mid, 0.9), p.accent, { r: 1.4, e: 0.35 }); P.fill(cap(front + 3 * w, T, front, T + 4.6, 0.9), p.accent, { r: 1.4, e: 0.35 }); }
      belt(mid, p.accent, p.accent); P.fill(uni(cap(front, mid + 1, front - 1.6, mid + 5.4, 0.9), cap(front, mid + 1, front + 1.8, mid + 5, 0.9)), p.accent, { r: 1.4 });
    } else {
      P.fill(shape(1.24, B + 2), p.shirt, { r: 4.5, tex: folds });
      if (o === "apron") {
        if (!back) P.fill(poly([[front - 2.6 * w, T + 2], [front + 2.6 * w, T + 2], [front + 3.4 * w, mid], [front + hip * 0.95, B + 4], [front - hip * 0.95, B + 4], [front - 3.4 * w, mid]], 0.6), "#efe8da", { r: 3 });
        P.fill(cap(cx - wa, mid, cx + wa, mid, 0.8), back ? "#efe8da" : "#cfc4b0", { r: 1.2, e: 0.2 });
        if (back) P.fill(uni(cap(cx, mid, cx - 3, mid + 4, 0.8), cap(cx, mid, cx + 3, mid + 4, 0.8)), "#efe8da", { r: 1.2 });
      } else {
        vneck(p.skin, 3); belt(mid + 0.2, "#6a4630");
        P.fill(shape(1.27, B + 2.2), p.accent, { r: 2, e: 0.2, clip: (x, y) => y > B + 0.8 });
      }
    }
  }
  /* An arm from the shoulder over the elbow to the hand. `bend` moves the elbow
     sideways. The sleeve stops short of the hand, so hands always show. */
  function sleeve(P, p, F, x0, y0, x1, y1, far, bend, sag) {
    const { b } = F, o = p.outfit, t = far ? -0.13 : 0, mx = (x0 + x1) / 2 + (bend || 0), my = (y0 + y1) / 2 + (sag || 0), r = b.aw;
    const m = Math.hypot(x1 - mx, y1 - my) || 1, short = r * (o === "robe" ? 1.1 : 0.8), cx = x1 - ((x1 - mx) / m) * short, cy = y1 - ((y1 - my) / m) * short;
    const arm = (r0, r1) => uni(cap(x0, y0, mx, my, r * r0, r * (r0 + r1) / 2), cap(mx, my, cx, cy, r * (r0 + r1) / 2, r * r1));
    const hand = (c) => P.fill(circ(x1, y1 + 0.5, r * 0.86), c || p.skin, { r, t: t + 0.03, e: 0.35 });
    if (o === "robe") { P.fill(arm(0.95, 1.32), p.shirt, { r: r * 1.4, t }); hand(); return; }
    if (o === "dress") { P.fill(uni(cap(x0, y0, mx, my, r * 0.8), cap(mx, my, x1, y1, r * 0.76)), p.skin, { r, t }); hand(); P.fill(circ(x0, y0 + 0.4, r * 1.35), p.shirt, { r: r * 1.3, t }); return; }
    if (o === "gi") { P.fill(cap(mx, my, x1, y1, r * 0.8), p.skin, { r, t }); hand(); P.fill(cap(x0, y0, mx, my + 0.6, r * 1.05, r * 1.15), p.shirt, { r: r * 1.1, t }); return; }
    P.fill(arm(1.02, 0.92), o === "leather" ? "#e2d8c2" : p.shirt, { r: r * 1.1, t });
    if (o === "leather") P.fill(cap(mx, my + 0.6, cx, cy, r * 0.98), "#7a5638", { r, t, e: 0.3 });
    if (o === "armor") { P.fill(cap(mx, my + 0.8, cx, cy, r * 1.04), p.shirt, { r, t: t + 0.03, e: 0.35 }); P.fill(ell(x0, y0 - 0.2, r * 1.5, r * 1.3), p.shirt, { r: r * 1.3, t: t + 0.06 }); }
    if (o === "noble") { P.fill(ell(x0, y0 - 0.6, r * 1.3, r * 0.8), "#f0c850", { r: r, t }); P.fill(circ(cx, cy, r * 1), "#f4eee2", { r, t, e: 0.3 }); }
    if (o === "coat" || o === "tunic") P.fill(circ(cx, cy, r * 0.98), p.accent, { r, t, e: 0.3 });
    hand(o === "armor" ? blend(p.shirt, "#2a2430", 0.25) : p.skin);
  }
  /* `knee` bends the leg forward (to the left), `heel` lifts the heel of a foot that pushes off. */
  function leg(P, p, F, x0, x1, y1, far, toe, knee, heel) {
    const { b } = F, t = far ? -0.13 : 0, top = b.by - 1, boot = p.outfit === "armor" ? blend(p.shirt, "#2a2430", 0.2) : p.boots || "#6a4632";
    const kx = lerp(x0, x1, 0.5) - (knee || 0), ky = lerp(top, y1, 0.5), h = heel || 0;
    if (!LONG[p.outfit]) P.fill(uni(cap(x0, top, kx, ky, b.lw, b.lw * 0.92), cap(kx, ky, x1, y1 - 2.4, b.lw * 0.92, b.lw * 0.86)), p.outfit === "gi" ? p.shirt : p.pants, { r: b.lw * 1.1, t: t + (p.outfit === "gi" ? -0.05 : 0) });
    P.fill(uni(cap(lerp(kx, x1, 0.3), lerp(ky, y1, 0.3), x1, y1 - 2.2 - h * 0.6, b.lw * 0.94), ell(x1 + toe * 1.5, y1 - 1.5 - h * 0.5, b.lw + (toe ? 0.9 : 0.1), 1.7, h ? -0.42 : 0)), boot, { r: b.lw * 1.1, t });
  }

  // ---------- face ----------
  function eyesAt(F, fn) {
    const { cx, hy, hx, hh, back } = F.H, t = F.turn, [w, h] = F.eye;
    if (back) return;
    const y = Math.round(hy + hh * 0.12);
    if (t < -0.75) { fn(Math.round(cx - hx * 0.62 - w / 2), y, w, h, true); return; }
    const gap = hx * lerp(0.46, 0.4, -t), mx = cx + t * hx * 0.72;
    if (t < 0) { fn(Math.round(mx - gap - 0.2), y, Math.max(1, w - 1), h, false); fn(Math.round(mx + gap - w / 2 + 0.6), y, w, h, true); return; }
    fn(Math.round(cx - gap - w / 2), y, w, h, true); fn(Math.round(2 * cx - 1 - Math.round(cx - gap - w / 2) - w + 1), y, w, h, false);
  }
  function face(P, p, F) {
    const { cx, hy, hx, hh, u, back } = F.H, skin = ramp(p.skin), t = F.turn;
    if (back) return;
    const dark = mix(p.eyes, INK, 0.72), iris = rgbOf(p.eyes), brow = mix(p.hair, INK, 0.45), bigEye = F.eye[1] > 2;
    if (F.shut) eyesAt(F, (x, y, w, h) => { for (let i = 0; i < w; i++) P.put(x + i, y + h - 1, dark); });
    else if (!p.noEyes) eyesAt(F, (x, y, w, h) => {
      for (let i = 0; i < w; i++) for (let j = 0; j < h; j++) P.put(x + i, y + j, j === 0 ? dark : j === h - 1 && bigEye ? mix(iris, [255, 255, 255], 0.3) : mix(iris, dark, j === 1 ? 0.55 : 0.1));
      if (w > 1 && bigEye) P.put(x, y + 1, [255, 255, 255]);
      else if (w > 1) P.put(x, y + h - 1, [250, 250, 255]);
      if (p.artStyle === "storybook") { P.put(x - 1, y, dark); P.put(x + w, y, dark); }
      for (let i = 0; i < w; i++) P.tint(x + i, y - 2, brow, 0.55);
    });
    const mx = cx + (t < -0.75 ? -hx * 0.62 : t * hx * 0.62), my = Math.round(hy + hh * 0.66);
    P.put(Math.round(mx - 0.6), my, skin[1]); P.put(Math.round(mx + 0.4), my, skin[1]);
    if (t < -0.75) { P.put(Math.floor(cx - hx - 0.6), Math.round(hy + hh * 0.32), skin[5]); P.put(Math.floor(cx - hx - 0.6), Math.round(hy + hh * 0.32) + 1, skin[3]); } else if (bigEye) P.tint(Math.round(mx - 0.4), Math.round(hy + hh * 0.48), skin[2], 0.7);
    if (p.artStyle !== "heroic") { const by = Math.round(hy + hh * 0.52); for (const s of t < -0.75 ? [-0.1] : [-1, 1]) for (let i = 0; i < 2; i++) P.tint(Math.round(mx + s * hx * 0.62 - 0.5) + i * (s < 0 ? 1 : -1), by, [236, 104, 104], p.artStyle === "storybook" ? 0.4 : 0.24); }
  }

  // ---------- battle poses ----------
  /* How heroes stand and act in a battle, seen from the side and facing left.
     drop: how far the knees bend · lean: how far the shoulders come forward
     feet: how far the near and the far foot stand forward, in px
     near, far: where that hand is from its shoulder, [forward, down], in arm lengths
     (forward, a big head counts too: a hand has to clear the face)
     elbow: [back, down] · over: the near arm passes in front of the head
     nod: the head's own move · shut: closed eyes · front: turned to the player */
  const POSES = {
    ready: { drop: 1.2, lean: 1, feet: [-3.8, 4], near: [0.5, 0.62], far: [1.05, 0.34], elbow: [1.2, 1] },
    run: { drop: 0.6, lean: 3, step: 1, near: [-0.7, 0.7], far: [0.9, 0.45], elbow: [1.4, 0.6] },
    windup: { drop: 1.6, lean: -2, feet: [-4.4, 3.2], near: [-1.3, -0.95], far: [0.95, 0.3], elbow: [0.6, 1.2], over: true },
    strike: { drop: 2.2, lean: 4, feet: [-6, 5.4], near: [1.5, 0.2], far: [-0.7, 0.55], elbow: [0, 0.6], over: true },
    aim: { drop: 1, lean: -1, feet: [-3.6, 3.8], near: [0.35, -0.12], far: [1.6, -0.05], elbow: [2, 0.4], over: true },
    cast: { drop: 0.4, lean: -1, feet: [-2.4, 2.6], near: [1.35, -0.3], far: [1.5, -1.05], elbow: [0, 1.8], over: true },
    release: { drop: 1.8, lean: 3, feet: [-5, 4.4], near: [1.55, 0], far: [1.6, -0.25], elbow: [0, 0.8], over: true },
    raise: { drop: 0, lean: 0, feet: [-1.6, 2], near: [0.35, 0.75], far: [1.45, -1.15], elbow: [0.8, 1] },
    guard: { drop: 2.6, lean: 1, feet: [-4, 3.8], near: [1, -0.1], far: [1.05, 0.25], elbow: [0.4, 2], nod: [0.6, 0.8] },
    hurt: { drop: 1.4, lean: -4, feet: [-4, 2.6], near: [0.9, 0.55], far: [1.1, 0.1], elbow: [0.6, 0.8], nod: [0.8, 0], shut: true },
    weary: { drop: 5.4, lean: 3, feet: [4, -6.6], kneel: true, near: [0.75, 0.75], far: [0.6, 0.9], elbow: [1, 0], nod: [-0.6, 1.2] },
    fallen: { drop: 0, lean: 0, feet: [-1, 1.6], near: [-0.35, 0.95], far: [1.1, 0.5], elbow: [0.6, 0], shut: true, flat: true },
    cheer: { drop: 0, lean: 0, front: true, near: [0.95, -1.35], far: [0.95, -1.35], elbow: [1.2, 1.2] },
  };
  /** Moves the body above the hips sideways, row by row: `by` px at the shoulders. */
  function leanOver(P, by, hips, shoulders) {
    const src = P.d.slice(), w = P.w;
    for (let y = 0; y < Math.min(P.h, Math.ceil(hips)); y++) {
      const dx = Math.round(by * clamp((hips - y) / (hips - shoulders), 0, 1));
      if (dx) for (let x = 0; x < w; x++) for (let c = 0, i = (y * w + x) * 4, j = i - dx * 4; c < 4; c++) P.d[i + c] = x - dx < 0 || x - dx >= w ? 0 : src[j + c];
    }
  }

  // ---------- the whole figure ----------
  const VIEW = { 0: [0, false], 4: [-0.5, false], 1: [-1, false], 6: [-0.5, true], 3: [0, true] };
  function gearOf(p) {
    const list = [p.accessory, p.accessory2].concat(p.gear || []);
    return list.filter((id, i) => id && GEAR[id] && list.indexOf(id) === i).map((id) => GEAR[id]);
  }
  function person(P, p, dir, frame, pose) {
    const q = POSES[pose];
    if (q) { dir = q.front ? 0 : 1; frame = q.step ? 2 : 1; }
    const [turn, back] = VIEW[dir] || VIEW[0], b = buildOf(p), side = turn < -0.75, n = -turn;
    const step = frame === 1 ? 0 : frame === 0 ? -1 : 1, lift = step ? -1 : 0, cx = 24;
    for (const k of ["hy", "neck", "by"]) b[k] += lift + (q ? q.drop : 0);
    const nod = (q && q.nod) || [0, 0];
    const H = { cx: cx + turn * 0.8 + nod[0], hy: b.hy + nod[1], hx: b.hx, hh: b.hh, turn, back, u: b.hx / 8.4, sway: step * (side ? 1.2 : 0.9) };
    const F = { cx, b, H, turn, step, sway: step * 1.1, eye: b.eye, shut: !!(q && q.shut) }, gear = gearOf(p), covered = HEADWEAR[p.style], hair = covered ? p.under || "short" : p.style;
    const run = (stage) => { for (const g of gear) if (g[stage]) g[stage](P, p, F); };
    if (!q || !q.flat) P.shadow(cx, 45.5, b.sh + 4.5, 2.3, 0.34);
    run("back");
    if (!back) { hairBehind(P, p, H, hair, b.neck); }

    // legs, then arms: the far one first
    const w = lerp(1, 0.66, n), shY = b.neck + 2.6, handY = b.by - 0.6, sx = b.sh * w;
    const spread = b.hip * 0.55 * lerp(1, 0.3, n), stride = 5.7 * n;
    // Seen from the front the trailing foot is higher up; from the side its heel is.
    const foot = (s) => ({ x: cx + s * spread - stride * step * s * 0.9, y: b.leg - (side || step !== s ? 0 : 1.9 * lerp(1, 0.7, n)) + (step === -s && !side ? 0.4 : 0), knee: side && step ? 0.9 : 0, heel: side && step === -s ? 1 : 0 });
    const L = foot(-1), R = foot(1), toe = -n;
    if (q && q.feet) for (const [f, x] of [[L, q.feet[0]], [R, q.feet[1]]]) { f.x = cx - x; f.knee = 0.8 + q.drop * 0.5; f.heel = q.kneel && x < 0 ? 1 : 0; }
    leg(P, p, F, cx + spread, R.x, R.y, n > 0.3, toe, R.knee, R.heel); leg(P, p, F, cx - spread, L.x, L.y, false, toe, L.knee, L.heel);
    // Arms hang beside the body and swing against the legs, elbows a little bent.
    const swing = (s) => ({ x: cx + s * (sx + 1.7 - (step === s ? 0.5 : 0)) * lerp(1, 0.12, n * n) + stride * step * s * (side ? 0.76 : 0.5) - (step ? 0 : 0.7 * n), y: handY - (step ? (step === s ? 1.7 : 0.5) : 0) });
    const a1 = swing(1), a0 = swing(-1), bend = side ? 1 : 0.8;
    if (q) {
      // Arms that reach somewhere: near is on the player's side of the body.
      const long = buildOf(p).by - 0.6 - buildOf(p).neck - 2.6, wide = Math.max(long, b.hx * 0.95), [ex, ey] = q.elbow;
      const at = (hand, s) => (side ? [cx + 0.6 - hand[0] * wide, shY + hand[1] * long] : [cx + s * (sx + hand[0] * wide), shY + hand[1] * long]);
      const arm = (hand, s, far) => { const [x, y] = at(hand, s); sleeve(P, p, F, side ? cx + 0.6 : cx + s * sx, shY, x, y, far, side ? ex : s * ex, ey); };
      arm(q.far, 1, side); if (!side) arm(q.near, -1, false);
      torso(P, p, F); run("body");
      if (side && !q.over) arm(q.near, -1, false);
      head(P, p, F, hair, covered, run);
      if (side && q.over) arm(q.near, -1, false);
      if (q.lean) leanOver(P, -q.lean, b.by, b.neck);
      P.outline(0.8);
      const [hx, hy] = at(q.near, -1);
      P.hand = { x: hx - q.lean * clamp((b.by - hy) / (b.by - b.neck), 0, 1), y: hy + 0.5 };
      return P;
    }
    if (side) { sleeve(P, p, F, cx + 0.6, shY, a1.x, a1.y, true, bend); torso(P, p, F); run("body"); sleeve(P, p, F, cx + 0.6, shY, a0.x, a0.y, false, bend); }
    else {
      sleeve(P, p, F, cx + sx, shY, a1.x, a1.y, n > 0.3, bend); if (!n) sleeve(P, p, F, cx - sx, shY, a0.x, a0.y, false, -bend);
      torso(P, p, F); run("body");
      if (n) sleeve(P, p, F, cx - sx, shY, a0.x, a0.y, false, -bend);
      else if (!back && step) sleeve(P, p, F, cx + step * sx, shY, step > 0 ? a1.x : a0.x, step > 0 ? a1.y : a0.y, false, step * bend);
    }
    head(P, p, F, hair, covered, run);
    P.outline(0.8);
    return P;
  }
  function head(P, p, F, hair, covered, run) {
    const H = F.H, { cx, hy, hx, hh, u, back } = H, t = F.turn, b = F.b;
    P.fill(cap(cx, hy + hh * 0.6, F.cx, b.neck + 1 * u, 2.3 * u), p.skin, { r: 3 * u, t: -0.16 });
    if (!back) hairSides(P, p, H, hair, b.neck);
    P.fill(melt(3 * u, ell(cx, hy - 0.4 * u, hx, hh * 0.94), ell(cx + t * 1.2 * u, hy + hh * 0.34, hx * 0.8, hh * 0.68)), p.skin, { r: hx * 0.72, k: 0.8 });
    if (!covered || p.style !== "hood") { if (t > -0.75) { P.fill(ell(cx + hx * 0.98, hy + 1.6 * u, 1.5 * u, 2 * u), p.skin, { r: 2 * u, t: -0.08 }); if (!t) P.fill(ell(cx - hx * 0.98, hy + 1.6 * u, 1.5 * u, 2 * u), p.skin, { r: 2 * u }); } }
    face(P, p, F); run("face");
    if (p.style !== "hood") hairTop(P, p, H, hair);
    if (t < -0.75 && !back && p.style !== "hood" && !/long|bob|afro|curly/.test(hair)) P.fill(ell(cx + hx * 0.3, hy + 1.7 * u, 1.3 * u, 1.9 * u), p.skin, { r: 2 * u, t: -0.05, e: 0.22 });
    if (back) { hairBehind(P, p, H, hair, b.neck); hairSides(P, p, H, hair, b.neck); }
    if (covered) covered(P, p, H);
    run("head");
  }

  // dir 0-7 as the engine numbers them; right-hand views mirror the left ones.
  const MIRROR = { 2: 1, 5: 4, 7: 6 };
  function sprite(p, dir, frame) {
    const base = MIRROR[dir], P = A.pen(S, S);
    person(P, p, base == null ? dir : base, frame);
    return base == null ? P : A.pen(S, S).stamp(P, 0, 0, { flip: true });
  }

  /** One battle pose. `hand` on the result is where the near hand is, for a weapon. */
  const posed = (p, pose) => person(A.pen(S, S), p, 1, 1, pose);

  // ---------- portraits ----------
  const FACE = 96;
  function portrait(p) {
    const P = A.pen(FACE, FACE), b = { hy: 45, hx: 23.5, hh: 24.5, neck: 74, by: 112, leg: 150, sh: 30, wa: 24, hip: 26, lw: 9, aw: 9 };
    if (p.bodyType === "broad") { b.sh = 35; b.wa = 29; } else if (p.bodyType === "slim") { b.sh = 26; b.wa = 20; }
    if (p.artStyle === "chibi") { b.hx = 27; b.hh = 26; b.hy = 47; b.sh *= 0.86; } else if (p.artStyle === "heroic") { b.hx = 21; b.hh = 24.5; b.hy = 43; }
    const u = b.hx / 8.4, H = { cx: 48, hy: b.hy, hx: b.hx, hh: b.hh, turn: 0, back: false, u, sway: 0.6 }, F = { cx: 48, b, H, turn: 0, step: 0, sway: 1, eye: [1, 1], big: true };
    const covered = HEADWEAR[p.style], hair = covered ? p.under || "short" : p.style, gear = gearOf(p);
    const run = (stage) => { for (const g of gear) if (g[stage] && !(stage === "head" && FACED[idOf(g)])) g[stage](P, p, F); };
    // Outfit details are sized for the sprite, so the bust is painted separately.
    if (gear.includes(GEAR.wings)) for (const s of [-1, 1]) for (let i = 0; i < 4; i++) P.fill(curve(48 + s * 14, 84, 48 + s * (36 + i * 2), 52 + i * 9, 48 + s * (45 - i * 4), 86 + i * 4, 6, 3), "#f2f0f4", { r: 6, e: 0.4 });
    if (gear.includes(GEAR.cape)) P.fill(poly([[48 - b.sh - 4, 100], [48 - b.sh + 6, 74], [48 + b.sh - 6, 74], [48 + b.sh + 4, 100]], 3), p.accent, { r: 9, t: -0.08 });
    hairBehind(P, p, H, hair, b.neck - 6);
    bust(P, p, b);
    if (gear.includes(GEAR.cape)) { for (const s of [-1, 1]) P.fill(curve(48 + s * 9, 77, 48 + s * 22, 78, 48 + s * (b.sh + 1), 97, 5, 9), p.accent, { r: 7 }); P.fill(circ(48, 80, 4), "#f0c850", { r: 4 }); }
    if (gear.includes(GEAR.scarf)) P.fill(melt(3, cap(34, 77, 62, 77, 6), curve(60, 78, 66, 86, 64, 99, 5, 4)), p.accent, { r: 6, tex: (x, y) => ((x + y) % 7 === 0 ? -0.1 : 0) });
    P.fill(cap(48, 62, 48, 78, 7.4), p.skin, { r: 8, t: -0.18, clip: (x, y) => y < 78 });
    if (gear.includes(GEAR.scarf)) P.fill(cap(35, 77, 61, 77, 5), p.accent, { r: 5, clip: (x, y) => y > 73 });
    hairSides(P, p, H, hair, b.neck - 8);
    for (const s of [-1, 1]) if (p.style !== "hood") P.fill(ell(48 + s * b.hx * 0.98, b.hy + 5, 3.8, 6), p.skin, { r: 4, t: s > 0 ? -0.1 : 0 });
    P.fill(melt(8, ell(48, b.hy - 2, b.hx, b.hh * 0.9), ell(48, b.hy + b.hh * 0.42, b.hx * 0.7, b.hh * (p.bodyType === "broad" ? 0.66 : 0.62))), p.skin, { r: 17, k: 0.62 });
    bigFace(P, p, b, gear);
    run("face");
    if (p.style !== "hood") hairTop(P, p, H, hair);
    if (covered) covered(P, p, H);
    run("head"); bigGear(P, p, b, gear);
    P.outline(0.8);
    return P;
  }
  const FACED = { glasses: 1, eyepatch: 1, skull: 1 };
  const idOf = (g) => Object.keys(GEAR).find((k) => GEAR[k] === g);
  function bigEyes(p, b) { const dx = b.hx * 0.43, y = b.hy + b.hh * 0.17, k = p.artStyle === "heroic" ? 0.78 : p.artStyle === "chibi" ? 1.24 : p.artStyle === "storybook" ? 1.1 : 1; return [[48 - dx, y, k, -1], [48 + dx, y, k, 1]]; }
  function bigFace(P, p, b, gear) {
    const skin = ramp(p.skin), brow = blend(p.hair, "#16102a", 0.35), skull = gear.includes(GEAR.skull);
    for (const [x, y, k, s] of bigEyes(p, b)) {
      if (skull) { P.fill(ell(x, y, 6, 7), "#241a30", { flat: true, t: -0.25, e: 0.4 }); P.fill(circ(x, y, 2), p.eyes, { flat: true, t: 0.25, e: 0 }); P.glow(x, y, 6, p.eyes, 0.5); continue; }
      P.fill(ell(x, y, 5.4 * k, 5.6 * k), "#fbfaff", { flat: true, t: 0.2, e: 0 });
      P.fill(ell(x - s * 0.5, y + 0.4, 3.7 * k, 5 * k), p.eyes, { flat: true, e: 0, tex: (q, v) => clamp((v - y) * 0.055, -0.3, 0.3) });
      P.fill(ell(x - s * 0.5, y + 0.2, 1.7 * k, 2.6 * k), "#1a1226", { flat: true, t: -0.3, e: 0 });
      P.fill(circ(x - 1.8 * k, y - 2 * k, 1.5 * k), "#ffffff", { flat: true, t: 0.3, e: 0 });
      P.fill(circ(x + 1.4 * k, y + 2.4 * k, 0.8 * k), "#ffffff", { flat: true, t: 0.1, e: 0 });
      P.fill(curve(x - 6 * k, y - 2.4 * k + (s < 0 ? 1.4 : 0), x, y - 8.4 * k, x + 6 * k, y - 2.4 * k + (s > 0 ? 1.4 : 0), 0.8, 1), "#2a1a2c", { flat: true, t: -0.2, e: 0 });
      P.fill(cap(x + s * 5.6 * k, y - 2.4 * k, x + s * 7.4 * k, y - 4.4 * k, 0.9, 0.3), "#2a1a2c", { flat: true, t: -0.2, e: 0 });
      P.fill(curve(x - 5.4, y - 10.5 * k + (s < 0 ? 1.2 : -0.6), x, y - 13 * k, x + 5.4, y - 10.5 * k + (s > 0 ? 1.2 : -0.6), 1.1, 1.1), brow, { flat: true, e: 0 });
      for (let v = -2; v <= 2; v++) for (let q = -4; q <= 4; q++) if (Math.hypot(q / 4.4, v / 2.4) < 1) P.tint(x + s * 3.4 + q, y + 9.5 * k + v, [238, 96, 100], 0.2);
    }
    const ny = b.hy + b.hh * 0.47, my = b.hy + b.hh * 0.69;
    if (skull) { P.fill(poly([[45, ny + 2], [48, ny - 3], [51, ny + 2]]), "#241a30", { flat: true, t: -0.25, e: 0 }); for (let i = -8; i <= 8; i++) { P.put(48 + i, my, INK); if (i % 3 === 0) for (let j = -3; j < 4; j++) P.put(48 + i, my + j, INK); } return; }
    P.put(47, ny, skin[2]); P.put(48, ny, skin[2]); P.put(49, ny - 1, skin[3]); P.put(46, ny - 3, skin[7]); P.put(46, ny - 4, skin[7]);
    if (!gear.includes(GEAR.beard)) { P.fill(curve(43.4, my, 48, my + 2.8, 52.6, my, 0.7, 0.7), blend(p.skin, "#7a1c34", 0.62), { flat: true, e: 0 }); P.put(46, my + 3, skin[3]); P.put(47, my + 3, skin[3]); P.put(48, my + 3, skin[3]); }
    else P.fill(curve(43.4, my, 48, my + 2, 52.6, my, 0.8, 0.8), blend(p.skin, "#7a1c34", 0.62), { flat: true, e: 0 });
  }
  function bigGear(P, p, b, gear) {
    const eyes = bigEyes(p, b);
    if (gear.includes(GEAR.glasses)) { for (const [x, y] of eyes) { P.fill(cut(ell(x, y, 9, 8.6), ell(x, y, 7.6, 7.2)), p.accent, { r: 2, e: 0.3 }); for (let i = 0; i < 5; i++) P.tint(x - 4 + i, y - 1 - i, [255, 255, 255], 0.5); } P.fill(cap(eyes[0][0] + 9, eyes[0][1], eyes[1][0] - 9, eyes[1][1], 0.9), p.accent, { r: 1.4 }); }
    if (gear.includes(GEAR.eyepatch)) { const [x, y] = eyes[0]; P.fill(cap(48 - b.hx, y - 9, 48 + b.hx, y - 1 - 14, 1), "#2a2430", { r: 1.4, e: 0, clip: (q, v) => P.alpha(q, v) > 200 }); P.fill(ell(x, y, 8, 8), "#2e2834", { r: 5 }); }
  }
  function bust(P, p, b) {
    const o = p.outfit, y = b.neck, sh = b.sh, body = (c, k) => P.fill(melt(6, poly([[48 - sh * 0.62, y + 3], [48 + sh * 0.62, y + 3], [48 + sh * 0.9, 100], [48 - sh * 0.9, 100]], 3), circ(48 - sh * 0.82, y + 14, 10), circ(48 + sh * 0.82, y + 14, 10)), c, Object.assign({ r: 11 }, k));
    const vee = (c, w, d) => P.fill(poly([[48 - w, y], [48 + w, y], [48, y + d]], 1), c, { r: 3, e: 0.5 });
    if (o === "leather") { body("#e2d8c2"); P.fill(poly([[48 - sh * 0.62, y + 4], [44, y + 6], [44, 99], [48 - sh * 0.9, 99]], 2), p.shirt, { r: 6 }); P.fill(poly([[48 + sh * 0.62, y + 4], [52, y + 6], [52, 99], [48 + sh * 0.9, 99]], 2), p.shirt, { r: 6 }); P.fill(cap(48 - sh * 0.7, y + 7, 68, 99, 2.4), "#6a4630", { r: 3 }); return; }
    body(p.shirt);
    if (o === "armor") { P.fill(ell(48, 97, sh * 0.72, 19), p.shirt, { r: 12, k: 1.1, t: 0.03 }); P.fill(cap(48, 82, 48, 99, 1), p.shirt, { flat: true, t: 0.2, e: 0 }); P.fill(cap(36, 79, 60, 79, 5), p.shirt, { r: 5, t: 0.05 }); for (const s of [-1, 1]) { P.fill(ell(48 + s * sh * 0.88, y + 13, 11, 9), p.shirt, { r: 8, t: 0.06 }); P.fill(curve(48 + s * (sh * 0.88 - 9), y + 17, 48 + s * sh * 0.9, y + 25, 48 + s * (sh * 0.88 + 9), y + 17, 1.3, 1.3), p.accent, { r: 2 }); } P.fill(circ(48, 88, 3.6), p.accent, { r: 4 }); }
    else if (o === "robe") { vee(p.skin, 9, 10); for (const s of [-1, 1]) P.fill(curve(48 + s * 10, y - 1, 48 + s * 8, y + 9, 48, 99, 3, 3.4), p.accent, { r: 3 }); }
    else if (o === "coat") { P.fill(poly([[41, y], [55, y], [53, 99], [43, 99]], 1), "#e8e2d4", { r: 4 }); for (const s of [-1, 1]) P.fill(poly([[48 + s * 15, y], [48 + s * 6, y - 1], [48 + s * 5, 98], [48 + s * 17, 86]], 1), p.accent, { r: 4 }); }
    else if (o === "noble") { P.fill(rect(43, y, 10, 30), "#f4eee2", { r: 4 }); for (const s of [-1, 1]) { P.fill(ell(48 + s * 5, y + 5, 6, 4, s * 0.3), "#ffffff", { r: 4 }); P.fill(cap(48 + s * 9, y + 5, 48 + s * 9, 99, 1.4), "#f0c850", { r: 2 }); P.fill(ell(48 + s * sh * 0.86, y + 7, 9, 4), "#f0c850", { r: 4 }); } P.fill(circ(48, y + 8, 3), p.accent, { r: 3 }); }
    else if (o === "gi") { vee(p.skin, 9, 17); P.fill(cap(57, y, 40, 99, 3), p.accent, { r: 3 }); P.fill(cap(39, y, 50, y + 17, 3), p.accent, { r: 3 }); }
    else if (o === "apron") { vee(p.skin, 8, 7); P.fill(rect(34, 87, 28, 14, 2), "#efe8da", { r: 4 }); for (const s of [-1, 1]) P.fill(cap(48 + s * 11, 88, 48 + s * 13, y + 2, 2), "#efe8da", { r: 3 }); }
    else if (o === "dress") { P.fill(ell(48, y + 2, 15, 9), p.skin, { r: 9, t: -0.04 }); P.fill(curve(32, y + 2, 48, y + 19, 64, y + 2, 2, 2), p.accent, { r: 2.6 }); for (const s of [-1, 1]) P.fill(ell(48 + s * sh * 0.86, y + 12, 11, 9), p.shirt, { r: 8, tex: (x) => (x % 5 === 0 ? -0.1 : 0) }); }
    else { vee(p.skin, 9, 12); for (const s of [-1, 1]) P.fill(cap(48 + s * 10, y, 48, y + 13, 2.2), p.accent, { r: 3 }); }
  }

  // ---------- presets ----------
  const steel = "#a4acbc", SK = ["#f6d2b0", "#ecb98e", "#d29a6c", "#a8714a", "#7a4c32"];
  /* The first ten keep their names (projects refer to them). */
  const PEOPLE = [
    ["hero", "Hero", { skin: SK[0], hair: "#8a4f26", style: "spiky", shirt: "#2f6cb8", pants: "#5c4a3a", accent: "#e8b83c", eyes: "#2f5f9a", accessory: "scarf", scarf: 1, outfit: "tunic" }],
    ["heroine", "Heroine", { skin: SK[0], hair: "#b8383a", style: "ponytail", shirt: "#8a3a5c", pants: "#4a4058", accent: "#f0c050", eyes: "#3a7a4a", outfit: "leather" }],
    ["mage", "Mage", { skin: SK[1], hair: "#cdb8ea", style: "wizard", under: "long", shirt: "#5b3fa0", pants: "#3a3058", hat: "#4a3290", accent: "#e8bc48", eyes: "#6a3f9a", outfit: "robe" }],
    ["cleric", "Cleric", { skin: SK[0], hair: "#e2c25a", style: "bob", shirt: "#f0ece2", pants: "#c0b490", accent: "#4a90c8", eyes: "#3a78b0", outfit: "robe" }],
    ["villager_m", "Villager M", { skin: SK[1], hair: "#54402c", style: "short", shirt: "#5a934a", pants: "#6e5838", accent: "#c8a860", outfit: "tunic" }],
    ["villager_f", "Villager F", { skin: SK[0], hair: "#dc983c", style: "braids", shirt: "#d0744a", pants: "#8a5a3a", accent: "#f0e0b8", eyes: "#4a7a3a", outfit: "dress" }],
    ["elder", "Elder", { skin: SK[1], hair: "#dcdcdc", style: "bald", shirt: "#7a6450", pants: "#5a4a3a", accent: "#b89a5c", outfit: "robe", gear: ["beard"], beardLong: true, bodyType: "slim" }],
    ["kid", "Kid", { skin: SK[0], hair: "#94442c", style: "spiky", shirt: "#dc4438", pants: "#3a5c90", accent: "#f0d060", bodyType: "compact", outfit: "tunic" }],
    ["guard", "Guard", { skin: SK[1], hair: "#3a3230", style: "helmet", shirt: steel, pants: "#4a5068", hat: steel, accent: "#b83a3a", outfit: "armor", bodyType: "broad" }],
    ["merchant", "Merchant", { skin: SK[2], hair: "#4a3628", style: "hat", shirt: "#8a4a9a", pants: "#4a3a2c", hat: "#6a3a7a", accent: "#e8b848", outfit: "coat", accessory: "moustache", bodyType: "broad" }],
    ["knight", "Knight", { skin: SK[0], hair: "#c89a4a", style: "swept", shirt: "#b4bccc", pants: "#3a4c7a", accent: "#2f5cb0", outfit: "armor", accessory: "cape", eyes: "#3a6ab0" }],
    ["dark_knight", "Dark Knight", { skin: SK[0], hair: "#2a2430", style: "helmet", shirt: "#4a4658", pants: "#2c2838", hat: "#4a4658", accent: "#a82c3c", outfit: "armor", accessory: "cape", eyes: "#c83a3a" }],
    ["paladin", "Paladin", { skin: SK[3], hair: "#2c2220", style: "short", shirt: "#f0e4c0", pants: "#7a6a4c", accent: "#e0a830", outfit: "armor", accessory: "cape", bodyType: "broad" }],
    ["ranger", "Ranger", { skin: SK[1], hair: "#6a4a2c", style: "hood", shirt: "#4a7a44", pants: "#5a4a34", hat: "#3c6a3c", accent: "#b89a4c", outfit: "leather", accessory: "quiver", eyes: "#4a7a3a" }],
    ["elf", "Elf Archer", { skin: SK[0], hair: "#ecdca0", style: "long", shirt: "#3f8a5c", pants: "#7a6448", accent: "#e0c060", outfit: "leather", accessory: "pointed ears", gear: ["quiver"], eyes: "#2f9a6a", bodyType: "slim" }],
    ["thief", "Thief", { skin: SK[1], hair: "#4a4a5c", style: "bandana", shirt: "#4a4458", pants: "#33303f", hat: "#a83a48", accent: "#a83a48", outfit: "leather", eyes: "#b07a2c", bodyType: "slim" }],
    ["ninja", "Ninja", { skin: SK[0], hair: "#24222e", style: "hood", shirt: "#34364c", pants: "#262838", hat: "#34364c", accent: "#b03444", outfit: "gi", accessory: "mask", eyes: "#4a6a9a", bodyType: "slim" }],
    ["monk", "Monk", { skin: SK[2], hair: "#3a2a22", style: "bald", shirt: "#e08a30", pants: "#a85c24", accent: "#8a2f2a", outfit: "gi", bodyType: "broad" }],
    ["samurai", "Samurai", { skin: SK[1], hair: "#24202a", style: "bun", shirt: "#8a2f3c", pants: "#3a3444", accent: "#e8d8b0", outfit: "gi", eyes: "#4a3a2c" }],
    ["bard", "Bard", { skin: SK[1], hair: "#c8683a", style: "hat", under: "bob", shirt: "#2f8a8a", pants: "#6a3a5c", hat: "#2f8a8a", accent: "#f0c04c", outfit: "noble", eyes: "#3a8a6a" }],
    ["witch", "Witch", { skin: SK[0], hair: "#e07038", style: "wizard", under: "long", shirt: "#3c3450", pants: "#2c2638", hat: "#3c3450", accent: "#9a4ac0", outfit: "dress", eyes: "#4aa04a" }],
    ["sage", "Sage", { skin: SK[1], hair: "#e6e6ea", style: "wizard", under: "long", shirt: "#4a78b0", pants: "#3a4c6c", hat: "#4a78b0", accent: "#f0d880", outfit: "robe", gear: ["beard"], beardLong: true }],
    ["necromancer", "Necromancer", { skin: "#d8d4c8", hair: "#e4e4ee", style: "hood", shirt: "#3a3248", pants: "#2a2434", hat: "#3a3248", accent: "#5ac07a", outfit: "robe", eyes: "#4ae07a", bodyType: "slim" }],
    ["priestess", "Priestess", { skin: SK[0], hair: "#7ab0d8", style: "long", shirt: "#f4f0ec", pants: "#d8c8b0", accent: "#d84a5c", outfit: "dress", accessory: "flower", eyes: "#3a78c0" }],
    ["king", "King", { skin: SK[1], hair: "#8a5a34", style: "short", shirt: "#a02c3c", pants: "#5a3a4a", accent: "#e8e2d8", outfit: "noble", gear: ["cape", "beard", "crown"], bodyType: "broad" }],
    ["queen", "Queen", { skin: SK[0], hair: "#e0b850", style: "long", shirt: "#6a3a8a", pants: "#5a3a6a", accent: "#f0cc60", outfit: "dress", gear: ["crown"], eyes: "#6a4a9a" }],
    ["prince", "Prince", { skin: SK[0], hair: "#e8c860", style: "swept", shirt: "#3a64b0", pants: "#e8e2d4", accent: "#e8b840", outfit: "noble", accessory: "cape", eyes: "#3a78c8" }],
    ["princess", "Princess", { skin: SK[0], hair: "#f0a0b8", style: "twintails", shirt: "#f0b0c8", pants: "#d890a8", accent: "#ffffff", outfit: "dress", gear: ["crown"], eyes: "#4a90d0" }],
    ["noble", "Noble", { skin: SK[3], hair: "#2a2020", style: "short", shirt: "#2f6a5c", pants: "#3a3440", accent: "#e8c050", outfit: "noble", accessory: "moustache" }],
    ["butler", "Butler", { skin: SK[1], hair: "#8a8a94", style: "swept", shirt: "#2e2e3a", pants: "#24242e", accent: "#4a4a5a", outfit: "coat", accessory: "glasses", bodyType: "slim" }],
    ["maid", "Maid", { skin: SK[0], hair: "#6a4a3a", style: "bun", shirt: "#33384c", pants: "#24283a", accent: "#f4f2f0", outfit: "apron", accessory: "headband" }],
    ["farmer", "Farmer", { skin: SK[2], hair: "#a8743c", style: "straw", shirt: "#c8544a", pants: "#4a6494", accent: "#a83a34", outfit: "apron", bodyType: "broad" }],
    ["blacksmith", "Blacksmith", { skin: SK[3], hair: "#241c1c", style: "bald", shirt: "#6a5a52", pants: "#3e3a40", accent: "#a85c34", outfit: "apron", accessory: "beard", bodyType: "broad" }],
    ["innkeeper", "Innkeeper", { skin: SK[0], hair: "#a84a34", style: "bun", shirt: "#4a8a7a", pants: "#6a5040", accent: "#e8c878", outfit: "apron" }],
    ["scholar", "Scholar", { skin: SK[1], hair: "#3a4a6a", style: "pixie", shirt: "#7a5a3a", pants: "#4a4048", accent: "#c8b080", outfit: "coat", accessory: "glasses" }],
    ["adventurer", "Adventurer", { skin: SK[2], hair: "#3a2820", style: "curly", shirt: "#d89a3c", pants: "#4c5c44", accent: "#a84a34", outfit: "leather", accessory: "backpack", eyes: "#6a4a2a" }],
    ["pirate", "Pirate", { skin: SK[2], hair: "#2a2026", style: "bandana", shirt: "#a83440", pants: "#34364a", hat: "#a83440", accent: "#e8bc4c", outfit: "coat", gear: ["eyepatch", "beard"] }],
    ["sailor", "Sailor", { skin: SK[1], hair: "#c08a4a", style: "bandana", shirt: "#f0f0f0", pants: "#34508a", hat: "#34508a", accent: "#34508a", outfit: "tunic" }],
    ["dancer", "Dancer", { skin: SK[3], hair: "#241a20", style: "ponytail", shirt: "#d83a6a", pants: "#a82c54", accent: "#f4c84c", outfit: "dress", accessory: "flower", eyes: "#8a5a2a" }],
    ["girl", "Girl", { skin: SK[0], hair: "#6a3a2a", style: "twintails", shirt: "#f0c04c", pants: "#d89a3a", accent: "#d84a5a", bodyType: "compact", outfit: "dress", eyes: "#4a7a4a" }],
    ["grandma", "Grandma", { skin: SK[1], hair: "#d4d4dc", style: "bun", shirt: "#8a5a7a", pants: "#6a4a5c", accent: "#d8c8a8", bodyType: "compact", outfit: "dress", accessory: "glasses" }],
    ["catfolk", "Catfolk", { skin: SK[0], hair: "#e09448", style: "pixie", shirt: "#4a7a9a", pants: "#4a4048", accent: "#e8c050", outfit: "leather", accessory: "cat ears", eyes: "#58a83a" }],
    ["angel", "Angel", { skin: SK[0], hair: "#f4e0a0", style: "curly", shirt: "#f8f6f4", pants: "#e0d8c8", accent: "#f0cc60", outfit: "robe", gear: ["wings", "halo"], eyes: "#4a90d8" }],
    ["demon", "Demon", { skin: "#c86a74", hair: "#2a1a2a", style: "swept", shirt: "#4a2c3c", pants: "#2c1e2a", accent: "#e8a040", outfit: "coat", gear: ["horns", "pointed ears"], eyes: "#e8c02c" }],
    ["goblin", "Goblin", { skin: "#7aa84a", hair: "#3a4a24", style: "bald", shirt: "#8a5c3a", pants: "#5a4430", accent: "#c8a04c", bodyType: "compact", outfit: "leather", accessory: "pointed ears", eyes: "#d8a020" }],
    ["orc", "Orc", { skin: "#6a9a54", hair: "#2a2a24", style: "mohawk", shirt: "#6a4c3c", pants: "#4a3a34", accent: "#a83c30", bodyType: "broad", outfit: "leather", gear: ["pointed ears", "tusks"], eyes: "#c83a28" }],
    ["skeleton", "Skeleton", { skin: "#e8e2cc", hair: "#e8e2cc", style: "bald", shirt: "#6a6474", pants: "#4a4454", accent: "#8a7a5c", bodyType: "slim", outfit: "tunic", noEyes: true, gear: ["skull"], eyes: "#f0803a" }],
    ["zombie", "Zombie", { skin: "#9ab08a", hair: "#4a4438", style: "short", shirt: "#7a6a5a", pants: "#4c4a54", accent: "#6a5a4a", outfit: "tunic", eyes: "#d8d040" }],
  ];

  // ---------- animals & monsters that walk the map ----------
  // They are drawn facing left; facing right is the same picture mirrored.
  const turning = (draw) => (P, dir, frame) => {
    if (dir !== 2) return draw(P, dir, frame);
    const left = A.pen(S, S);
    draw(left, 1, frame);
    P.stamp(left, 0, 0, { flip: true });
  };
  function beast(o) {
    return turning((P, dir, frame) => {
      const step = frame === 1 ? 0 : frame === 0 ? -1 : 1, lift = step ? -0.6 : 0, u = o.u || 1, base = 44, cy = base - (o.leg + o.fat) * u + lift, c = o.color;
      const tex = o.tex || null, legs = (x, y, s) => { P.fill(cap(x, cy + 2 * u, x + s, y, 1.9 * u, 1.5 * u), o.legColor || c, { r: 2.2 * u, t: -0.1 }); P.fill(ell(x + s - 0.4, y, 2 * u, 1.2 * u), o.hoof || o.legColor || c, { r: 1.6 * u, t: -0.05 }); };
      const headAt = (hx, hy, view) => {
        if (o.ears === "up") for (const s of view === "side" ? [0.6, 2.6] : [-3.4, 3.4]) P.fill(poly([[hx + (s - 2) * u, hy - 3 * u], [hx + s * 1.2 * u, hy - 9 * u], [hx + (s + 2) * u, hy - 3 * u]], 0.4), c, { r: 2.4 * u });
        if (o.horns) for (const s of view === "side" ? [1] : [-1, 1]) P.fill(curve(hx + s * 3 * u, hy - 4 * u, hx + s * 7 * u, hy - 5 * u, hx + s * 6 * u, hy - 9 * u, 1.4 * u, 0.5 * u), "#e8dcc0", { r: 1.6 });
        P.fill(ell(hx, hy, o.head * u, o.head * 0.9 * u), o.headColor || c, { r: o.head * 0.8 * u, tex });
        if (o.wool) for (let i = 0; i < 5; i++) P.fill(circ(hx + (i - 2) * 2 * u, hy - 4.6 * u + Math.abs(i - 2) * 0.8, 2.2 * u), c, { r: 2 * u });
        if (o.ears === "flop") for (const s of view === "side" ? [2.4] : [-5.2, 5.2]) P.fill(ell(hx + s * u, hy - 0.6 * u, 1.9 * u, 3.6 * u, s < 0 ? 0.3 : -0.3), o.dark || c, { r: 2 * u, t: -0.08 });
        if (view === "back") return;
        const e = [30, 22, 34];
        if (view === "side") { P.fill(ell(hx - o.head * 0.86 * u, hy + 1.8 * u, o.snout * u, 2.5 * u), o.muzzle || c, { r: 2.4 * u, e: 0.25 }); P.bar(Math.round(hx - (o.head * 0.86 + o.snout) * u), Math.round(hy + 0.4 * u), 2, 2, e); P.bar(Math.round(hx - 2.6 * u), Math.round(hy - 1.6 * u), 2, 2, e); P.put(Math.round(hx - 2.6 * u), Math.round(hy - 1.6 * u), [250, 250, 255]); } else {
          P.fill(ell(hx, hy + 2.6 * u, 3 * u, 2.4 * u), o.muzzle || c, { r: 2.4 * u, e: 0.2 }); P.bar(Math.round(hx - 1), Math.round(hy + 1.4 * u), 2, 1, e);
          for (const s of [-1, 1]) { const x = Math.round(hx + s * 2.8 * u - 0.5); P.bar(x, Math.round(hy - 1.2 * u), 1, 2, e); P.put(x + s, Math.round(hy - 1.2 * u), e); }
        }
      };
      P.shadow(24, 45, (dir === 1 || dir === 2 ? 14 : 9) * u, 2.6, 0.34);
      const wag = step * 1.6;
      if (dir === 1 || dir === 2) {
        const L = o.len * u;
        legs(24 - L * 0.62 + 2, base, step * 2.4); legs(24 + L * 0.62 + 1, base, -step * 2.4);
        if (o.tail) P.fill(curve(24 + L * 0.9, cy - 1, 24 + L + 6 * u, cy - (o.tail === "up" ? 3 : 0) * u, 24 + L + (o.tail === "up" ? 3 : 5) * u + wag, cy + (o.tail === "up" ? -11 : 6) * u, 1.8 * u, (o.tailEnd || 1) * u), o.mane || c, { r: 2 * u });
        P.fill(o.wool ? uni(ell(24, cy, L, o.fat * u), circ(24 - L * 0.6, cy - 2, 4 * u), circ(24, cy - 4 * u, 4.6 * u), circ(24 + L * 0.6, cy - 2, 4 * u)) : melt(3, ell(24 - L * 0.4, cy, L * 0.62, o.fat * u), ell(24 + L * 0.42, cy, L * 0.6, o.fat * 0.96 * u)), c, { r: o.fat * 0.9 * u, ao: 0.16, tex });
        legs(24 - L * 0.62, base, -step * 2.4); legs(24 + L * 0.62 - 1, base, step * 2.4);
        const hx = 24 - L * 0.95 - (o.neck || 0) * 0.5 * u, hy = cy - (3 + (o.neck || 0)) * u;
        if (o.neck) { P.fill(cap(24 - L * 0.6, cy - 1, hx + 1, hy, 4.4 * u, 3.2 * u), c, { r: 4 * u }); if (o.mane) P.fill(curve(hx + 4 * u, hy - 4 * u, hx + 7 * u, hy + 4 * u, 24 - L * 0.2, cy - 5 * u, 2.4 * u, 1.4 * u), o.mane, { r: 2 * u }); }
        headAt(hx, hy, "side");
      } else {
        const back = dir === 3, hy = cy - (back ? 5 : 1.5) * u - (o.neck || 0) * 0.7 * u;
        for (const s of [-1, 1]) legs(24 + s * o.fat * 0.62 * u, base - (step === s ? 1.6 : 0), 0);
        if (back) headAt(24, hy, "back");
        if (!back && o.tail === "up") P.fill(curve(26, cy - 3, 34, cy - 8 * u, 31 + wag, cy - 14 * u, 1.7 * u, 1.2 * u), o.mane || c, { r: 2 * u });
        P.fill(o.wool ? uni(ell(24, cy, o.fat * 1.1 * u, o.fat * u), circ(24 - 5 * u, cy - 2, 4 * u), circ(24 + 5 * u, cy - 2, 4 * u), circ(24, cy - 5 * u, 4 * u)) : ell(24, cy, o.fat * 0.98 * u, o.fat * 1.05 * u), c, { r: o.fat * 0.9 * u, ao: 0.14, tex });
        if (back && o.tail) P.fill(curve(24, cy, 24 + wag, cy + (o.tail === "up" ? -5 : 4) * u, 24 + wag * 2, cy + (o.tail === "up" ? -11 : 9) * u, 1.8 * u, (o.tailEnd || 1.1) * u), o.mane || c, { r: 2 * u });
        if (!back) { if (o.neck) P.fill(cap(24, cy, 24, hy, 4.2 * u, 3.4 * u), c, { r: 4 * u }); headAt(24, hy, "front"); if (o.mane) P.fill(curve(24, hy - 6 * u, 25, hy - 5 * u, 24, hy - 1.6 * u, 1.8 * u, 0.8 * u), o.mane, { r: 2 * u }); }
      }
      P.outline(0.8);
    });
  }
  const patches = (seed, k) => (x, y) => (A.cells(x + seed * 7, y + seed * 3, 8, seed, 0.9).id > 0.58 ? k : 0);
  const CREATURES = [
    ["cat", "Cat", beast({ color: "#e8a050", leg: 5, fat: 5, len: 8.4, head: 5, snout: 1.4, ears: "up", tail: "up", muzzle: "#f8ead8", u: 0.95, tex: (x) => (x % 4 === 0 ? -0.16 : 0) })],
    ["cat_black", "Black Cat", beast({ color: "#4a4658", leg: 5, fat: 5, len: 8.4, head: 5, snout: 1.4, ears: "up", tail: "up", muzzle: "#6a6478", u: 0.95 })],
    ["dog", "Dog", beast({ color: "#c08a54", dark: "#8a5a34", leg: 6, fat: 6, len: 9.4, head: 5.6, snout: 3, ears: "flop", tail: "up", muzzle: "#f0e0c8" })],
    ["wolf_wild", "Wolf", beast({ color: "#8a90a0", leg: 7, fat: 6.4, len: 11, head: 5.8, snout: 3.4, ears: "up", tail: "down", tailEnd: 2.2, muzzle: "#d8dce4", u: 1.05 })],
    ["fox", "Fox", beast({ color: "#e0702c", leg: 5.4, fat: 5, len: 9, head: 5, snout: 2.8, ears: "up", tail: "down", tailEnd: 2.8, muzzle: "#fbf2e6", legColor: "#4a3030" })],
    ["sheep", "Sheep", beast({ color: "#f0ece4", leg: 5.4, fat: 7.4, len: 9.4, head: 4.6, snout: 2, wool: true, headColor: "#5a4a48", legColor: "#5a4a48", muzzle: "#6a5a58" })],
    ["cow", "Cow", beast({ color: "#f0ece8", leg: 6.4, fat: 8.4, len: 12.4, head: 5.8, snout: 2.8, horns: true, tail: "down", tailEnd: 1.4, muzzle: "#f0b8b0", hoof: "#4a3a3a", tex: patches(5, -0.52) })],
    ["pig", "Pig", beast({ color: "#f0a8a8", leg: 4.4, fat: 7.4, len: 10.4, head: 5.6, snout: 2.2, ears: "up", muzzle: "#f8c0bc" })],
    ["horse", "Horse", beast({ color: "#a86a3c", leg: 9.6, fat: 7, len: 12, head: 5, snout: 4, neck: 9, ears: "up", tail: "down", tailEnd: 2, mane: "#4a3024", muzzle: "#c8905c", hoof: "#3a2a28", u: 1.05 })],
    ["chicken", "Chicken", turning((P, dir, frame) => {
      const step = frame === 1 ? 0 : frame === 0 ? -1 : 1, y = 34 - (step ? 0.8 : 0); P.shadow(24, 44, 8, 2.4, 0.34);
      for (const s of [-1, 1]) { const x = 24 + s * 2.6, q = step * s * (dir === 1 || dir === 2 ? 2.4 : 0); P.fill(cap(x, y + 5, x + q, 43 - (step === s ? 1.4 : 0), 0.9), "#e8a030", { r: 1 }); P.fill(cap(x + q - 2, 43.4, x + q + 1.4, 43.4, 0.7), "#e8a030", { r: 1 }); }
      if (dir === 1 || dir === 2) { P.fill(curve(29, y, 35, y - 1, 36, y - 8, 3.4, 1.4), "#f4f0e8", { r: 3 }); P.fill(ell(25, y, 8, 6.6), "#f8f5ee", { r: 6, ao: 0.14 }); P.fill(cap(20, y - 2, 18.6, y - 8, 3.6, 3.2), "#f8f5ee", { r: 3.4 }); P.fill(ell(27, y + 0.4, 4.4, 3.2, 0.3), "#e4dccc", { r: 3 }); P.fill(poly([[15.6, y - 9], [11.4, y - 7.6], [15.6, y - 6.4]]), "#f0a830", { r: 2 }); P.fill(uni(circ(18, y - 12, 1.6), circ(20.4, y - 11.6, 1.5)), "#dc3a38", { r: 2 }); P.fill(ell(16, y - 5, 1.1, 1.7), "#dc3a38", { r: 1.6 }); P.bar(17, y - 10, 1, 2, INK); } else { P.fill(ell(24, y, 7.4, 7), "#f8f5ee", { r: 6, ao: 0.14 }); if (dir === 3) P.fill(poly([[19, y + 1], [21, y - 8], [24, y - 5], [27, y - 8], [29, y + 1]], 1), "#ece6da", { r: 3 }); P.fill(ell(24, y - 7, 4, 4.4), "#f8f5ee", { r: 4 }); P.fill(cap(24, y - 12.4, 24, y - 11, 1.6), "#dc3a38", { r: 2 }); if (dir !== 3) { P.fill(poly([[22, y - 7], [26, y - 7], [24, y - 4]]), "#f0a830", { r: 2 }); P.fill(ell(24, y - 2.8, 1, 1.5), "#dc3a38", { r: 1.6 }); P.bar(21, y - 9, 1, 2, INK); P.bar(26, y - 9, 1, 2, INK); } }
      P.outline(0.8);
    })],
    ["bird", "Bluebird", turning((P, dir, frame) => { const y = 34 - (frame === 1 ? 0 : 3), f = frame === 1 ? 1 : -4; P.shadow(24, 44, 6, 2, 0.3); P.fill(curve(27, y + 1, 32, y + 1, 35, y + 3, 2.4, 1.2), "#3a78c8", { r: 2 }); P.fill(ell(24, y, 6, 5), "#4a90e0", { r: 5 }); P.fill(ell(22, y + 2, 4, 3), "#f4c890", { r: 3, e: 0 }); if (dir === 3) P.fill(ell(24, y + 1, 5, 4), "#4a90e0", { r: 4 }); P.fill(circ(20, y - 4, 4), "#4a90e0", { r: 4 }); P.fill(poly([[16.6, y - 4.6], [13, y - 3], [16.6, y - 2]]), "#f0a830", { r: 1.6 }); P.bar(18, y - 5, 1, 2, INK); P.fill(ell(26, y - 1 + f * 0.4, 4.4, 2.4, f * 0.16), "#2f66b0", { r: 2.4 }); P.outline(0.8); })],
    ["slime_blob", "Slime", (P, dir, frame) => { const q = frame === 1 ? 0 : frame === 0 ? 1.6 : -1.6; P.shadow(24, 44, 14, 3, 0.36); P.fill(melt(5, ell(24, 36 + q * 0.5, 14 + q, 8.6 - q * 0.6), ell(24, 28 + q * 1.2, 8.4 - q * 0.4, 8)), "#58b84a", { r: 10, k: 0.95 }); P.fill(ell(18.6, 26 + q, 2.6, 3.6, 0.5), "#e8ffd8", { flat: true, t: 0.2, e: 0 }); if (dir !== 3) { const k = dir === 1 ? -4 : dir === 2 ? 4 : 0; for (const s of [-1, 1]) { P.fill(ell(24 + k + s * 4.4, 33 + q, 1.9, 2.8), "#1c2a1c", { flat: true, t: -0.3, e: 0 }); P.put(23 + k + s * 4.4, 31 + q, [255, 255, 255]); } P.fill(curve(21.6 + k, 38 + q, 24 + k, 40 + q, 26.4 + k, 38 + q, 0.6, 0.6), "#1c3a1c", { flat: true, t: -0.2, e: 0 }); } P.outline(0.78); }],
    ["bat_flying", "Bat", (P, dir, frame) => { const f = frame === 1 ? 0 : frame === 0 ? -5 : 4; P.shadow(24, 44, 8, 2.2, 0.26); for (const s of [-1, 1]) P.fill(poly([[24 + s * 3, 22], [24 + s * 11, 14 + f], [24 + s * 21, 17 + f * 1.4], [24 + s * 17, 24 + f * 0.6], [24 + s * 13, 22 + f * 0.4], [24 + s * 9, 28], [24 + s * 4, 27]], 0.5), "#6a4a8a", { r: 3 }); for (const s of [-1, 1]) P.fill(poly([[24 + s * 1.4, 18], [24 + s * 5, 10], [24 + s * 6, 19]], 0.4), "#7a5a9c", { r: 2 }); P.fill(ell(24, 23, 6.4, 7), "#7a5a9c", { r: 6 }); if (dir !== 3) { for (const s of [-1, 1]) { P.fill(circ(24 + s * 2.6, 21, 1.5), "#ffd84a", { flat: true, t: 0.1, e: 0.3 }); P.put(24 + s * 2.6 - 0.5, 21, INK); } for (const s of [-1, 1]) P.fill(poly([[24 + s * 2.4, 25], [24 + s * 0.8, 25], [24 + s * 1.6, 28]]), "#ffffff", { flat: true, t: 0.2, e: 0 }); } P.outline(0.8); }],
    ["ghost_floating", "Ghost", (P, dir, frame) => { const f = frame === 1 ? 0 : frame === 0 ? -1.5 : 1.5; P.shadow(24, 44, 9, 2.2, 0.24); P.fill(melt(3, circ(24, 20 + f, 10), poly([[14, 20 + f], [34, 20 + f], [35, 37 + f], [31, 34 + f], [27.6, 39 + f], [24, 35 + f], [20.4, 39 + f], [17, 34 + f], [13, 37 + f]], 0.5)), "#dce6f8", { r: 9 }); if (dir !== 3) { const k = dir === 1 ? -3 : dir === 2 ? 3 : 0; for (const s of [-1, 1]) P.fill(ell(24 + k + s * 4, 19 + f, 1.9, 3), "#2a2a4a", { flat: true, t: -0.25, e: 0 }); P.fill(ell(24 + k, 26 + f, 2, 2.6), "#2a2a4a", { flat: true, t: -0.25, e: 0 }); } P.outline(0.6); P.glow(24, 24, 20, "#b8d0ff", 0.16); }],
  ];

  // ---------- animated map objects ----------
  const wood = "#a87244", dark = "#7d5230", tilesArt = () => A.tiles;
  const flick = (f) => [0, 0.12, -0.1][f] || 0;
  const plank = (step) => (x, y) => (y % step === 0 ? -0.18 : 0) + (hash(x >> 2, y, 3) - 0.5) * 0.12;
  /** One side of a wooden yard gate on its post, `k` = how far it has swung open (0 to 1):
   *  the free edge comes towards us, so the leaf gets narrow and its edge tall. */
  function gateLeaf(P, k, right) {
    const X = (x) => (right ? 48 - x : x), wide = 43 * Math.cos(k * 1.36), near = 7 * Math.sin(k * 1.36), end = 5 + wide;
    const side = (x) => (Math.max(0, Math.min(1, (x - 5) / Math.max(1, wide)))), quad = (x0, x1, top, low) => poly([[X(x0), top(x0)], [X(x1), top(x1)], [X(x1), low(x1)], [X(x0), low(x0)]], 0.4);
    const top = (x) => 13 - 6 * Math.sin(side(x) * 1.57) - near * 0.4 * side(x), low = (x) => 44 + near * 0.55 * side(x);
    P.shadow(24, 45, 23, 2.6, 0.32);
    const planks = 6;
    for (let i = 0; i < planks; i++) {
      const a = 5 + (wide * i) / planks, b = 5 + (wide * (i + 1)) / planks;
      P.fill(quad(a, b, top, low), ["#a06a3a", "#93602f", "#a8713f"][i % 3], { r: Math.min(2.4, (b - a) / 2), tex: plank(3) });
    }
    const beam = (from, to, c, r) => P.fill(quad(5, end, (x) => top(x) + from + (low(x) - top(x)) * 0, (x) => top(x) + to), c, { r });
    beam(6, 10, "#6e4a2e", 2);
    P.fill(quad(5, end, (x) => low(x) - 9, (x) => low(x) - 5), "#6e4a2e", { r: 2 });
    P.fill(cap(X(7), low(7) - 7, X(Math.max(8, end - 2)), top(end) + 9, 1.7), "#7a5434", { r: 2 });
    for (const v of [8, 30]) P.fill(cap(X(3), top(5) + v, X(5 + wide * 0.4), top(5 + wide * 0.4) + v, 1.2), "#4a4654", { r: 1.4, e: 0.3 });
    if (k < 0.75) P.fill(cut(circ(X(end - 4.5), 29, 3.2), circ(X(end - 4.5), 29, 1.6)), "#d8b04c", { r: 1.6 });
    P.fill(rect(right ? 42 : 0, 4, 6, 42, 1), "#7a5230", { r: 3, tex: plank(4) });
    P.fill(right ? cap(42, 4, 48, 4, 1.6) : cap(0, 4, 6, 4, 1.6), "#c89058", { r: 2 });
    P.outline();
  }
  const mix2 = (c) => A.mix ? "#" + A.mix(A.rgbOf(c), [40, 24, 40], 0.2).map((v) => Math.round(v).toString(16).padStart(2, "0")).join("") : c;

  const OBJECTS = [
    ["chest", "Chest", (P) => tilesArt().drawChest(P, false)],
    ["chest_open", "Chest (open)", (P) => tilesArt().drawChest(P, true)],
    ["sign", "Sign", (P) => tilesArt().drawSign(P)],
    ["crystal", "Crystal", (P, f) => { const y = f === 1 ? -1 : 0; P.shadow(24, 43, 12, 3.4, 0.36); tilesArt().shard(P, 24, 42 + y, 8.4, 36, 0, "#58b0f0"); P.fill(poly([[15.6, 41 + y], [32.4, 41 + y], [24, 45 + y]]), "#3a80c8", { r: 3 }); P.glow(24, 24, 22, "#a8dcff", 0.2 + (f === 1 ? 0.1 : 0)); P.outline(); }],
    ["flame", "Flame", (P, f) => { P.shadow(24, 42, 12, 3.6, 0.36); P.fill(cap(15, 40, 33, 37, 2.6), dark, { r: 3 }); P.fill(cap(15, 37, 33, 40, 2.6), dark, { r: 3 }); tilesArt().flameAt(P, 24 + (f - 1), 27, 1.9 + flick(f)); P.outline(0.5); }],
    ["savepoint", "Save Point", (P, f) => { P.fill(ell(24, 39, 17, 6.4), "#4a78c8", { flat: true, t: -0.06, tex: (x, y) => (Math.sin(Math.atan2(y - 39, x - 24) * 6 + f * 2) > 0 ? 0.14 : -0.04) }); P.fill(ell(24, 39, 11, 4), "#a8dcff", { flat: true, t: 0.08, e: 0.3 }); const y = f === 1 ? -1.5 : 0; P.fill(poly([[24, 6 + y], [33, 19 + y], [24, 34 + y], [15, 19 + y]]), "#58c0f4", { flat: true, tex: (x, v) => (x < 24 ? 0.1 : -0.14) + (v < 19 + y ? 0.12 : -0.04) }); P.fill(poly([[24, 6 + y], [27, 19 + y], [24, 34 + y], [21, 19 + y]]), "#e4f8ff", { flat: true, t: 0.1, e: 0.2 }); P.glow(24, 22, 23, "#9fe0ff", 0.24); P.outline(); }],
    ["boat", "Boat", (P, f) => { const y = f === 1 ? 0 : 1; P.fill(ell(24, 41, 20, 4), "#ffffff", { flat: true, a: 0.4, e: 0 }); P.fill(poly([[3, 26 + y], [45, 26 + y], [38, 41 + y], [10, 41 + y]], 1), "#a5683a", { r: 5, tex: plank(5) }); P.fill(ell(24, 27 + y, 20, 4.4), "#5a3820", { r: 2, t: -0.1 }); P.fill(rect(15, 24.6 + y, 18, 3.4, 1), "#c89058", { r: 2 }); P.fill(cap(3, 26 + y, 45, 26 + y, 1.3), "#d8a468", { r: 2, clip: (x, v) => v > 25 + y || x < 6 || x > 42 }); P.fill(cap(36, 30 + y, 44, 14 + y, 1.1), dark, { r: 1.6 }); P.fill(ell(44.4, 13 + y, 1.9, 4, 0.45), "#b88050", { r: 2 }); P.outline(); }],
    ["ship", "Ship", (P, f) => { const y = f === 1 ? 0 : 1, sail = (x, a, b, c) => P.fill(poly([[x - a, b + y], [x + a, b + y], [x + a + 1, c + y], [x, c + 2 + y], [x - a - 1, c + y]], 1), "#f2ead8", { r: 5, tex: (q, v) => (Math.floor(v - b) % 6 === 0 ? -0.07 : 0) }); P.fill(ell(24, 43, 21, 3.4), "#ffffff", { flat: true, a: 0.4, e: 0 }); for (const x of [15, 31]) P.fill(cap(x, 2 + y, x, 32 + y, 1.2), dark, { r: 1.6 }); sail(15, 7, 7, 14); sail(15, 8, 17, 26); sail(31, 7, 5, 13); sail(31, 8.4, 16, 26); P.fill(poly([[31, 1 + y], [40, 3 + y], [31, 5 + y]]), "#c83a44", { r: 2 }); P.fill(poly([[2, 27 + y], [8, 31 + y], [38, 31 + y], [40, 25 + y], [46, 25 + y], [41, 43 + y], [9, 43 + y]], 1), "#96582e", { r: 5, tex: plank(4) }); P.fill(cap(5, 33 + y, 42, 33 + y, 0.9), "#e0b048", { r: 1.4, e: 0.2 }); for (const x of [14, 21, 28, 35]) P.fill(circ(x, 37 + y, 1.4), "#2c1c22", { flat: true, t: -0.2, e: 0.2 }); P.outline(); }],
    ["airship", "Airship", (P, f) => { const y = f === 1 ? -1 : 0; P.shadow(24, 45, 13, 2.4, 0.26); P.fill(ell(24, 14 + y, 22, 11.5), "#e2604a", { r: 11, tex: (x) => (Math.floor((x - 2) / 7.4) % 2 ? 0.1 : -0.03) }); P.fill(poly([[41, 9 + y], [47, 3 + y], [47, 25 + y], [41, 19 + y]], 0.6), "#f0c050", { r: 3 }); for (const x of [12, 24, 36]) P.fill(cap(x, 24 + y, 24 + (x - 24) * 0.7, 32 + y, 0.6), "#d8c49a", { r: 1 }); P.fill(poly([[8, 31 + y], [40, 31 + y], [35, 41 + y], [13, 41 + y]], 1), "#a5683a", { r: 4, tex: plank(4) }); for (const x of [17, 24, 31]) P.fill(circ(x, 35.4 + y, 1.6), "#9fdcf4", { r: 2 }); const s = f === 1 ? 5 : 1.6; P.fill(ell(42.6, 36 + y, 1, s), "#d8d4cc", { r: 1.4 }); P.fill(cap(39, 36 + y, 42, 36 + y, 0.9), "#6a6474", { r: 1.4 }); P.outline(); }],
    ["door_wood", "Door", (P, f) => { const w = f <= 1 ? 30 : 48 - 18 * f; P.fill(rect(4, 0, 40, 50, 2), "#6e4a2e", { r: 3 }); P.fill(rect(9, 4, 30, 46), "#1c1428", { flat: true, t: -0.25, e: 0.6 }); P.fill(rect(9, 4, w, 46, 1), "#a06a3a", { r: 2, tex: (x) => ((x - 9) % 6 === 0 ? -0.24 : 0) }); for (const y of [12, 36]) P.fill(rect(9, y, w, 3), "#4a4654", { r: 1.5, e: 0.3 }); P.fill(circ(9 + w - 5, 27, 1.8), "#e4b84c", { r: 2 }); P.outline(); }, 1, 1],
    ["lever", "Lever", (P, f) => { P.shadow(24, 42, 13, 3.4, 0.36); P.fill(rect(13, 34, 22, 9, 2), "#767c8c", { r: 3 }); P.fill(rect(18, 32, 12, 4, 1), "#4a4e5c", { r: 2 }); const x = 13 + 11 * f, y = 13 + 4 * Math.abs(f - 1); P.fill(cap(24, 34, x, y, 1.7), "#b8bcc8", { r: 2 }); P.fill(circ(x, y - 1, 3.8), "#d8403c", { r: 4 }); P.outline(); }, 1, 0],
    ["switch_plate", "Floor Switch", (P, f) => { P.fill(rect(9, 14, 30, 27, 3), "#767c8c", { r: 3 }); P.fill(rect(13, f <= 1 ? 16 : 12 + 4 * f, 22, 19, 2), f > 1.5 ? "#5ac06a" : "#d85a48", { r: 3 }); P.outline(); }, 1, 1],
    ["campfire", "Campfire", (P, f) => { P.shadow(24, 40, 18, 5.6, 0.4); for (let i = 0; i < 9; i++) { const a = (i / 9) * 6.28; P.fill(ell(24 + Math.cos(a) * 15, 38 + Math.sin(a) * 5.4, 3.8, 2.8), "#96918c", { r: 3 }); } P.fill(cap(15, 39, 33, 34, 2.4), dark, { r: 3 }); P.fill(cap(15, 34, 33, 39, 2.4), dark, { r: 3 }); tilesArt().flameAt(P, 24 + (f - 1), 26, 1.6 + flick(f)); P.outline(0.5); }],
    ["portal", "Portal", (P, f) => { P.shadow(24, 44, 16, 3, 0.36); P.fill(ell(24, 23, 16, 21), "#7a4ae0", { flat: true, e: 0, tex: (x, y) => { const d = Math.hypot((x - 24) / 16, (y - 23) / 21), a = Math.atan2(y - 23, x - 24); return Math.sin(a * 3 + d * 10 + f * 2.1) * 0.24 + 0.3 * (1 - d); } }); P.fill(cut(ell(24, 23, 17, 22), ell(24, 23, 15, 20)), "#d8b8ff", { flat: true, t: 0.06, e: 0 }); P.outline(0.6); P.glow(24, 23, 24, "#b08aff", 0.22); }],
    ["orb", "Magic Orb", (P, f) => { const y = f === 1 ? -1 : 0; P.shadow(24, 43, 11, 3.4, 0.36); P.fill(poly([[15, 43], [18, 34], [30, 34], [33, 43]], 1), "#d8a83e", { r: 3 }); P.fill(circ(24, 23 + y, 11), "#e0588a", { r: 10, tex: (x, v) => Math.sin((x + v + f * 3) * 0.5) * 0.08 }); P.fill(ell(20, 18.6 + y, 2.8, 2), "#fff0f8", { flat: true, t: 0.2, e: 0 }); P.glow(24, 23, 19, "#ff9ac8", 0.22); P.outline(); }],
    ["treasure_pile", "Treasure Pile", (P) => { P.shadow(24, 43, 20, 3.8, 0.4); P.fill(melt(4, ell(24, 38, 20, 6), ell(23, 32, 13, 7)), "#f0c040", { r: 8, tex: (x, y) => (hash(x >> 1, y >> 1, 5) - 0.5) * 0.46 }); for (const [x, y, c] of [[15, 34, "#d83a4a"], [30, 31, "#3a90e0"], [24, 26, "#4ac070"], [35, 38, "#b05ae0"]]) P.fill(poly([[x - 3, y], [x, y - 3], [x + 3, y], [x, y + 3]]), c, { r: 2.4 }); P.fill(uni(rect(20, 20, 7, 4), cap(23.5, 23, 23.5, 27, 1)), "#ffe27a", { r: 2.4 }); P.outline(); }],
    ["sparkle", "Sparkle", (P, f) => { for (const [x, y, s] of [[24, 28, [3, 7, 4][f]], [14, 18, [5, 2, 3][f]], [35, 17, [2, 4, 6][f]]]) { P.fill(uni(poly([[x - s, y], [x, y - 1], [x + s, y], [x, y + 1]], 0.4), poly([[x, y - s], [x + 1, y], [x, y + s], [x - 1, y]], 0.4)), "#fff4b0", { flat: true, t: 0.2, e: 0 }); P.glow(x, y, s * 2, "#ffe890", 0.4); } }],
    // Two tiles wide: water turning round a dark middle, seen as flat as the sea it is in.
    ["whirlpool", "Whirlpool", (P, f) => { const turn = f * Math.PI; P.fill(ell(48, 62, 45, 31), "#2f78c4", { flat: true, a: 0.92, e: 0, tex: (x, y) => { const dx = (x - 48) / 45, dy = (y - 62) / 31, d = Math.hypot(dx, dy), a = Math.atan2(dy, dx); const arm = Math.sin(a * 3 - Math.log(d + 0.06) * 5.4 - turn); return (d - 0.72) * 0.62 + (arm > 0.72 ? 0.5 : arm > 0.3 ? 0.18 : 0) * Math.min(1, d * 1.8) + (hash(x >> 1, y >> 1, 9 + f) - 0.5) * 0.08; } }); P.fill(ell(48, 65, 7.4, 4.6), "#0c1f48", { flat: true, t: -0.16, e: 0 }); for (let i = 0; i < 9; i++) { const a = i * 0.7 + turn * 0.5, k = 0.86 + hash(i, f, 4) * 0.16; P.fill(ell(48 + Math.cos(a) * 45 * k, 62 + Math.sin(a) * 31 * k, 3.4 - (i % 3) * 0.7, 1.5), "#f4fcff", { flat: true, t: 0.12, e: 0 }); } P.glow(48, 62, 40, "#bfe8ff", 0.1); }, 2],
    ["great_bell", "Great Bell", (P, f) => { const s = [-3, 0, 3][f]; P.shadow(48, 90, 34, 5, 0.36); for (const x of [12, 84]) P.fill(cap(x, 14, x, 90, 3.6), wood, { r: 4, tex: plank(9) }); P.fill(cap(8, 14, 88, 14, 4.4), dark, { r: 4, tex: plank(7) }); for (const [x, y] of [[12, 34], [84, 34]]) P.fill(cap(x, y, x < 48 ? 28 : 68, 16, 2), dark, { r: 2 }); P.fill(cap(48, 16, 48 + s * 0.4, 28, 3), "#8a6a34", { r: 2 }); P.fill(circ(48 + s * 1.4, 78, 5), "#a87c34", { r: 5 }); P.fill(poly([[38 + s * 0.4, 28], [58 + s * 0.4, 28], [64 + s * 0.8, 40], [67 + s, 60], [75 + s * 1.2, 72], [21 + s * 1.2, 72], [29 + s, 60], [32 + s * 0.8, 40]], 5), "#d9a441", { r: 15, tex: (x, y) => (y === 62 || y === 63 || y === 44 ? -0.2 : 0) }); P.fill(cap(22 + s * 1.2, 72, 74 + s * 1.2, 72, 2.4), "#f0c868", { r: 2.4 }); P.fill(cap(39 + s * 0.6, 38, 36 + s, 58, 1.8), "#fff0b8", { flat: true, t: 0.12, e: 0 }); P.outline(); }, 2],
    // Things that stand in the way until something opens them (picture-play.ts): shut in the
    // first picture, open in the last. Side by side they join into a wide gate.
    ["gate_left", "Yard Gate (left side)", (P, f) => gateLeaf(P, f / 2, false), 1, 0],
    ["gate_right", "Yard Gate (right side)", (P, f) => gateLeaf(P, f / 2, true), 1, 0],
    ["gate_iron", "Iron Gate (sinks into the ground)", (P, f) => {
      const down = f * 21.5, above = (x, y) => y < 45, iron = "#6e7488";
      P.fill(rect(0, 42, 48, 5), "#54525e", { r: 2, tex: (x) => (x % 12 === 0 ? -0.2 : 0) });
      P.fill(rect(0, 43.6, 48, 1.8), "#17121f", { flat: true, t: -0.3, e: 0 });
      for (const x of [4, 12, 20, 28, 36, 44]) {
        P.fill(cap(x, 9 + down, x, 60 + down, 1.5), iron, { r: 1.8, clip: above });
        P.fill(poly([[x - 2.6, 10 + down], [x, 2 + down], [x + 2.6, 10 + down]], 0.4), "#98a0b8", { r: 2, clip: above });
      }
      for (const y of [16, 32]) P.fill(rect(-3, y + down, 54, 3.4), iron, { r: 1.8, clip: above });
      for (const x of [4, 12, 20, 28, 36, 44]) for (const y of [17.7, 33.7]) P.fill(circ(x, y + down, 1.5), "#c4cadc", { r: 1.6, e: 0.3, clip: above });
      P.outline();
    }, 1, 0],
    ["thorn_wall", "Thorn Wall (withers away)", (P, f) => {
      const k = f / 2, stand = 1 - 0.86 * k, y = (v) => 45 - (45 - v) * stand, bark = k < 0.3 ? "#5b4a3c" : k < 0.65 ? "#6a5644" : "#75665a", leaf = k < 0.3 ? "#4c8a45" : k < 0.65 ? "#84803e" : "#8a7048";
      P.shadow(24, 44, 22, 3.6, 0.36);
      const vines = [[-3, 45, 8, 6, 22, 12], [6, 46, 2, 16, 20, 2], [14, 46, 30, 30, 26, 4], [26, 46, 14, 20, 36, 8], [34, 46, 46, 24, 30, 12], [51, 45, 40, 4, 24, 16], [-2, 30, 22, 20, 50, 28], [-2, 18, 26, 34, 50, 14]];
      vines.forEach(([a, b, c, d, u, v], i) => {
        P.fill(curve(a, y(b), c, y(d), u, y(v), 2.3 - k * 0.7, 1.3 - k * 0.5), i % 2 ? bark : mix2(bark), { r: 3 });
        for (const q of [0.22, 0.42, 0.62, 0.82]) {
          const x = (1 - q) * (1 - q) * a + 2 * q * (1 - q) * c + q * q * u, z = (1 - q) * (1 - q) * b + 2 * q * (1 - q) * d + q * q * v, s = i % 2 ? 1 : -1, long = 5.6 * (1 - 0.5 * k);
          P.fill(poly([[x - 1.4, y(z)], [x + s * long, y(z - 3.4)], [x + 1.4, y(z + 1.4)]], 0.2), "#d8c8a4", { r: 1.4, e: 0.35 });
        }
      });
      if (k < 0.8) for (const [x, v, a] of [[9, 14, 0.5], [21, 25, -0.6], [33, 17, 0.9], [41, 31, -0.3], [15, 37, 0.2], [29, 39, -0.8]]) P.fill(ell(x, y(v), 4.4 * (1 - k * 0.6), 2.3 * (1 - k * 0.4), a), leaf, { r: 2.4 });
      if (k < 0.5) for (const [x, v] of [[13, 20], [36, 12], [25, 33]]) { P.fill(circ(x, y(v), 2.9), "#c23a6c", { r: 3 }); P.fill(circ(x, y(v), 1), "#f6c0d0", { flat: true, e: 0 }); }
      P.outline();
    }, 1, 0],
  ];

  const HAIR = ["spiky", "long", "short", "bob", "ponytail", "mohawk", "hat", "hood", "bald", "swept", "pixie", "curly", "afro", "braids", "bun", "twintails", "wizard", "straw", "helmet", "bandana"];
  A.people = { PEOPLE, CREATURES, OBJECTS, HAIR, OUTFITS, ACCESSORIES, FACE, POSES: Object.keys(POSES), beast, sprite, posed, person, portrait };
})();
