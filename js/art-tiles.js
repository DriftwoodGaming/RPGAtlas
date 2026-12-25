/* RPGAtlas — js/art-tiles.js
   Every built-in map tile. Three kinds live here:

   - ground   painted in map space from a pattern four cells wide, so a field of
              grass never shows a repeating stamp, and neighbouring grounds blend
              (grass creeps over a path, land gets a bank where it meets water);
   - joined   walls, roofs, fences, hedges, tables… that look at the cells next to
              them and draw their own ends, corners, caps and eaves;
   - objects  stand-alone things with a few natural variations.

   EXTRA lists the tiles beyond the original 58; js/assets.js gives those a
   per-project id exactly like imported art, so old maps keep every tile they had.
   js/art-tiles-land.js (grounds, walls, roofs) and js/art-tiles-things.js (props)
   add many more with the painters shared through AtlasArt.tileKit below.
   GPL-3.0-or-later (see LICENSE). */
"use strict";

(() => {
  const A = AtlasArt;
  const { clamp, lerp, ramp, tone, hash, noise, cells, mix, rgbOf, wrap, ell, circ, box, rect, cap, poly, uni, melt, cut, curve } = A;
  const S = 48;
  const INK = [22, 14, 38];
  const defs = {};
  const N = 1, E = 2, SO = 4, W = 8;

  // ---------- ground helpers ----------
  function ground(P, ox, oy, fn) {
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) P.put(x, y, fn(ox + x, oy + y));
  }
  // Visit a jittered point per lattice cell, including ones just off this tile.
  function scatter(P, ox, oy, size, seed, prob, fn) {
    const n = A.PERIOD / size, m = 14;
    for (let cy = Math.floor((oy - m) / size); cy <= (oy + S + m) / size; cy++) for (let cx = Math.floor((ox - m) / size); cx <= (ox + S + m) / size; cx++) {
      const a = wrap(cx, n), b = wrap(cy, n);
      if (hash(a, b, seed) > prob) continue;
      const u = hash(a, b, seed + 1), v = hash(a, b, seed + 2);
      fn(Math.floor((cx + u) * size) - ox, Math.floor((cy + v) * size) - oy, hash(a, b, seed + 3), hash(a, b, seed + 4));
    }
  }
  const rough = (X, Y, seed) => (noise(X, Y, 48, seed) - 0.5) * 0.5 + (noise(X, Y, 16, seed + 1) - 0.5) * 0.35 + (noise(X, Y, 6, seed + 2) - 0.5) * 0.2;
  const grain = (X, Y, seed) => hash(wrap(X, 192), wrap(Y, 192), seed) - 0.5;
  function bricks(X, Y, w, h, shift, seed) {
    const row = Math.floor(Y / h), off = wrap(row, 2) * shift, col = Math.floor((X + off) / w);
    return { u: X + off - col * w, v: Y - row * h, id: hash(wrap(col, 192 / w), wrap(row, 192 / h), seed), w, h };
  }
  // Bevel for one brick: 0 mortar, otherwise a tone.
  function bevel(b, base, spread, gap) {
    gap = gap == null ? 1 : gap;
    if (b.u < gap || b.v < gap) return null;
    let t = base + (b.id - 0.5) * spread;
    if (b.v < gap + 1 || b.u < gap + 1) t += 0.13;
    if (b.v >= b.h - 1 || b.u >= b.w - 1) t -= 0.14;
    return t;
  }

  // ---------- grass family ----------
  function tuft(P, x, y, rmp, a) {
    const s = a < 0.5 ? 1 : -1;
    P.put(x, y, rmp[2]); P.put(x + s, y, rmp[2]);
    P.put(x, y - 1, rmp[5]); P.put(x - s, y - 1, rmp[4]); P.put(x + s, y - 1, rmp[5]);
    P.put(x - s, y - 2, rmp[6]); P.put(x + 2 * s, y - 2, rmp[6]);
    if (a > 0.3 && a < 0.7) P.put(x, y - 2, rmp[5]);
  }
  function flower(P, x, y, c, big) {
    const r = ramp(c), mid = rgbOf("#ffd95e");
    P.put(x, y + 2, [38, 84, 38]); P.put(x + 1, y + 2, [28, 62, 34]);
    P.put(x - 1, y, r[5]); P.put(x + 1, y, r[4]); P.put(x, y - 1, r[7]); P.put(x, y + 1, r[3]); P.put(x, y, mid);
    if (big) { P.put(x - 1, y - 1, r[6]); P.put(x + 1, y - 1, r[6]); P.put(x - 1, y + 1, r[3]); P.put(x + 1, y + 1, r[3]); P.put(x - 2, y, r[5]); P.put(x + 2, y, r[4]); }
  }
  function grassy(color, seed, o) {
    o = o || {};
    return (P, ox, oy) => {
      const r = ramp(color);
      ground(P, ox, oy, (X, Y) => tone(r, 0.56 + rough(X, Y, seed) * 0.42 + grain(X, Y, seed) * 0.05, X, Y, 0.55));
      scatter(P, ox, oy, 8, seed + 20, o.tufts == null ? 0.5 : o.tufts, (x, y, a) => tuft(P, x, y, r, a));
      if (o.leaves) scatter(P, ox, oy, 6, seed + 30, 0.5, (x, y, a, b) => {
        const q = ramp(o.leaves[Math.floor(a * o.leaves.length)]);
        P.put(x, y, q[5]); P.put(x + 1, y, q[4]); if (b > 0.4) P.put(x + (b > 0.7 ? 1 : 0), y - 1, q[6]); P.put(x + 1, y + 1, q[1]);
      });
      if (o.flowers) scatter(P, ox, oy, 12, seed + 40, o.density || 0.5, (x, y, a, b) =>
        flower(P, x, y, o.flowers[Math.floor(clamp(noise(wrap(x + ox, 192), wrap(y + oy, 192), 48, seed + 5) * 1.6 - 0.3 + (a - 0.5) * 0.4, 0, 0.999) * o.flowers.length)], b > 0.45));
    };
  }
  function blades(color, seed, o) {
    o = o || {};
    return (P, ox, oy) => {
      const r = ramp(color);
      ground(P, ox, oy, (X, Y) => tone(r, 0.3 + rough(X, Y, seed) * 0.3, X, Y, 0.6));
      const n = 192;
      for (let gy = oy - 2; gy < oy + S + 14; gy++) {
        if (gy % 4) continue;
        for (let gx = ox - 4; gx < ox + S + 4; gx += 1) {
          if (wrap(gx + (gy / 4 % 2 ? 1 : 0), 3)) continue;
          const a = hash(wrap(gx, n), wrap(gy, n), seed + 9), b = hash(wrap(gx, n), wrap(gy, n), seed + 10);
          const len = 6 + Math.floor(a * 6), lean = Math.round((b - 0.5) * 4), lift = (noise(gx, gy, 48, seed + 3) - 0.5) * 0.25;
          for (let i = 0; i < len; i++) {
            const t = i / len;
            P.put(gx - ox + Math.round(lean * t * t), gy - oy - i, tone(r, 0.26 + t * 0.52 + lift + (b - 0.5) * 0.1, 0, 0));
          }
          if (o.ear && a > 0.35) {
            const q = ramp(o.ear), tx = gx - ox + lean, ty = gy - oy - len;
            for (let i = 0; i < 4; i++) { P.put(tx, ty - i, q[6 - (i % 2)]); P.put(tx + 1, ty - i, q[3 + (i % 2)]); }
          }
        }
      }
    };
  }

  // ---------- earth family ----------
  function pebble(P, x, y, r, a) {
    P.put(x, y, r[6]); P.put(x + 1, y, r[5]); P.put(x, y + 1, r[4]); P.put(x + 1, y + 1, r[3]);
    if (a > 0.5) { P.put(x + 2, y, r[4]); P.put(x + 2, y + 1, r[2]); }
    P.put(x, y + 2, r[1]); P.put(x + 1, y + 2, r[1]);
  }
  function earth(color, seed, o) {
    o = o || {};
    return (P, ox, oy) => {
      const r = ramp(color), st = ramp(o.stone || mix(color, "#a8a294", 0.55).reduce((s, v) => s + Math.round(v).toString(16).padStart(2, "0"), "#"));
      ground(P, ox, oy, (X, Y) => {
        let t = 0.57 + rough(X, Y, seed) * (o.rough || 0.42) + grain(X, Y, seed) * 0.1;
        if (o.ripple) t += Math.sin((Y + noise(X, Y, 48, seed + 5) * 22 + noise(X, Y, 16, seed + 6) * 5) * 0.785) * 0.055;
        if (o.furrow) { const f = wrap(Y, 12); t += f < 2 ? 0.12 : f < 5 ? 0.03 : f > 8 ? -0.2 : -0.05; }
        if (o.wet) { const w = noise(X, Y, 24, seed + 8); if (w > 0.62) t += w > 0.66 ? -0.16 : -0.05; if (w > 0.72 && noise(X, Y, 6, seed + 9) > 0.62) t += 0.4; }
        return tone(r, t, X, Y, 0.5);
      });
      if (o.pebbles) scatter(P, ox, oy, 12, seed + 11, o.pebbles, (x, y, a) => pebble(P, x, y, st, a));
      if (o.specks) scatter(P, ox, oy, 6, seed + 12, o.specks, (x, y, a) => { P.put(x, y, r[a > 0.5 ? 6 : 2]); });
      if (o.sprout) scatter(P, ox, oy, 24, seed + 13, o.sprout, (x, y, a) => tuft(P, x, y, ramp("#6d9a45"), a));
    };
  }
  // Rounded stones packed in a Worley pattern.
  function stones(color, size, seed, o) {
    o = o || {};
    return (P, ox, oy) => {
      const r = ramp(color), gapC = ramp(o.gap || color), low = o.gapTone == null ? 0.14 : o.gapTone;
      ground(P, ox, oy, (X, Y) => {
        const c = cells(X + 0.5, Y + 0.5, size, seed, o.jitter), g = c.f2 - c.f1;
        if (g < (o.mortar || 1.6)) return tone(gapC, low + grain(X, Y, seed) * 0.12, X, Y, 0.3);
        const dome = clamp((-c.dx * 0.5 - c.dy * 0.75) / size, -0.5, 0.5) * (o.dome == null ? 0.5 : o.dome);
        let t = 0.54 + (c.id - 0.5) * (o.spread || 0.24) + dome + rough(X, Y, seed) * 0.18 + grain(X, Y, seed) * 0.05;
        if (g < (o.mortar || 1.6) + 1.2) t += c.dy > 0 ? -0.12 : 0.08;
        return tone(r, t, X, Y, 0.45);
      });
      if (o.moss) moss(P, ox, oy, seed + 50, o.moss);
      if (o.after) o.after(P, ox, oy);
    };
  }
  function moss(P, ox, oy, seed, amount) {
    const r = ramp("#5f8a3c");
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const X = x + ox, Y = y + oy, v = noise(X, Y, 24, seed) * 0.6 + noise(X, Y, 6, seed + 1) * 0.4;
      if (v > 1 - amount) P.put(x, y, tone(r, 0.42 + (v - 1 + amount) * 1.4 + grain(X, Y, seed) * 0.12, X, Y, 0.6));
    }
  }

  // ---------- liquids ----------
  function liquid(color, seed, o) {
    o = o || {};
    const size = o.size || 24;
    return (P, ox, oy) => {
      const r = ramp(color), hi = ramp(o.line || color);
      ground(P, ox, oy, (X, Y) => {
        const wx = (noise(X, Y, 24, seed + 3) - 0.5) * 12, wy = (noise(X, Y, 24, seed + 4) - 0.5) * 9;
        const c = cells(wrap(X + wx, 192), wrap((Y + wy) * 1, 192), size, seed, 0.9), g = c.f2 - c.f1;
        // The ripple net swells and thins out, so it reads as light on water.
        const base = (o.base || 0.5) + rough(X, Y, seed) * 0.26, live = noise(X, Y, 24, seed + 6) * 0.7 + noise(X, Y, 8, seed + 7) * 0.3;
        const w = (o.width || 2) * clamp((live - 0.5) * 3, 0, 1), swell = Math.sin((Y + noise(X, Y, 48, seed + 8) * 30) * 0.262) * 0.03;
        if (w > 0.25 && g < w) return tone(hi, base + (o.lift || 0.1) + (live - 0.5) * 0.3, X, Y, 0.4);
        if (g < w + 2.2) return tone(r, base + 0.07 + swell, X, Y, 0.6);
        return tone(r, base + swell - clamp(g / size, 0, 0.6) * 0.1, X, Y, 0.6);
      });
      if (o.after) o.after(P, ox, oy);
    };
  }

  // ---------- floors & faces ----------
  function brickwork(color, w, h, shift, seed, o) {
    o = o || {};
    return (P, ox, oy) => {
      const r = ramp(color), m = ramp(o.mortar || color);
      ground(P, ox, oy, (X, Y) => {
        const b = bricks(X, Y, w, h, shift, seed), t = bevel(b, o.base || 0.55, o.spread == null ? 0.22 : o.spread, o.gap);
        if (t == null) return tone(m, (o.low == null ? 0.18 : o.low) + grain(X, Y, seed) * 0.08, X, Y, 0.3);
        let q = t + rough(X, Y, seed + 4) * 0.22 + grain(X, Y, seed) * 0.08;
        if (o.cracks && b.id > 0.8) { const c = Math.abs(noise(X, Y, 12, seed + 8) - 0.5); if (c < 0.03) q -= 0.28; }
        return tone(b.id > 0.9 && o.odd ? ramp(o.odd) : r, q, X, Y, 0.4);
      });
      if (o.moss) moss(P, ox, oy, seed + 50, o.moss);
    };
  }
  function planks(color, seed, o) {
    o = o || {};
    const wide = o.wide || 12;
    return (P, ox, oy) => {
      const r = ramp(color);
      ground(P, ox, oy, (X0, Y0) => {
        const X = o.up ? Y0 : X0, Y = o.up ? X0 : Y0, row = Math.floor(Y / wide), v = Y - row * wide;
        const rowId = wrap(row, 192 / wide), start = Math.floor(hash(rowId, 3, seed) * 96), L = o.length || 96;
        const col = Math.floor((X + start) / L), u = X + start - col * L, id = hash(wrap(col, 192 / L), rowId, seed + 1);
        if (v === 0) return r[1];
        if (u < 1 && !o.whole) return r[1];
        let t = 0.55 + (id - 0.5) * 0.2 + (noise(X, Y * 4, 24, seed + 2) - 0.5) * 0.22 + (noise(X, Y * 8, 48, seed + 3) - 0.5) * 0.2;
        if (v === 1) t += 0.13; else if (v === wide - 1) t -= 0.12;
        if (!o.whole && (u === 3 || u === L - 3) && (v === 3 || v === wide - 3)) t = 0.12;
        return tone(r, t, X, Y, 0.35);
      });
    };
  }
  function slabs(color, size, seed, o) { return brickwork(color, size, size, o && o.shift != null ? o.shift : size / 2, seed, o); }

  function weave(color, trim, seed) {
    const r = ramp(color), g = ramp(trim);
    return (P, ox, oy) => ground(P, ox, oy, (X, Y) => {
      const u = wrap(X, 24) - 12, v = wrap(Y, 24) - 12, m = Math.abs(u) + Math.abs(v);
      const t = 0.5 + (wrap(X + Y, 2) ? 0.03 : -0.03) + rough(X, Y, seed) * 0.12;
      if (m === 11) return tone(g, 0.5 + (v < 0 ? 0.12 : -0.05), X, Y);
      if (m <= 3 && m >= 1) return tone(g, 0.62 - (v + u) * 0.04, X, Y);
      if (m === 7) return tone(r, t + 0.16, X, Y);
      return tone(r, t, X, Y);
    });
  }

  // ---------- definitions: ground ----------
  /* prio: higher grounds spill over lower ones; grp: members never edge each other;
     edge: how the spill looks ("grass" | "earth" | "snow"); wet: a liquid (gets banks). */
  function groundTile(key, prio, grp, paint, o) { defs[key] = Object.assign({ kind: "ground", key, prio, grp, paint, vars: 16 }, o || {}); }

  groundTile("grass", 30, "grass", grassy("#5b9a40", 1), { edge: "grass" });
  groundTile("flowers", 30, "grass", grassy("#5b9a40", 1, { flowers: ["#f4f1ea", "#f4c53d", "#e8648c", "#8f74e0"], density: 0.62 }), { edge: "grass" });
  groundTile("tallgrass", 34, "tall", blades("#569a42", 7), { edge: "grass", reach: 10 });
  groundTile("dirt", 14, "dirt", earth("#94683f", 20, { pebbles: 0.3, specks: 0.3 }), { edge: "earth" });
  groundTile("sand", 18, "sand", earth("#dcbd79", 30, { ripple: true, rough: 0.2, specks: 0.16, pebbles: 0.05 }), { edge: "earth" });
  groundTile("path", 16, "path", earth("#b7935f", 40, { pebbles: 0.62, specks: 0.3, rough: 0.34, stone: "#b8ab95" }), { edge: "earth" });
  groundTile("water", 3, "water", liquid("#3b87c4", 50, { line: "#58a4d8", base: 0.52, lift: 0.08 }), { wet: true });
  groundTile("deepwater", 1, "deep", liquid("#2460a0", 55, { line: "#3274b2", base: 0.46, size: 32, lift: 0.04, width: 1.4 }), { wet: true });
  groundTile("stonefloor", 6, "stonefloor", slabs("#9a9a9e", 24, 60, { cracks: true, spread: 0.16 }), {});
  groundTile("woodfloor", 0, "woodfloor", planks("#ab7a45", 65), {});
  groundTile("carpet", 0, "carpet", weave("#a5303c", "#d9a441", 70), { cls: "carpet", border: "#d9a441", base: "#a5303c" });
  groundTile("cavefloor", 8, "cave", (P, ox, oy) => {
    const r = ramp("#6d6472");
    ground(P, ox, oy, (X, Y) => {
      const c = cells(X, Y, 32, 71, 0.95), f = c.f2 - c.f1;
      return tone(r, 0.5 + (c.id - 0.5) * 0.12 - clamp((c.dx + c.dy * 1.4) / 90, -0.14, 0.14) + rough(X, Y, 72) * 0.32 + (f < 1.2 ? -0.16 : 0), X, Y, 0.5);
    });
    scatter(P, ox, oy, 16, 75, 0.4, (x, y, a) => pebble(P, x, y, r, a));
  }, { edge: "earth" });
  groundTile("mushroom", 8, "cave", (P, ox, oy) => {
    defs.cavefloor.paint(P, ox, oy);
    scatter(P, ox, oy, 16, 78, 0.55, (x, y, a, b) => {
      const c = b < 0.5 ? "#b45a9c" : b < 0.8 ? "#58b0a8" : "#d98a4a", s = a > 0.5 ? 3 : 2;
      P.fill(cap(x, y, x, y - s, 1.2, 1), "#e6dcc4", { r: 2 });
      P.fill(ell(x + 0.5, y - s - 1, s + 1.4, s), c, { r: 3, clip: (q, v) => v <= y - s });
      P.put(x - 1, y - s - 2, [250, 240, 250]);
    });
  }, { edge: "earth" });
  groundTile("lava", 2, "lava", (P, ox, oy) => {
    const crust = ramp("#5a2c2a"), hot = ramp("#f2862c");
    ground(P, ox, oy, (X, Y) => {
      const wx = (noise(X, Y, 24, 83) - 0.5) * 14, c = cells(wrap(X + wx, 192), wrap(Y - wx * 0.6, 192), 24, 81, 0.9), g = c.f2 - c.f1;
      if (g < 2.6) return tone(hot, 0.98 - g * 0.1 + noise(X, Y, 12, 84) * 0.14, X, Y, 0.4);
      if (g < 5) return tone(hot, 0.5 - (g - 2.6) * 0.14 + grain(X, Y, 85) * 0.1, X, Y, 0.7);
      return tone(crust, 0.42 + (c.id - 0.5) * 0.2 - (c.dx + c.dy) / 80 + rough(X, Y, 86) * 0.4, X, Y, 0.5);
    });
  }, { wet: true, molten: true });
  groundTile("snow", 40, "snow", (P, ox, oy) => {
    const r = ramp("#dfeaf4");
    ground(P, ox, oy, (X, Y) => tone(r, 0.76 + rough(X, Y, 90) * 0.42 + Math.sin((X * 0.4 + Y + noise(X, Y, 48, 92) * 40) * 0.13) * 0.05, X, Y, 0.6));
    scatter(P, ox, oy, 12, 93, 0.25, (x, y) => P.put(x, y, [255, 255, 255]));
    scatter(P, ox, oy, 24, 94, 0.3, (x, y) => { P.put(x, y, r[4]); P.put(x + 1, y, r[4]); P.put(x + 2, y + 1, r[4]); });
  }, { edge: "snow", reach: 9 });
  groundTile("ice", 5, "ice", (P, ox, oy) => {
    const r = ramp("#97cfe6");
    ground(P, ox, oy, (X, Y) => {
      const c = cells(X, Y, 48, 95, 0.9), glare = wrap(X + Y + Math.floor(noise(X, Y, 48, 96) * 10), 48);
      return tone(r, 0.62 + rough(X, Y, 97) * 0.22 + (c.f2 - c.f1 < 0.9 ? 0.3 : 0) + (glare < 4 || (glare > 7 && glare < 9) ? 0.12 : 0), X, Y, 0.4);
    });
  }, { wet: true, still: true });
  groundTile("swamp", 4, "swamp", liquid("#4c5f36", 100, { line: "#7f9147", base: 0.42, size: 32, lift: 0.1, after(P, ox, oy) {
    scatter(P, ox, oy, 12, 104, 0.4, (x, y, a) => { const r = ramp("#7f9a3f"); P.put(x, y, r[5]); P.put(x + 1, y, r[4]); P.put(x, y + 1, r[2]); if (a > 0.6) { P.put(x + 2, y, r[5]); P.put(x + 1, y + 1, r[3]); } });
    scatter(P, ox, oy, 32, 106, 0.5, (x, y) => { P.fill(circ(x, y, 2), "#8a9a5a", { r: 2, k: 1, e: 0 }); P.put(x - 1, y - 1, [214, 224, 170]); });
  } }), { wet: true });
  groundTile("crystalfloor", 9, "crystalfloor", stones("#4b3a6e", 24, 110, { gapTone: 0.05, dome: 0.3, mortar: 1.2, after(P, ox, oy) {
    scatter(P, ox, oy, 16, 112, 0.42, (x, y, a, b) => {
      const r = ramp(b < 0.5 ? "#c65fe0" : "#58b8ea"), h = 3 + Math.floor(a * 4);
      for (let i = 0; i < h; i++) { P.put(x, y - i, r[7 - Math.floor((i / h) * 2)]); P.put(x + 1, y - i, r[3]); }
      P.put(x, y - h, r[7]); P.put(x - 1, y, r[4]); P.put(x + 2, y, r[2]);
    });
  } }), { edge: "earth" });
  groundTile("checkered", 0, "checkered", (P, ox, oy) => {
    const a = ramp("#e2ddd2"), b = ramp("#494553");
    ground(P, ox, oy, (X, Y) => {
      const u = wrap(X, 24), v = wrap(Y, 24), dark = (Math.floor(X / 24) + Math.floor(Y / 24)) & 1, r = dark ? b : a;
      if (!u || !v) return tone(b, 0.2, X, Y);
      const vein = Math.abs(noise(X, Y, 24, 120) * 0.7 + noise(X, Y, 8, 121) * 0.3 - 0.5) < 0.022;
      return tone(r, 0.6 + rough(X, Y, 122) * 0.16 + (u === 1 || v === 1 ? 0.13 : u === 23 || v === 23 ? -0.12 : 0) + (vein ? (dark ? 0.16 : -0.14) : 0), X, Y, 0.3);
    });
  });
  groundTile("brickfloor", 6, "brickfloor", brickwork("#b06249", 24, 12, 12, 125, { mortar: "#8a7a6c", low: 0.4, spread: 0.3 }), {});
  groundTile("waterlily", 3, "water", (P, ox, oy) => {
    defs.water.paint(P, ox, oy);
    const v = Math.floor(ox / 48) + Math.floor(oy / 48) * 4, spots = [[17, 28, 9], [34, 16, 7], [35, 37, 5]];
    spots.forEach(([x, y, r], i) => {
      x += Math.round((hash(v, i, 130) - 0.5) * 8); y += Math.round((hash(v, i, 131) - 0.5) * 6);
      P.fill(cut(ell(x, y + 1.5, r, r * 0.72), circ(-99, 0, 1)), "#173f66", { flat: true, t: -0.2, a: 0.5, e: 0 });
      const an = hash(v, i, 132) * 6.28;
      P.fill(cut(ell(x, y, r, r * 0.72), poly([[x, y], [x + Math.cos(an) * 20, y + Math.sin(an) * 20], [x + Math.cos(an + 0.6) * 20, y + Math.sin(an + 0.6) * 20]])), "#4f9a48",
        { r: 2.5, k: 0.7, tex: (q, w) => (Math.abs(Math.sin(Math.atan2(w - y, q - x) * 4)) < 0.16 ? 0.12 : 0) });
      if (i === 0) for (const [dx, dy, c] of [[-3, 0, 4], [3, 0, 3], [-2, -2, 5], [2, -2, 5], [0, -3, 6], [0, 0, 6]]) P.fill(ell(x + dx, y - 2 + dy, 2, 2.4), "#ee8fb8", { r: 2, t: (c - 5) * 0.06, e: 0.3 });
      if (i === 0) P.put(x, y - 2, [255, 226, 120]);
    });
  }, { wet: true });

  // extra grounds
  groundTile("grass_lush", 31, "lush", grassy("#3f8a46", 140, { tufts: 0.7 }), { edge: "grass" });
  groundTile("grass_dry", 29, "dry", grassy("#a9a04a", 145, { tufts: 0.55 }), { edge: "grass" });
  groundTile("grass_autumn", 32, "autumn", grassy("#b08a3a", 150, { leaves: ["#d8652c", "#e0a030", "#b8402c"] }), { edge: "grass" });
  groundTile("forest_floor", 28, "forestfloor", grassy("#5a6e3a", 155, { tufts: 0.3, leaves: ["#8a5c34", "#a8743a", "#6a7a3a"] }), { edge: "grass" });
  groundTile("meadow", 30, "grass", grassy("#5b9a40", 1, { flowers: ["#f6f2ea", "#ffd84a", "#f08a3a", "#e85a7a", "#c070e0", "#6a90f0"], density: 0.98 }), { edge: "grass" });
  groundTile("magic_grass", 33, "magic", grassy("#3f8f8a", 160, { flowers: ["#9ff0e0", "#c8a0ff", "#f0f0a0"], density: 0.35 }), { edge: "grass" });
  groundTile("wheat", 35, "wheat", blades("#c79a3c", 165, { ear: "#e8c258" }), { edge: "grass", reach: 7 });
  groundTile("mud", 12, "mud", earth("#6f4f36", 170, { wet: true, specks: 0.2 }), { edge: "earth" });
  groundTile("gravel", 15, "gravel", stones("#9c968c", 6, 175, { mortar: 0.9, spread: 0.5, dome: 0.3, gapTone: 0.2 }), { edge: "earth" });
  groundTile("ash", 13, "ash", earth("#6a666a", 180, { specks: 0.4, pebbles: 0.2, rough: 0.5 }), { edge: "earth" });
  groundTile("tilled", 17, "tilled", earth("#7d5334", 185, { furrow: true, rough: 0.2, specks: 0.2 }), { edge: "earth", reach: 4 });
  groundTile("crops", 17, "tilled", (P, ox, oy) => {
    defs.tilled.paint(P, ox, oy);
    const r = ramp("#5fa83f");
    for (let gy = 6; gy < 60; gy += 12) for (let gx = 6; gx < 54; gx += 12) {
      const id = hash(wrap(ox + gx, 192), wrap(oy + gy, 192), 188), x = gx + Math.round(id * 2 - 1), y = gy;
      P.fill(ell(x - 3, y - 2, 3.4, 1.8, 0.5), r, { r: 2 }); P.fill(ell(x + 3, y - 2, 3.4, 1.8, -0.5), r, { r: 2, t: -0.08 });
      P.fill(ell(x, y - 4, 2, 3.4), r, { r: 2, t: 0.08 });
      if (id > 0.55) P.fill(circ(x, y - 1, 1.8), id > 0.78 ? "#e2553a" : "#f0a83a", { r: 2 });
    }
  }, { edge: "earth", reach: 4 });
  groundTile("shallows", 5, "shallows", liquid("#66bcc8", 190, { line: "#a4e2e2", base: 0.58 }), { wet: true });
  groundTile("poison", 4, "poison", liquid("#7b3f9a", 195, { line: "#c56be0", base: 0.46, after(P, ox, oy) {
    scatter(P, ox, oy, 24, 197, 0.6, (x, y, a) => { P.fill(circ(x, y, 1.5 + a * 1.5), "#b45fd8", { r: 2, e: 0.2 }); P.put(x - 1, y - 1, [244, 214, 255]); });
  } }), { wet: true });
  groundTile("cobblestone", 7, "cobble", stones("#a39c94", 12, 200, { spread: 0.2, dome: 0.5, gap: "#6e645c", gapTone: 0.4, mortar: 1.4 }), {});
  groundTile("flagstone", 7, "flag", stones("#a99f8c", 24, 205, { spread: 0.2, dome: 0.2, mortar: 2.4, gap: "#5f8a3f", gapTone: 0.42 }), {});
  groundTile("marble", 0, "marble", (P, ox, oy) => {
    const r = ramp("#dcd8d6"), g = ramp("#c79a4a");
    ground(P, ox, oy, (X, Y) => {
      const u = wrap(X, 48), v = wrap(Y, 48), m = Math.min(u, 47 - u) + Math.min(v, 47 - v);
      if (!u || !v) return tone(r, 0.24, X, Y);
      if (m < 7) return m === 6 ? tone(g, 0.62, X, Y) : tone(ramp("#5c6f8c"), 0.55 + rough(X, Y, 211) * 0.2, X, Y);
      const vein = Math.abs(noise(X, Y, 48, 212) * 0.6 + noise(X, Y, 12, 213) * 0.4 - 0.5);
      return tone(r, 0.72 + rough(X, Y, 214) * 0.14 - (vein < 0.02 ? 0.2 : vein < 0.045 ? 0.08 : 0) + (u === 1 || v === 1 ? 0.12 : 0), X, Y, 0.4);
    });
  });
  groundTile("darkwood", 0, "darkwood", planks("#6e4630", 215), {});
  groundTile("parquet", 0, "parquet", (P, ox, oy) => {
    const r = ramp("#bd8748");
    ground(P, ox, oy, (X, Y) => {
      const flip = (Math.floor(X / 24) + Math.floor(Y / 24)) & 1, a = flip ? wrap(X, 24) : wrap(Y, 24), b = flip ? Y : X, i = Math.floor(a / 6);
      const id = hash(Math.floor(wrap(X, 192) / 24) * 4 + i, Math.floor(wrap(Y, 192) / 24), 220);
      if (a % 6 === 0 || wrap(b, 24) === 0) return r[1];
      return tone(r, 0.55 + (id - 0.5) * 0.24 + (a % 6 === 1 ? 0.1 : 0) + (noise(flip ? X * 4 : X, flip ? Y : Y * 4, 24, 221) - 0.5) * 0.2, X, Y, 0.3);
    });
  });
  groundTile("terracotta", 6, "terracotta", slabs("#c9744c", 16, 225, { shift: 0, mortar: "#a89684", low: 0.45, spread: 0.24 }), {});
  groundTile("mosaic", 0, "mosaic", (P, ox, oy) => {
    const c = ["#2f7f9a", "#e6dcc2", "#d08a3c", "#3f5f8f"].map(ramp);
    ground(P, ox, oy, (X, Y) => {
      const u = wrap(X, 48) - 24, v = wrap(Y, 48) - 24, q = Math.max(Math.abs(u + 0.5), Math.abs(v + 0.5)), m = Math.abs(u + 0.5) + Math.abs(v + 0.5);
      if (wrap(X, 4) === 0 || wrap(Y, 4) === 0) return [66, 58, 66];
      const i = q > 20 ? 3 : m < 9 ? 2 : m < 17 ? 1 : m < 24 ? 0 : 1;
      return tone(c[i], 0.6 + (hash(Math.floor(wrap(X, 192) / 4), Math.floor(wrap(Y, 192) / 4), 230) - 0.5) * 0.26, X, Y);
    });
  });
  groundTile("dungeonfloor", 6, "dungeonfloor", brickwork("#6c6f7c", 48, 24, 24, 235, { cracks: true, spread: 0.24, odd: "#75707c", moss: 0.26 }), {});
  groundTile("runefloor", 6, "dungeonfloor", (P, ox, oy) => {
    defs.dungeonfloor.paint(P, ox, oy);
    P.fill(cut(circ(24, 24, 17), circ(24, 24, 15)), "#46d0e0", { flat: true, t: 0.08, e: 0.3 });
    P.fill(cut(circ(24, 24, 11), circ(24, 24, 10)), "#46d0e0", { flat: true, t: -0.05, e: 0.2 });
    for (let i = 0; i < 6; i++) { const a = (i / 6) * A.TAU; P.line(24 + Math.cos(a) * 9, 24 + Math.sin(a) * 9, 24 + Math.cos(a + 2.09) * 9, 24 + Math.sin(a + 2.09) * 9, "#7fe8f0"); }
    P.glow(24, 24, 20, "#5fe0f0", 0.28);
  });
  groundTile("sandstonefloor", 6, "sandstonefloor", slabs("#cfa667", 24, 240, { spread: 0.18, cracks: true }), {});
  groundTile("snowpath", 41, "snowpath", earth("#b4bccb", 245, { rough: 0.5, specks: 0.3, pebbles: 0.15 }), { edge: "snow" });
  groundTile("carpet_blue", 0, "carpet_blue", weave("#2f4f94", "#d8c070", 250), { cls: "carpet", border: "#d8c070", base: "#2f4f94" });
  groundTile("carpet_green", 0, "carpet_green", weave("#2f7050", "#d8c070", 255), { cls: "carpet", border: "#d8c070", base: "#2f7050" });
  groundTile("carpet_purple", 0, "carpet_purple", weave("#6a3a86", "#e0b85a", 260), { cls: "carpet", border: "#e0b85a", base: "#6a3a86" });
  groundTile("straw", 19, "straw", (P, ox, oy) => {
    const r = ramp("#d2ab4e");
    ground(P, ox, oy, (X, Y) => tone(r, 0.4 + rough(X, Y, 265) * 0.4, X, Y, 0.5));
    scatter(P, ox, oy, 4, 266, 0.8, (x, y, a, b) => { const an = a * 3.14; P.line(x, y, x + Math.cos(an) * 7, y + Math.sin(an) * 5, r[3 + Math.floor(b * 5)]); });
  }, { edge: "earth", reach: 5 });
  groundTile("metalfloor", 0, "metalfloor", (P, ox, oy) => {
    const r = ramp("#7a8494");
    ground(P, ox, oy, (X, Y) => {
      const u = wrap(X, 48), v = wrap(Y, 48), d = wrap(X + Y, 12), e = wrap(X - Y, 12), odd = (Math.floor((X + Y) / 12) + Math.floor((X - Y) / 12)) & 1;
      if (!u || !v) return r[0];
      if ((u === 4 || u === 44) && (v === 4 || v === 44)) return r[7];
      return tone(r, 0.52 + rough(X, Y, 270) * 0.2 + (u === 1 || v === 1 ? 0.16 : 0) + ((odd ? d : e) > 4 && (odd ? d : e) < 7 && (odd ? e : d) > 2 && (odd ? e : d) < 10 ? 0.16 : 0), X, Y, 0.3);
    });
  });
  groundTile("cloud", 45, "cloud", (P, ox, oy) => {
    const r = ramp("#c4d4ee");
    ground(P, ox, oy, (X, Y) => { const c = cells(X, Y, 24, 275, 0.9); return tone(r, 0.86 - c.f1 / 55 - c.dy / 70 + rough(X, Y, 276) * 0.1, X, Y, 0.6); });
  }, { edge: "snow", reach: 11 });

  // The four remaining classic grounds that behave like objects of their own.
  groundTile("bridge", 0, "bridge", planks("#a5753f", 280, { whole: true, wide: 8 }), { cls: "bridge", across: planks("#a5753f", 280, { whole: true, wide: 8, up: true }) });
  groundTile("stairs", 0, "stairs", (P, ox, oy) => {
    const r = ramp("#a09c9c");
    ground(P, ox, oy, (X, Y) => { const v = wrap(Y, 12); return tone(r, (v < 2 ? 0.86 : v < 7 ? 0.64 : v < 9 ? 0.36 : 0.24) + rough(X, Y, 285) * 0.16 + grain(X, Y, 286) * 0.06, X, Y, 0.3); });
  }, { cls: "stairs" });
  groundTile("stairs_wood", 0, "stairs_wood", (P, ox, oy) => {
    const r = ramp("#a5713e");
    ground(P, ox, oy, (X, Y) => { const v = wrap(Y, 12); return tone(r, (v < 2 ? 0.84 : v < 7 ? 0.62 : v < 9 ? 0.32 : 0.18) + (noise(X, Y * 4, 24, 287) - 0.5) * 0.2, X, Y, 0.3); });
  }, { cls: "stairs" });

  // ---------- joined tiles: walls, roofs, fences ----------
  /* paint(P, m, ox, oy): m = the sides that CONTINUE into a matching neighbour.
     cls: what counts as matching; alone: the mask used in the palette. */
  function joined(key, cls, paint, o) { defs[key] = Object.assign({ kind: "joined", key, cls, paint, vars: 16, alone: 15 }, o || {}); }

  function wallEnds(P, m, color, o) {
    o = o || {};
    const r = ramp(color);
    if (!(m & N)) {
      for (let x = 0; x < S; x++) { P.put(x, 0, r[1]); P.put(x, 1, r[7]); P.put(x, 2, r[6]); P.put(x, 3, r[6]); P.put(x, 4, r[5]); P.put(x, 5, r[2]); }
      P.bar(0, 6, S, 2, INK, 0.38); P.bar(0, 8, S, 2, INK, 0.16);
      for (let x = 11; x < S; x += 16) P.bar(x, 1, 1, 4, r[3]);
    }
    if (!(m & SO)) {
      P.bar(0, 38, S, 2, INK, 0.1); P.bar(0, 40, S, 1, INK, 0.22);
      for (let x = 0; x < S; x++) { P.put(x, 41, r[6]); P.put(x, 42, r[4]); P.put(x, 43, r[4]); P.put(x, 44, r[3]); P.put(x, 45, r[2]); P.put(x, 46, r[1]); P.put(x, 47, r[0]); }
    }
    if (!(m & W)) { P.bar(0, 0, 1, S, r[0]); P.bar(1, 0, 1, S, r[7]); P.bar(2, 0, 2, S, r[5]); P.bar(4, 0, 1, S, INK, 0.3); }
    if (!(m & E)) { P.bar(47, 0, 1, S, r[0]); P.bar(44, 0, 3, S, r[2]); P.bar(43, 0, 1, S, INK, 0.3); }
  }
  function wall(key, name, base, trimColor, o) {
    joined(key, "wall", (P, m, ox, oy) => { base(P, ox, oy); if (o && o.on) o.on(P, m, ox, oy); wallEnds(P, m, trimColor); }, o);
  }
  const timber = (P, m) => {
    const w = "#7b5230";
    const post = (x, y, a, b) => P.fill(rect(x, y, a, b), w, { r: 2, e: 0.4, tex: (q, v) => (hash(a > b ? q >> 2 : q, a > b ? v : v >> 2, 5) - 0.5) * 0.12 });
    post(-2, 21, 52, 5); post(m & W ? 21 : -1, -2, 6, 52);
    if (!(m & E)) post(43, -2, 6, 52);
  };
  const logs = (P, ox, oy) => {
    const r = ramp("#99693d");
    ground(P, ox, oy, (X, Y) => { const v = wrap(Y, 12); return tone(r, 0.72 - Math.abs(v - 3.5) * 0.065 - (v === 11 ? 0.3 : 0) + (noise(X, Y * 4, 24, 291) - 0.5) * 0.24, X, Y, 0.4); });
  };
  const boards = planks("#a5763f", 295, { up: true, whole: true, wide: 12 });
  const plaster = (c, seed) => (P, ox, oy) => { const r = ramp(c); ground(P, ox, oy, (X, Y) => tone(r, 0.64 + rough(X, Y, seed) * 0.28 + grain(X, Y, seed) * 0.05, X, Y, 0.6)); };
  const ashlar = (c, seed, o) => brickwork(c, 24, 16, 12, seed, Object.assign({ spread: 0.2, cracks: true }, o));

  wall("wall_brick", "", brickwork("#a95c48", 16, 8, 8, 300, { mortar: "#b5a08c", low: 0.44, spread: 0.32 }), "#b9ab9a");
  wall("wall_wood", "", boards, "#7b5230");
  wall("wall_stone", "", ashlar("#8b8d98", 305), "#a3a5b0");
  wall("wall_plaster", "", plaster("#e6d7b4", 310), "#7b5230", { on: timber });
  wall("wall_log", "", logs, "#7b5230");
  wall("wall_castle", "", ashlar("#767c90", 315, { spread: 0.16 }), "#9aa0b4", { on(P, m) {
    if (m & N) return;
    for (let i = 0; i < 2; i++) P.bar(i * 24 + 14, 0, 10, 9, INK, 0.75);
  } });
  wall("wall_dungeon", "", brickwork("#565a6c", 24, 12, 12, 320, { spread: 0.3, cracks: true, moss: 0.3 }), "#6a6e82");
  wall("wall_sandstone", "", ashlar("#cfa467", 325), "#dcb87e");
  wall("wall_marble", "", (P, ox, oy) => { defs.marble && ashlar("#d9d5d2", 330, { spread: 0.08, low: 0.35 })(P, ox, oy); }, "#ece8e2");
  wall("wall_ice", "", ashlar("#9ccfe6", 335, { spread: 0.24, low: 0.4 }), "#cdeaf4");
  wall("wall_hell", "", brickwork("#6e3636", 24, 12, 12, 340, { spread: 0.3, cracks: true, mortar: "#e8702c", low: 0.38 }), "#8a4a44");
  wall("bookwall", "", (P, ox, oy) => shelfFill(P, ox + oy * 7), "#6e4526");

  // Windows, torches and banners are a wall plus a fixture. Kept apart, so the
  // fixture can also hang on whatever wall the map already has there.
  const mounted = (base, trim, fixture) => Object.assign((P, m, ox, oy) => { base(P, ox, oy); wallEnds(P, m, trim); fixture(P); }, { fixture });
  function windowOn(base, frame, o) {
    return mounted(base, frame, (P) => {
      const f = ramp(frame);
      P.fill(rect(10, 9, 28, 30, 2), frame, { r: 2, e: 0.55 });
      P.fill(rect(13, 12, 22, 24, 1), o && o.glass ? o.glass : "#7fc4e4", { flat: true, e: 0.7, tex: (x, y) => (y - 12) * -0.008 + (wrap(x + y, 22) < 4 || (wrap(x + y, 22) > 6 && wrap(x + y, 22) < 8) ? 0.22 : 0) });
      P.bar(23, 12, 2, 24, f[3]); P.bar(13, 23, 22, 2, f[3]); P.bar(23, 12, 1, 24, f[6]); P.bar(13, 23, 22, 1, f[6]);
      P.fill(rect(8, 37, 32, 4, 1), frame, { r: 2, t: 0.08 });
    });
  }
  joined("window", "wall", windowOn(boards, "#7b5230"));
  joined("window_plaster", "wall", windowOn(plaster("#e6d7b4", 310), "#7b5230"));
  joined("window_stone", "wall", windowOn(ashlar("#8b8d98", 305), "#a3a5b0", { glass: "#5f86b8" }));
  joined("window_lit", "wall", windowOn(plaster("#e6d7b4", 310), "#7b5230", { glass: "#ffd772" }));
  function flameAt(P, x, y, s) {
    P.glow(x, y, 15 * s, "#ffb347", 0.4);
    P.fill(melt(2, circ(x, y + 2 * s, 3.6 * s), cap(x, y, x + 0.6, y - 7 * s, 2.6 * s, 0.3)), "#ee6a22", { flat: true, e: 0 });
    P.fill(melt(2, circ(x, y + 2.6 * s, 2.4 * s), cap(x, y + 1, x, y - 4 * s, 1.6 * s, 0.3)), "#ffc23c", { flat: true, t: 0.08, e: 0 });
    P.fill(circ(x, y + 3 * s, 1.3 * s), "#fff2b8", { flat: true, t: 0.2, e: 0 });
  }
  const torchOn = (base, trim) => mounted(base, trim, (P) => {
    P.fill(rect(21, 27, 6, 3, 1), "#4a4652", { r: 2 }); P.fill(cap(24, 24, 24, 37, 2.2, 1.4), "#7b5230", { r: 2 }); P.fill(rect(20, 21, 8, 4, 1), "#5a5664", { r: 2 });
    flameAt(P, 24, 15, 1.1);
  });
  joined("torch", "wall", torchOn(ashlar("#8b8d98", 305), "#a3a5b0"));
  joined("torch_dungeon", "wall", torchOn((P, ox, oy) => brickwork("#565a6c", 24, 12, 12, 320, { spread: 0.3, cracks: true, moss: 0.3 })(P, ox, oy), "#6a6e82"));
  joined("banner_wall", "wall", mounted(ashlar("#767c90", 315, { spread: 0.16 }), "#9aa0b4", (P) => {
    P.fill(cap(12, 9, 36, 9, 1.4), "#d2a23e", { r: 2 });
    P.fill(poly([[14, 10], [34, 10], [34, 40], [24, 33], [14, 40]]), "#a8303e", { r: 3, tex: (x) => Math.sin(x * 0.8) * 0.07 });
    P.fill(poly([[24, 15], [29, 22], [24, 29], [19, 22]]), "#e8bf52", { r: 3 });
  }));

  function roof(color, seed, o) {
    o = o || {};
    return (P, m, ox, oy) => {
      const r = ramp(color), w = o.w || 12, h = o.h || 8;
      ground(P, ox, oy, (X, Y) => {
        if (o.thatch) {
          const v = wrap(Y, 16), t = 0.62 - v * 0.02 + (noise(X * 8, Y, 24, seed) - 0.5) * 0.44 + (v > 13 ? -0.16 : 0);
          return tone(r, t, X, Y, 0.3);
        }
        const b = bricks(X, Y, w, h, w / 2, seed), cx = b.u - w / 2 + 0.5, lip = h - 1 - (o.flat ? 0 : (cx * cx) / (w * 0.95));
        if (o.flat ? b.u < 1 : b.v > lip) return tone(r, 0.12, X, Y);
        return tone(r, 0.7 - b.v * 0.045 + (b.id - 0.5) * 0.18 - Math.abs(cx) * 0.012 - cx * 0.012 + (b.v < 1 ? -0.24 : 0) + (b.v >= lip - 1.2 ? 0.12 : 0) + rough(X, Y, seed) * 0.16, X, Y, 0.35);
      });
      const tr = ramp(o.trim || color);
      if (!(m & N)) {
        for (let x = 0; x < S; x++) { const s = x % 12; P.put(x, 0, tr[1]); P.put(x, 1, tr[7]); P.put(x, 2, tr[6]); P.put(x, 3, tr[5]); P.put(x, 4, tr[4]); P.put(x, 5, tr[2]); if (s === 11) P.bar(x, 1, 1, 5, tr[1]); }
        P.bar(0, 6, S, 2, INK, 0.3);
      }
      if (!(m & SO)) { P.bar(0, 40, S, 2, INK, 0.12); const f = ramp("#7b5230"); [6, 5, 4, 3, 1].forEach((t, i) => P.bar(0, 42 + i, S, 1, f[t])); P.bar(0, 47, S, 1, INK); }
      if (!(m & W)) { P.bar(0, 0, 1, S, INK); P.bar(1, 0, 1, S, tr[7]); P.bar(2, 0, 2, S, tr[5]); P.bar(4, 0, 1, S, INK, 0.35); }
      if (!(m & E)) { P.bar(47, 0, 1, S, INK); P.bar(44, 0, 3, S, tr[2]); P.bar(43, 0, 1, S, INK, 0.35); }
    };
  }
  joined("roof_red", "roof", roof("#b8473c", 350));
  joined("roof_blue", "roof", roof("#4568a8", 351));
  joined("roof_green", "roof", roof("#4f8a5c", 352));
  joined("roof_slate", "roof", roof("#6a7080", 353, { flat: true, w: 12, h: 8 }));
  joined("roof_wood", "roof", roof("#96683c", 354, { flat: true, w: 16, h: 12 }));
  joined("roof_thatch", "roof", roof("#d0a64e", 355, { thatch: true, trim: "#b0863a" }));
  joined("roof_gold", "roof", roof("#dca83e", 356));

  joined("cliff", "cliff", (P, m, ox, oy) => {
    const r = ramp("#9a714a");
    ground(P, ox, oy, (X, Y) => {
      const c = cells(X, wrap(Y * 0.6, 192), 16, 360, 0.95), f = c.f2 - c.f1;
      return tone(r, 0.52 + (c.id - 0.5) * 0.26 - c.dx / 36 - c.dy / 34 + (f < 1.4 ? -0.3 : 0) + rough(X, Y, 361) * 0.26, X, Y, 0.5);
    });
    if (!(m & N)) {
      const g = ramp("#5b9a40");
      for (let x = 0; x < S; x++) { const d = 7 + Math.round(noise(ox + x, 0, 6, 362) * 6); for (let y = 0; y < d; y++) P.put(x, y, tone(g, 0.72 - y * 0.03 + grain(x, y, 3) * 0.1, x, y, 0.4)); P.put(x, d, g[1]); P.tint(x, d + 1, INK, 0.4); P.tint(x, d + 2, INK, 0.25); }
    }
    if (!(m & SO)) { P.bar(0, 42, S, 3, INK, 0.2); P.bar(0, 45, S, 3, INK, 0.42); }
    if (!(m & W)) { P.bar(0, 0, 1, S, INK, 0.7); P.bar(1, 0, 2, S, [255, 236, 190], 0.22); }
    if (!(m & E)) { P.bar(47, 0, 1, S, INK, 0.7); P.bar(43, 0, 4, S, INK, 0.28); }
  });
  const caveRock = (color, seed) => (P, m, ox, oy) => {
    const r = ramp(color);
    ground(P, ox, oy, (X, Y) => {
      const c = cells(X, Y, 24, seed, 0.95), f = c.f2 - c.f1;
      return tone(r, 0.46 + (c.id - 0.5) * 0.2 - (c.dx * 0.9 + c.dy * 1.3) / 46 + (f < 1.5 ? -0.28 : f < 3 ? 0.06 : 0) + rough(X, Y, seed + 1) * 0.24, X, Y, 0.5);
    });
    if (!(m & N)) { P.bar(0, 0, S, 1, INK, 0.8); P.bar(0, 1, S, 2, [230, 220, 255], 0.28); P.bar(0, 3, S, 2, [230, 220, 255], 0.12); }
    if (!(m & SO)) { P.bar(0, 38, S, 4, INK, 0.2); P.bar(0, 42, S, 6, INK, 0.45); }
    if (!(m & W)) { P.bar(0, 0, 1, S, INK, 0.75); P.bar(1, 0, 1, S, [230, 220, 255], 0.2); }
    if (!(m & E)) { P.bar(47, 0, 1, S, INK, 0.75); P.bar(44, 0, 3, S, INK, 0.25); }
  };
  joined("cavewall", "cavewall", caveRock("#5c5470", 370));
  joined("cavewall_ice", "cavewall", caveRock("#6f9fc4", 372));
  joined("cavewall_red", "cavewall", caveRock("#84483c", 374));

  // Fences and hedges run toward every neighbour of their own kind.
  function fence(color, o) {
    o = o || {};
    return (P, m) => {
      const rails = o.rails || [18, 29], th = o.th || 2.2, wood = { r: 2.4, tex: (x, y) => (hash(x >> 1, y, 9) - 0.5) * 0.12 };
      P.shadow(24, 43, m & (E | W) ? 24 : 9, 4, 0.3);
      if (m & N) for (const x of [21, 27]) P.fill(cap(x, -4, x, 24, 1.8), color, Object.assign({ t: -0.05 }, wood));
      for (const y of rails) {
        if (m & W) P.fill(cap(-4, y, 24, y, th), color, wood);
        if (m & E) P.fill(cap(24, y, 52, y, th), color, wood);
      }
      if (o.bars) for (let x = 3; x < S; x += 7) if ((x < 24 && m & W) || (x > 24 && m & E)) { P.fill(cap(x, 9, x, 41, 1), color, { r: 1.5 }); P.fill(poly([[x - 2.5, 11], [x, 4], [x + 2.5, 11]]), color, { r: 2, t: 0.08 }); }
      if (o.pickets) for (let x = 5; x < S; x += 10) if ((x < 20 && m & W) || (x > 28 && m & E)) P.fill(poly([[x - 3, 40], [x - 3, 13], [x, 9], [x + 3, 13], [x + 3, 40]]), color, { r: 2 });
      P.fill(rect(o.post ? 24 - o.post : 20, 8, o.post ? o.post * 2 : 8, 35, 2), o.postColor || color, wood);
      P.fill(o.ball ? circ(24, 7, 4.4) : poly([[18.5, 11], [24, 5], [29.5, 11]], 0.6), o.postColor || color, { r: 3, t: 0.1 });
      if (m & SO) for (const x of [21, 27]) P.fill(cap(x, 30, x, 52, 1.8), color, wood);
      P.outline();
    };
  }
  joined("fence", "fence", fence("#a87444"), { alone: E | W });
  joined("fence_white", "fence_white", fence("#e4e0d8", { pickets: true, rails: [20, 32], th: 1.6 }), { alone: E | W });
  joined("fence_iron", "fence_iron", fence("#4d5264", { bars: true, rails: [14, 37], th: 1.3, post: 4, ball: true }), { alone: E | W });
  joined("hedge", "hedge", (P, m, ox, oy) => {
    const x0 = m & W ? -6 : 3, x1 = m & E ? 54 : 45, y0 = m & N ? -6 : 7, y1 = m & SO ? 54 : 43;
    if (!(m & SO)) P.shadow(24, 43, 23, 5, 0.36);
    P.fill(rect(x0, y0, x1 - x0, y1 - y0, 7), "#4a8c3e", { r: 9, ao: m & SO ? 0 : 0.26, tex: (x, y) => { const c = cells(ox + x, oy + y, 6, 380, 0.9); return (c.id - 0.5) * 0.16 - (c.dx + c.dy) / 22 - (c.f2 - c.f1 < 0.8 ? 0.12 : 0); } });
    P.outline();
  }, { alone: E | W });
  joined("wall_low", "wall_low", (P, m, ox, oy) => {
    const x0 = m & W ? -4 : 2, x1 = m & E ? 52 : 46;
    P.shadow(24, 43, 24, 5, 0.34);
    const st = (x, y) => { const c = cells(ox + x, oy + y, 12, 384, 0.8); return (c.id - 0.5) * 0.24 - (c.dx + c.dy * 1.4) / 34 - (c.f2 - c.f1 < 1.4 ? 0.3 : 0); };
    if (m & N) P.fill(rect(14, -4, 20, 30), "#96918c", { r: 3, tex: st });
    if (m & (E | W) || !(m & (N | SO))) P.fill(rect(x0, 17, x1 - x0, 26, 2), "#96918c", { r: 3, tex: st });
    if (m & SO) P.fill(rect(14, 20, 20, 34), "#96918c", { r: 3, tex: st });
    if (m & (E | W) || !(m & (N | SO))) P.fill(rect(x0, 14, x1 - x0, 6, 2), "#b4aea6", { r: 3 });
    P.outline();
  }, { alone: E | W });

  function shelfFill(P, seed) {
    P.fill(rect(0, 0, 48, 48), "#5a3820", { flat: true, t: -0.3 });
    const cols = ["#b0463c", "#3f7f56", "#3f62a4", "#d2a544", "#8a4f9a", "#d8d2c0", "#5a8f9a"], R = A.rng(seed * 31 + 7);
    for (let row = 0; row < 3; row++) {
      const base = 14 + row * 15;
      for (let x = 3; x < 43;) {
        const w = 3 + Math.floor(R() * 3), h = 8 + Math.floor(R() * 4), c = ramp(cols[Math.floor(R() * cols.length)]);
        if (R() < 0.12) { x += 3; continue; }
        for (let i = 0; i < w; i++) for (let j = 0; j < h; j++) P.put(x + i, base - 1 - j, i === 0 ? c[6] : i === w - 1 ? c[2] : c[4]);
        P.bar(x, base - h + 2, w, 1, c[7]); P.bar(x, base - 4, w, 1, "#e8c56a");
        x += w + (R() < 0.2 ? 1 : 0);
      }
      const r = ramp("#8a5a32");
      P.bar(0, base, 48, 1, r[7]); P.bar(0, base + 1, 48, 1, r[4]); P.bar(0, base + 2, 48, 1, r[1]);
    }
  }
  // Flat-topped furniture: `top` = depth of the visible top, then the front.
  function furniture(cls, color, o) {
    return (P, m, ox, oy) => {
      const L = m & W ? -6 : o.x, Rr = m & E ? 54 : S - o.x, y = m & N ? -6 : o.y, front = o.front;
      const g = (x, q) => (noise(x + ox, (q + oy) * 4, 24, 390) - 0.5) * 0.09;
      if (!(m & SO)) {
        P.shadow(24, 44, m & (E | W) ? 24 : 21, 4, 0.34);
        if (o.legs) { if (!(m & W)) P.fill(rect(o.x + 1, 30, 6, 14, 1), color, { r: 2, t: -0.1 }); if (!(m & E)) P.fill(rect(S - o.x - 7, 30, 6, 14, 1), color, { r: 2, t: -0.16 }); P.fill(rect(L + 2, o.y + o.top, Rr - L - 4, 5), color, { flat: true, t: -0.24 }); }
        else P.fill(rect(L + 1, o.y + o.top - 2, Rr - L - 2, front, 1), color, { r: 2, t: -0.12, tex: (x, q) => (wrap(x + ox, 16) === 0 ? -0.24 : wrap(x + ox, 16) === 1 ? 0.1 : 0) + g(x, q) });
      }
      P.fill(rect(L, y, Rr - L, (m & SO ? 54 : o.y + o.top) - y, o.rad || 2), o.cloth || color, { r: 2.4, t: 0.08, tex: g });
      if (o.on) o.on(P, m);
      P.outline();
    };
  }
  joined("table", "table", furniture("table", "#a87244", { x: 3, y: 9, top: 23, legs: true }), { alone: 0 });
  joined("table_cloth", "table_cloth", furniture("table_cloth", "#a87244", { x: 3, y: 9, top: 23, legs: true, cloth: "#e9e2d6", on(P, m) { if (!(m & SO)) for (let x = 3; x < 45; x += 4) { P.bar(x, 32, 3, 2, "#e9e2d6"); P.bar(x, 34, 3, 1, "#b9aecb"); } } }), { alone: 0 });
  joined("counter", "counter", furniture("counter", "#8f5f36", { x: 1, y: 7, top: 15, front: 24, cloth: "#c59556" }), { alone: E | W });
  joined("counter_stone", "counter_stone", furniture("counter_stone", "#74717c", { x: 1, y: 7, top: 15, front: 24, cloth: "#b2afb8" }), { alone: E | W });

  joined("forest", "forest", (P, m, ox, oy) => {
    const r = "#3f7d3a", lx = (x, y) => { const c = cells(ox + x, oy + y, 4, 396, 0.9); return (c.id - 0.5) * 0.2; };
    if (!(m & SO)) { P.shadow(24, 44, 24, 4, 0.4); for (const x of [9, 24, 39]) P.fill(cap(x, 26, x, 43, 3, 3.6), "#7a5232", { r: 3 }); }
    const low = m & SO ? 52 : 24, y0 = m & N ? -4 : 12;
    for (let y = y0; y <= low; y += 12) for (let x = m & W ? -4 : 10; x <= (m & E ? 52 : 38); x += 14) {
      const j = hash(wrap(ox + x, 192), wrap(oy + y, 192), 397), sh = (Math.round((y - y0) / 12) & 1) * 7;
      P.fill(ell(x + sh * (x < 40 || m & E ? 1 : 0), y + j * 3, 11, 10), r, { r: 11, ao: 0.16, t: (j - 0.5) * 0.12, tex: lx, e: 0.42 });
    }
    P.outline();
  }, { alone: 0 });

  // ---------- objects ----------
  /* paint(P, R, v): R = seeded random, v = variation index. */
  function object(key, vars, paint, o) { defs[key] = Object.assign({ kind: "object", key, vars, paint }, o || {}); }
  const woody = (seed) => ({ r: 3, tex: (x, y) => (hash(x, y >> 2, seed || 1) - 0.5) * 0.2 });

  function canopy(P, R, color, blobs, o) {
    o = o || {};
    const seed = Math.floor(R() * 999);
    for (const [x, y, rx, ry, t] of blobs) {
      P.fill(ell(x, y, rx, ry || rx), color, { r: Math.min(rx, ry || rx), t: (t || 0), e: 0.38, tex: (q, v) => (hash(q >> 1, v >> 1, seed) - 0.5) * 0.18, ao: 0.12 });
    }
    const r = ramp(o.dots || color);
    for (let i = 0; i < (o.n || 26); i++) {
      const b = blobs[Math.floor(R() * blobs.length)], a = R() * A.TAU, q = Math.sqrt(R()) * 0.8, x = Math.round(b[0] - 1 + Math.cos(a) * b[2] * q), y = Math.round(b[1] - 1 + Math.sin(a) * (b[3] || b[2]) * q);
      if (P.alpha(x, y) < 255) continue;
      const lit = y < b[1];
      P.put(x, y, r[lit ? 7 : 2]); P.put(x + 1, y, r[lit ? 6 : 2]); if (R() > 0.5) P.put(x, y + 1, r[lit ? 6 : 1]);
    }
  }
  function trunk(P, color, w, top, lean) {
    P.shadow(24, 44, 15, 4, 0.4);
    P.fill(melt(3, cap(24 + (lean || 0), top, 24, 42, w * 0.8, w), cap(24, 41, 24 - w - 3, 44, 2, 1), cap(24, 41, 24 + w + 3, 44, 2, 1)), color, { r: w, tex: (x, y) => (hash(x, y >> 2, 4) - 0.5) * 0.26 });
  }
  const ROUND = [[24, 25, 13, 8, -0.1], [13, 21, 10, 9, -0.05], [35, 21, 10, 9, -0.1], [18, 12, 10, 9, 0.02], [30, 12, 10, 9, -0.02], [24, 17, 11, 10, 0.05]];
  const jitter = (R, blobs) => blobs.map(([x, y, a, b, t]) => [x + (R() - 0.5) * 3, y + (R() - 0.5) * 2, a * (0.94 + R() * 0.1), b, t]);
  const tree = (leaf, bark, o) => (P, R) => { trunk(P, bark || "#7a5030", 3.6, 26); canopy(P, R, leaf, jitter(R, ROUND), o); if (o && o.on) o.on(P, R); P.outline(); };
  object("tree", 4, tree("#4c9440"));
  object("tree_autumn", 4, tree("#d5722c"));
  object("tree_golden", 4, tree("#dba534"));
  object("tree_blossom", 4, tree("#eb9dbd", "#6a4640", { dots: "#fbd3e0", n: 40 }));
  object("tree_fruit", 4, tree("#4c9440", null, { on(P, R) { for (let i = 0; i < 8; i++) { const a = R() * 6.28, q = 5 + R() * 9, x = 24 + Math.cos(a) * q * 1.2, y = 18 + Math.sin(a) * q * 0.9; P.fill(circ(x, y, 2.3), "#dc3c34", { r: 2.3 }); P.put(x - 1, y - 1, [255, 214, 200]); } } }));
  object("tree_magic", 4, tree("#5a7fd0", "#6a5a7c", { dots: "#bfe6ff", n: 40, on(P) { P.glow(24, 18, 22, "#9fd0ff", 0.2); } }));
  object("birch", 4, (P, R) => {
    trunk(P, "#d8d2c6", 2.8, 22);
    for (let i = 0; i < 7; i++) { const y = 26 + i * 2.4; P.bar(22 + Math.floor(R() * 3), y, 2, 1, "#4c4450"); }
    canopy(P, R, "#8cb84a", jitter(R, [[24, 23, 10, 8, -0.1], [16, 17, 8, 8], [32, 17, 8, 8, -0.05], [21, 9, 8, 7], [28, 10, 8, 7], [24, 15, 9, 8, 0.05]])); P.outline();
  });
  function conifer(leaf, o) {
    return (P, R) => {
      trunk(P, "#6d4730", 3, 34);
      const rows = [[37, 18, 15], [29, 15, 14], [20, 12, 13], [12, 8.5, 11]];
      rows.forEach(([y, w, h], i) => {
        const pts = [[24, y - h]], n = 6;
        for (let k = 0; k <= n; k++) { const x = 24 + w - (k / n) * w * 2; pts.push([x, y - Math.abs(x - 24) * 0.12 + (k % 2 ? -2.4 : 1.4) + R()]); }
        P.fill(poly(pts), leaf, { r: 8, t: -0.06 + i * 0.03, e: 0.5, ao: 0.16, tex: (x, q) => (hash(x, q >> 1, 11 + i) - 0.5) * 0.24 - (x - 24) * 0.006 });
        if (o && o.snow) P.fill(poly(pts), "#e8f1f8", { r: 6, e: 0, clip: (x, q) => q < y - h * 0.42 + Math.sin(x * 1.3) * 1.6 - Math.abs(x - 24) * 0.1 });
      });
      P.outline();
    };
  }
  object("pine", 4, conifer("#357a4f"));
  object("snowtree", 4, conifer("#3b7a6c", { snow: true }));
  object("deadtree", 4, (P, R) => {
    trunk(P, "#6f5a50", 3.6, 24);
    const o = { r: 2.4, tex: (x, y) => (hash(x, y >> 1, 3) - 0.5) * 0.2 }, c = "#6f5a50";
    for (const s of [-1, 1]) {
      const k = R() * 3;
      P.fill(curve(24, 30, 24 + s * 8, 26, 24 + s * (15 + k), 12, 2.6, 0.8), c, o);
      P.fill(curve(24 + s * 9, 23, 24 + s * 15, 22, 24 + s * 19, 17 + k, 1.4, 0.5), c, o);
      P.fill(curve(24 + s * 13, 17, 24 + s * 10, 12, 24 + s * (10 - k), 6, 1.3, 0.5), c, o);
    }
    P.fill(curve(24, 27, 26, 16, 22 + R() * 4, 3, 2.8, 0.6), c, o); P.outline();
  });
  object("palm", 3, (P, R) => {
    P.shadow(22, 44, 13, 4, 0.38);
    P.fill(curve(20, 44, 20, 28, 27, 16, 3.2, 2.2), "#a9804e", { r: 3, tex: (x, y) => (y % 4 === 0 ? -0.24 : 0) });
    const r = "#5aa044";
    for (const [x, y, t] of [[6, 14, -0.1], [46, 16, -0.12], [10, 27, -0.04], [44, 28, -0.08], [16, 4, 0.04], [38, 4, 0]]) P.fill(curve(27, 14, (27 + x) / 2, y - 7 - R() * 3, x, y, 2.6, 1, 10), r, { r: 2.6, t, e: 0.5 });
    P.fill(circ(25, 17, 2.4), "#8a5c34", { r: 2.4 }); P.fill(circ(30, 17, 2.4), "#8a5c34", { r: 2.4 }); P.outline();
  });
  object("willow", 3, (P, R) => {
    trunk(P, "#6d5238", 4, 22);
    canopy(P, R, "#7fa648", [[24, 13, 17, 10, -0.02], [15, 13, 10, 9], [33, 13, 10, 9]]);
    for (let x = 6; x < 44; x += 3) { const l = 14 + R() * 14 - Math.abs(x - 24) * 0.12; if (Math.abs(x - 24) < 4) continue; P.fill(curve(x, 13, x + (x - 24) * 0.05, 22, x + (x - 24) * 0.08, 15 + l, 2, 0.8), "#7fa648", { r: 2, t: (R() - 0.5) * 0.16, e: 0.3 }); }
    P.outline();
  });
  object("bamboo", 3, (P, R) => {
    P.shadow(24, 44, 17, 4, 0.36);
    for (const x of [11, 19, 27, 36]) { const w = x + R() * 4 - 2; P.fill(cap(x, 44, w, 3, 2.3, 1.8), "#7fae42", { r: 2.3, t: (R() - 0.5) * 0.14, tex: (q, y) => (y % 9 === 0 ? -0.3 : y % 9 === 1 ? 0.2 : 0) }); for (let i = 0; i < 3; i++) { const y = 6 + R() * 22, s = R() < 0.5 ? -1 : 1; P.fill(curve(w, y, w + s * 5, y - 1, w + s * 8, y + 4, 1.4, 0.4), "#5f9a3c", { r: 1.6 }); } }
    P.outline();
  });
  object("stump", 2, (P) => { P.shadow(24, 40, 16, 5, 0.38); P.fill(melt(3, rect(13, 24, 22, 16, 3), cap(14, 39, 8, 42, 2.4, 1), cap(34, 39, 40, 42, 2.4, 1)), "#7f5533", { r: 5, tex: (x, y) => (hash(x, y >> 2, 6) - 0.5) * 0.26 }); P.fill(ell(24, 24, 12, 6), "#d0a56a", { r: 2, tex: (x, y) => (Math.floor(Math.hypot((x - 24) / 12, (y - 24) / 6) * 5) % 2 ? -0.12 : 0.05) }); P.outline(); });
  object("log", 1, (P) => { P.shadow(24, 39, 21, 5, 0.38); P.fill(cap(10, 30, 38, 30, 8), "#7f5533", { r: 7, tex: (x, y) => (hash(x >> 3, y, 6) - 0.5) * 0.24 }); P.fill(ell(39, 30, 5, 8), "#d0a56a", { r: 2, tex: (x, y) => (Math.floor(Math.hypot((x - 39) / 5, (y - 30) / 8) * 4) % 2 ? -0.12 : 0.05) }); P.fill(ell(17, 24, 6, 2.6), "#6a9a42", { r: 2 }); P.outline(); });

  const bush = (leaf, on) => (P, R) => {
    P.shadow(24, 41, 20, 5, 0.38);
    canopy(P, R, leaf, jitter(R, [[12, 31, 9, 9, -0.08], [36, 31, 9, 9, -0.1], [18, 23, 9, 9], [30, 23, 9, 9, -0.03], [24, 32, 12, 9, 0.03]]), { n: 20 });
    if (on) on(P, R); P.outline();
  };
  object("bush", 4, bush("#4d923f"));
  object("bush_berry", 4, bush("#46853f", (P, R) => { for (let i = 0; i < 9; i++) { const x = 11 + R() * 26, y = 19 + R() * 17; P.fill(circ(x, y, 1.9), "#d23a4c", { r: 2 }); P.put(x - 1, y - 1, [255, 205, 210]); } }));
  object("bush_flower", 4, bush("#4d923f", (P, R) => { for (let i = 0; i < 8; i++) flower(P, Math.round(11 + R() * 26), Math.round(19 + R() * 16), ["#f4a4c4", "#fbf4f0", "#f4a4c4"][i % 3], true); }));
  object("bush_snow", 4, (P, R) => { bush("#5a8f7a")(P, R); P.fill(uni(ell(18, 18, 9, 5), ell(30, 18, 9, 5), ell(24, 25, 9, 3)), "#eaf2f8", { r: 4, e: 0.2, clip: (x, y) => P.alpha(x, y) > 200 }); });
  object("fern", 3, (P, R) => { P.shadow(24, 41, 15, 4, 0.3); for (const [x, y] of [[6, 26], [42, 26], [11, 14], [37, 14], [24, 9], [9, 36], [39, 36]]) P.fill(curve(24, 40, (24 + x) / 2, y - 3, x, y + R() * 3, 2.4, 0.6), "#5a9a42", { r: 2.4, e: 0.5, tex: (q, v) => ((q + v) % 3 === 0 ? -0.14 : 0) }); P.outline(); });
  object("reeds", 3, (P, R) => { for (let i = 0; i < 11; i++) { const x = 8 + i * 3.2 + R() * 2, l = 18 + R() * 18; P.fill(curve(x, 44, x, 34, x + (R() - 0.5) * 9, 44 - l, 1.2, 0.5), "#6f9a44", { r: 1.4, t: (R() - 0.5) * 0.2, e: 0.3 }); if (i % 3 === 1) P.fill(cap(x, 44 - l * 0.8, x, 38 - l * 0.8, 1.8), "#7a4e2c", { r: 2 }); } P.outline(0.6); });
  object("vines", 3, (P, R) => { for (let i = 0; i < 6; i++) { const x = 4 + i * 8 + R() * 3, l = 18 + R() * 28; P.fill(curve(x, -2, x + 3, l / 2, x - 2, l, 1.2, 0.7), "#4c7a36", { r: 1.4, e: 0.4 }); for (let y = 3; y < l; y += 5) P.fill(ell(x + (y % 2 ? 2.6 : -1.6) + 1, y, 2.6, 1.9, 0.5), "#64a044", { r: 2, e: 0.35 }); } });
  object("sunflowers", 2, (P) => { P.shadow(24, 43, 18, 4, 0.32); for (const [x, y] of [[13, 17], [34, 14], [24, 24]]) { P.fill(cap(x, 43, x, y, 1.3), "#4f8a3a", { r: 1.6 }); P.fill(ell(x + 4, y + 14, 4, 2, -0.5), "#5a9a42", { r: 2 }); for (let i = 0; i < 10; i++) { const a = (i / 10) * 6.28; P.fill(ell(x + Math.cos(a) * 6, y + Math.sin(a) * 6, 3, 1.8, a), "#f4bb32", { r: 2, e: 0.25 }); } P.fill(circ(x, y, 4), "#7a4a26", { r: 3, tex: (q, v) => ((q + v) % 2 ? 0.1 : -0.1) }); } P.outline(); });
  object("cactus", 3, (P, R) => {
    const o = { r: 5, tex: (x) => (x % 3 === 0 ? -0.13 : 0) }, c = "#5b9c58", k = Math.round(R() * 4);
    P.shadow(24, 43, 13, 4, 0.36);
    P.fill(uni(cap(12, 27, 12, 18 + k, 4), curve(12, 27, 13, 32, 22, 31, 4, 3.6)), c, o); P.fill(uni(cap(37, 22, 37, 15 - k + 2, 3.6), curve(37, 22, 36, 28, 26, 27, 3.6, 3.4)), c, Object.assign({ t: -0.06 }, o));
    P.fill(cap(24, 12, 24, 41, 6.6), c, o);
    for (let i = 0; i < 16; i++) P.put(18 + Math.floor(R() * 13), 8 + Math.floor(R() * 32), [236, 244, 206]);
    P.fill(circ(24, 5, 2.4), "#ec6f94", { r: 2.4 }); P.fill(circ(27, 6, 1.8), "#f79ab6", { r: 2 }); P.outline();
  });

  function boulder(P, R, color, blobs, o) {
    o = o || {};
    const seed = Math.floor(R() * 999);
    P.shadow(24, 41, o.sw || 19, 5, 0.4);
    for (const pts of blobs) P.fill(poly(pts, 1.5), color, { r: 9, ao: 0.2, e: 0.55, tex: (x, y) => { const c = cells(x + seed, y + seed, 12, seed, 0.95); return (c.id - 0.5) * 0.3 - (c.f2 - c.f1 < 1 ? 0.1 : 0) + (hash(x, y, seed) - 0.5) * 0.07; } });
    if (o.moss) P.fill(uni(ell(18, 17, 9, 4), ell(27, 14, 7, 3)), "#6b9a3f", { r: 3, e: 0.2, clip: (x, y) => P.alpha(x, y) > 200 && hash(x >> 1, y >> 1, 4) > 0.18 });
    if (o.on) o.on(P, R);
    P.outline();
  }
  const ROCK = [[[8, 41], [9, 25], [18, 13], [30, 11], [39, 22], [41, 41]]];
  object("rock", 3, (P, R, v) => boulder(P, R, "#96969f", v === 1 ? [[[13, 41], [12, 27], [21, 16], [33, 18], [40, 30], [39, 41]], [[5, 42], [7, 32], [15, 29], [20, 41]]] : ROCK));
  object("rock_moss", 3, (P, R) => boulder(P, R, "#8b9088", ROCK, { moss: true }));
  object("rock_snow", 3, (P, R) => boulder(P, R, "#8b93a4", ROCK, { on(q) { q.fill(uni(ell(23, 14, 12, 6), ell(33, 20, 7, 4)), "#ecf3f9", { r: 4, e: 0.2, clip: (x, y) => q.alpha(x, y) > 200 }); } }));
  object("rock_small", 4, (P, R) => { for (const [x, y, s] of [[14, 32, 6], [31, 36, 5], [27, 22, 4.4]]) { P.shadow(x + 1, y + s * 0.7, s * 1.2, 2.4, 0.32); P.fill(ell(x + R() * 2, y, s, s * 0.78), "#96969f", { r: s, tex: (q, v) => (hash(q >> 1, v >> 1, 8) - 0.5) * 0.18 }); } P.outline(); });
  object("ore", 3, (P, R) => boulder(P, R, "#7f7a84", ROCK, { on(q) { for (const [x, y] of [[17, 24], [29, 19], [26, 32], [35, 33], [14, 35]]) { q.fill(poly([[x - 2.5, y], [x, y - 3], [x + 3, y - 1], [x + 1, y + 3]]), "#f0b83a", { r: 2 }); q.put(x - 1, y - 1, [255, 246, 200]); } } }));
  object("lava_rock", 3, (P, R) => boulder(P, R, "#4e4450", ROCK, { on(q) { for (const p of [[[14, 38], [19, 30], [16, 24], [22, 17]], [[34, 38], [30, 31], [33, 24]]]) for (let i = 1; i < p.length; i++) { q.line(p[i - 1][0], p[i - 1][1], p[i][0], p[i][1], "#ff9a34"); q.line(p[i - 1][0] + 1, p[i - 1][1], p[i][0] + 1, p[i][1], "#d8441e"); } q.glow(24, 32, 18, "#ff7a2a", 0.18); } }));
  function shard(P, x, y, w, h, lean, color) {
    const top = [x + lean, y - h], r = ramp(color);
    P.fill(poly([[x - w, y], [x - w * 0.9 + lean * 0.8, y - h * 0.72], top, [x + w * 0.9 + lean * 0.8, y - h * 0.68], [x + w, y]]), color, { flat: true, e: 0.6, t: -0.16 });
    P.fill(poly([[x - w, y], [x - w * 0.9 + lean * 0.8, y - h * 0.72], top, [x + w * 0.1 + lean * 0.8, y - h * 0.6], [x, y]]), color, { flat: true, e: 0, t: 0.12 });
    P.fill(poly([[x - w * 0.9 + lean * 0.8, y - h * 0.72], top, [x + w * 0.1 + lean * 0.8, y - h * 0.6]]), color, { flat: true, e: 0, t: 0.3 });
    P.line(Math.round(x - w * 0.5), y - 4, Math.round(x - w * 0.45 + lean * 0.6), Math.round(y - h * 0.55), r[7]);
  }
  object("crystals", 3, (P) => { P.shadow(24, 42, 18, 4, 0.4); shard(P, 34, 41, 5, 22, 5, "#4fa8e4"); shard(P, 13, 41, 4.6, 18, -5, "#8a5fe0"); shard(P, 24, 42, 7, 36, 0, "#a867ec"); shard(P, 30, 43, 3.6, 13, 3, "#6fc4f4"); shard(P, 18, 43, 3.4, 11, -2, "#c48af6"); P.glow(24, 26, 23, "#c8a0ff", 0.2); P.outline(); });
  object("crystals_red", 3, (P) => { P.shadow(24, 42, 18, 4, 0.4); shard(P, 34, 41, 5, 20, 5, "#e8703c"); shard(P, 13, 41, 4.6, 20, -5, "#c43a58"); shard(P, 24, 42, 7, 33, 0, "#e04858"); P.glow(24, 26, 22, "#ff9a80", 0.2); P.outline(); });
  object("crystals_green", 3, (P) => { P.shadow(24, 42, 18, 4, 0.4); shard(P, 33, 41, 5, 24, 4, "#4ac48a"); shard(P, 13, 41, 4.6, 17, -4, "#3a9ab0"); shard(P, 23, 42, 7, 33, 0, "#4fd070"); P.glow(24, 26, 22, "#a0ffc8", 0.2); P.outline(); });
  object("stalagmite", 3, (P, R) => { P.shadow(24, 42, 18, 4, 0.4); for (const [x, w, h] of [[34, 6, 20], [13, 6, 24], [24, 7, 36]]) P.fill(curve(x, 42, x, 42 - h * 0.6, x + R() * 3 - 1.5, 42 - h, w, 0.6), "#78708a", { r: w, tex: (q, y) => (y % 5 === 0 ? -0.12 : 0) + (hash(q, y, 5) - 0.5) * 0.08 }); P.outline(); });
  object("bones", 2, (P) => { P.shadow(24, 38, 18, 5, 0.3); const c = "#e4dcc4"; for (const [a, b, d, e] of [[9, 36, 27, 28], [22, 38, 41, 33]]) { P.fill(uni(cap(a, b, d, e, 1.6), circ(a, b - 1.6, 2.2), circ(a, b + 1.6, 2.2), circ(d, e - 1.6, 2.2), circ(d, e + 1.6, 2.2)), c, { r: 2.4 }); } P.fill(melt(2, circ(22, 21, 8), rect(18, 25, 8, 7, 2)), c, { r: 7 }); for (const x of [19, 25]) P.fill(ell(x, 22, 2.2, 2.6), "#2a2030", { flat: true, t: -0.3, e: 0 }); P.put(22, 26, INK); for (const x of [20, 22, 24]) P.bar(x, 30, 1, 2, INK, 0.6); P.outline(); });

  // interiors
  const wood = "#a87244", dark = "#7d5230";
  function doorPaint(color, o) {
    o = o || {};
    return (P) => {
      P.fill(rect(-1, -2, 50, 54), o.frame || "#6e4a2e", { r: 3, tex: (x, y) => (hash(x, y >> 2, 8) - 0.5) * 0.1 });
      P.fill(o.arch ? uni(circ(24, 18, 15), rect(9, 18, 30, 32)) : rect(9, 4, 30, 46, 1), color, { r: 2, e: 0.75, tex: (x, y) => ((x - 9) % 6 === 0 ? -0.26 : (x - 9) % 6 === 1 ? 0.1 : 0) + (hash(x, y >> 2, 3) - 0.5) * 0.12 });
      for (const y of o.bands || [12, 36]) { P.fill(rect(9, y, 30, 3), o.metal || "#4a4654", { r: 1.5, e: 0.4 }); for (const x of [12, 23, 34]) P.put(x, y + 1, [220, 220, 232]); }
      P.fill(circ(34, 27, 2.4), o.knob || "#e4b84c", { r: 2.4 });
      P.outline();
    };
  }
  object("door", 1, doorPaint("#9c6638"), { cls: "door" });
  object("door_iron", 1, doorPaint("#767c8c", { frame: "#565a6a", metal: "#3c3f4c", bands: [9, 23, 38] }), { cls: "door" });
  object("door_arch", 1, doorPaint("#8c5a34", { arch: true, frame: "#8b8d98", bands: [16, 36] }), { cls: "door" });
  object("doorway", 1, (P) => { P.fill(rect(-1, -2, 50, 54), "#6e4a2e", { r: 3 }); P.fill(rect(7, 4, 34, 46), "#241a30", { flat: true, t: -0.2, e: 0.7, tex: (x, y) => (y - 4) * 0.004 }); P.outline(); }, { cls: "door" });
  object("cave_mouth", 1, (P, R) => { boulder(P, R, "#6d6472", [[[1, 47], [2, 18], [12, 4], [34, 3], [46, 16], [47, 47]]], { sw: 1 }); P.fill(uni(ell(24, 26, 13, 15), rect(11, 26, 26, 24)), "#1c1428", { flat: true, t: -0.25, e: 0.7 }); }, { cls: "door" });
  object("chair", 1, (P) => { P.shadow(24, 42, 12, 4, 0.34); P.fill(rect(14, 30, 4, 13, 1), dark, { r: 2 }); P.fill(rect(30, 30, 4, 13, 1), dark, { r: 2, t: -0.06 }); P.fill(rect(13, 6, 4, 24, 1.5), wood, { r: 2 }); P.fill(rect(31, 6, 4, 24, 1.5), wood, { r: 2 }); for (const y of [8, 15]) P.fill(rect(16, y, 16, 4, 1), wood, { r: 2 }); P.fill(rect(12, 25, 24, 8, 2), "#c18c54", { r: 3 }); P.outline(); });
  object("stool", 1, (P) => { P.shadow(24, 41, 12, 4, 0.34); for (const x of [15, 30]) P.fill(rect(x, 28, 3, 14, 1), dark, { r: 2 }); P.fill(ell(24, 26, 11, 6), "#c18c54", { r: 4 }); P.outline(); });
  const bed = (c) => (P) => { P.shadow(24, 45, 20, 3, 0.36); P.fill(rect(5, 2, 38, 12, 3), dark, { r: 3 }); P.fill(rect(6, 8, 36, 37, 2), "#e9e4e6", { r: 3 }); P.fill(rect(10, 9, 28, 10, 4), "#fbf8f4", { r: 4 }); P.fill(rect(6, 21, 36, 23, 2), c, { r: 4, tex: (x, y) => ((x + y) % 12 === 0 || (x - y + 48) % 12 === 0 ? 0.1 : 0) }); P.fill(rect(6, 19, 36, 6, 2), "#f4efec", { r: 3 }); P.fill(rect(5, 42, 38, 4, 1), dark, { r: 2 }); P.outline(); };
  object("bed", 1, bed("#b0394a")); object("bed_blue", 1, bed("#4468a8"));
  const shelf = (seed) => (P) => { P.fill(rect(0, 0, 48, 48, 1), dark, { r: 2 }); shelfFill(P, seed); const r = ramp(dark); P.bar(0, 0, 48, 2, r[6]); P.bar(0, 2, 48, 1, r[2]); P.bar(0, 0, 3, 48, r[5]); P.bar(45, 0, 3, 48, r[2]); P.bar(0, 47, 48, 1, INK); P.bar(0, 0, 1, 48, INK); P.bar(47, 0, 1, 48, INK); P.bar(0, 0, 48, 1, INK); };
  object("bookshelf", 1, shelf(5));
  object("shelf", 1, (P) => {
    P.fill(rect(1, 1, 46, 46, 1), "#5a3820", { flat: true, t: -0.3 });
    const jars = [["#b0463c", 6, 3], ["#4f8f62", 15, 4], ["#d2a544", 25, 3], ["#4c74b4", 35, 4]];
    for (const base of [22, 43]) { for (const [c, x, w] of base === 22 ? jars : jars.slice().reverse().map((j, i) => [j[0], 7 + i * 9, j[2]])) { P.fill(ell(x + 3, base - 5, w + 1, 5), c, { r: 4 }); P.fill(rect(x + 1, base - 12, 4, 3), "#e8dcc0", { r: 1.5 }); P.put(x + 1, base - 7, [255, 255, 255]); } P.fill(rect(1, base, 46, 3), wood, { r: 2 }); }
    const r = ramp(dark); P.bar(1, 1, 46, 3, r[5]); P.bar(1, 1, 3, 46, r[5]); P.bar(44, 1, 3, 46, r[2]); P.outline();
  });
  const potShape = (c, on) => (P) => { P.shadow(24, 42, 14, 4, 0.38); P.fill(melt(3, ell(24, 30, 13, 12), rect(18, 12, 12, 8, 2)), c, { r: 11 }); P.fill(ell(24, 12.5, 8.4, 3.4), c, { r: 2, t: 0.1 }); P.fill(ell(24, 12.8, 5.8, 2), "#2a1c26", { flat: true, t: -0.2, e: 0 }); if (on) on(P); P.outline(); };
  object("pot", 1, potShape("#c07a4c", (P) => { for (let x = 12; x < 37; x++) if (P.alpha(x, 27) === 255) { const up = Math.abs((x % 6) - 3); P.put(x, 24 + up, [246, 214, 160]); P.tint(x, 31, [90, 40, 30], 0.6); } }));
  object("vase", 1, potShape("#4a78b0", (P) => { for (let x = 12; x < 37; x++) if (P.alpha(x, 28) === 255) { P.put(x, 25, [226, 238, 250]); P.put(x, 32, [226, 238, 250]); if (x % 4 === 0) P.put(x, 28, [240, 206, 110]); } }));
  object("barrel", 1, (P) => { P.shadow(24, 43, 16, 4, 0.4); P.fill(cut(ell(24, 26, 16.5, 25), uni(rect(0, -9, 48, 16), rect(0, 43, 48, 20))), wood, { r: 13, tex: (x, y) => (x % 6 === 0 ? -0.2 : 0) + (hash(x, y >> 2, 3) - 0.5) * 0.12 }); for (const y of [13, 33]) P.fill(rect(7, y, 34, 4, 1), "#5a5666", { r: 2, clip: (x, q) => P.alpha(x, q) > 200, tex: (x) => -Math.abs(x - 20) * 0.013 }); P.fill(ell(24, 8, 11.5, 4), "#c59556", { r: 2, tex: (x) => (x % 6 === 0 ? -0.2 : 0) }); P.outline(); });
  object("crate", 2, (P) => { P.shadow(24, 44, 21, 3, 0.36); P.fill(rect(5, 5, 38, 39, 1), wood, { r: 2, tex: (x, y) => ((y - 5) % 8 === 0 ? -0.24 : 0) + (hash(x >> 2, y, 3) - 0.5) * 0.14 }); P.fill(cap(11, 11, 37, 38, 2.6), "#bd8a50", { r: 2.4, e: 0.6 }); for (const [x, y, w, h] of [[5, 5, 38, 6], [5, 38, 38, 6], [5, 5, 6, 39], [37, 5, 6, 39]]) P.fill(rect(x, y, w, h, 1), "#c39055", { r: 2, e: 0.5 }); for (const x of [8, 40]) for (const y of [8, 41]) P.put(x, y, INK); P.outline(); });
  object("chest", 1, (P) => drawChest(P, false));
  function drawChest(P, open) {
    P.shadow(24, 43, 19, 4, 0.4);
    const iron = "#d8a83e", side = (x) => P.fill(rect(x, open ? 22 : 9, 5, open ? 21 : 34, 1), iron, { r: 2 });
    if (open) { P.fill(rect(6, 4, 36, 15, 4), "#8a5530", { r: 4 }); P.fill(rect(9, 8, 30, 11, 2), "#2c1c22", { flat: true, t: -0.1, e: 0.5 }); P.fill(rect(6, 20, 36, 7, 1), "#1e141c", { flat: true, t: -0.2, e: 0 }); P.fill(uni(ell(17, 22, 7, 4), ell(29, 21, 8, 5), ell(23, 20, 6, 4)), "#f2c144", { r: 3, tex: (x, y) => (hash(x >> 1, y >> 1, 5) - 0.5) * 0.4 }); P.fill(rect(6, 25, 36, 18, 2), "#9a6036", { r: 3, tex: (x, y) => (y % 6 === 0 ? -0.18 : 0) }); }
    else { P.fill(rect(6, 23, 36, 20, 2), "#9a6036", { r: 3, tex: (x, y) => (y % 6 === 0 ? -0.18 : 0) }); P.fill(cut(ell(24, 23, 18.5, 15), rect(0, 24, 48, 30)), "#ad6e3e", { r: 10, tex: (x, y) => (y % 5 === 0 ? -0.16 : 0) }); P.fill(rect(5, 22, 38, 4, 1), iron, { r: 2 }); }
    if (!open) { side(10); side(33); } else { P.fill(rect(10, 25, 5, 18, 1), iron, { r: 2 }); P.fill(rect(33, 25, 5, 18, 1), iron, { r: 2 }); }
    P.fill(rect(20, open ? 28 : 21, 8, 10, 2), "#f0c862", { r: 3 }); P.bar(23, open ? 32 : 25, 2, 3, INK); P.outline();
  }
  object("flowerpot", 1, (P) => { P.shadow(24, 43, 11, 3, 0.36); P.fill(poly([[15, 29], [33, 29], [30, 43], [18, 43]]), "#c9744a", { r: 5 }); P.fill(rect(13, 26, 22, 5, 1), "#d8855a", { r: 2 }); for (const [x, y] of [[13, 16], [35, 15], [24, 8]]) { P.fill(curve(24, 28, (24 + x) / 2, y + 6, x, y, 1.2, 0.9), "#4f8f3e", { r: 1.6 }); } P.fill(ell(17, 23, 6, 2.6, 0.5), "#5fa24a", { r: 2 }); P.fill(ell(31, 23, 6, 2.6, -0.5), "#5fa24a", { r: 2 }); for (const [x, y, c] of [[13, 15, "#ee6d8e"], [35, 14, "#f4c04a"], [24, 8, "#ee6d8e"]]) { for (let i = 0; i < 5; i++) { const a = i * 1.257 - 1.57; P.fill(circ(x + Math.cos(a) * 3, y + Math.sin(a) * 3, 2.3), c, { r: 2.3, e: 0.25 }); } P.fill(circ(x, y, 1.6), "#ffe9a0", { r: 2 }); } P.outline(); });
  object("pillar", 1, (P) => { P.shadow(24, 45, 18, 3, 0.4); P.fill(rect(13, 8, 22, 32), "#b4b2bc", { flat: true, tex: (x) => 0.18 - (x - 13) * 0.024 + (x % 4 === 1 ? -0.14 : 0) }); P.fill(rect(9, 2, 30, 5, 1), "#c4c2ca", { r: 2 }); P.fill(rect(11, 6, 26, 4, 1), "#a8a6b2", { r: 2 }); P.fill(rect(11, 37, 26, 4, 1), "#a8a6b2", { r: 2 }); P.fill(rect(8, 40, 32, 6, 1), "#c4c2ca", { r: 2 }); P.outline(); });
  object("pillar_broken", 2, (P) => { P.shadow(24, 45, 18, 3, 0.4); P.fill(poly([[13, 40], [13, 20], [18, 24], [22, 17], [28, 22], [35, 15], [35, 40]]), "#b4b2bc", { flat: true, tex: (x) => 0.18 - (x - 13) * 0.024 + (x % 4 === 1 ? -0.14 : 0) }); P.fill(rect(11, 37, 26, 4, 1), "#a8a6b2", { r: 2 }); P.fill(rect(8, 40, 32, 6, 1), "#c4c2ca", { r: 2 }); P.fill(ell(42, 41, 4, 3), "#a8a6b2", { r: 3 }); P.outline(); });
  object("statue", 1, (P) => { const c = "#a6a8b4"; P.shadow(24, 46, 19, 3, 0.4); P.fill(rect(9, 36, 30, 10, 1), "#8b8d98", { r: 2 }); P.fill(rect(12, 33, 24, 5, 1), c, { r: 2 }); P.fill(poly([[17, 34], [18, 20], [30, 20], [31, 34]], 1), c, { r: 6, tex: (x) => (x % 4 === 0 ? -0.12 : 0) }); P.fill(cap(17, 20, 14, 28, 2.6, 2.2), c, { r: 3 }); P.fill(cap(31, 20, 33, 26, 2.6, 2.2), c, { r: 3 }); P.fill(cap(34, 8, 34, 35, 1.2), c, { r: 1.6, t: 0.06 }); P.fill(poly([[31, 10], [34, 1], [37, 10]]), c, { r: 2 }); P.fill(circ(24, 12, 6.4), c, { r: 6 }); P.fill(uni(rect(17, 5, 14, 5, 2), cap(24, 1.5, 24, 6, 1.6)), "#8b8d98", { r: 3 }); P.bar(21, 12, 2, 2, INK, 0.5); P.bar(26, 12, 2, 2, INK, 0.5); P.outline(); });
  object("cobweb", 1, (P) => { const c = [226, 226, 240]; for (const [x, y] of [[46, 10], [40, 28], [28, 40], [10, 46], [47, 0], [0, 47]]) for (let t = 0; t < 1; t += 0.02) P.put(x * t, y * t, c, 150); for (let r = 9; r < 46; r += 8) for (let a = 0; a <= 1.57; a += 0.01) { const s = 1 - Math.abs(Math.sin(a * 6)) * 0.09; P.put(Math.cos(a) * r * s, Math.sin(a) * r * s, c, 170); } });
  object("fireplace", 1, (P) => { P.fill(rect(2, 0, 44, 48, 1), "#8b8d98", { r: 3, tex: (x, y) => { const b = bricks(x, y, 12, 8, 6, 9); return (b.u < 1 || b.v < 1 ? -0.28 : 0) + (b.id - 0.5) * 0.18; } }); P.fill(rect(0, 8, 48, 5, 1), wood, { r: 2 }); P.fill(uni(circ(24, 28, 13), rect(11, 28, 26, 18)), "#20141c", { flat: true, t: -0.2, e: 0.7 }); P.fill(cap(15, 43, 33, 41, 2.6), dark, { r: 3 }); P.fill(cap(16, 41, 32, 44, 2.4), dark, { r: 3 }); flameAt(P, 24, 33, 1.5); flameAt(P, 18, 37, 0.8); flameAt(P, 30, 37, 0.8); P.outline(); });
  object("stove", 1, (P) => { P.shadow(24, 45, 20, 3, 0.36); P.fill(rect(4, 12, 40, 33, 2), "#565a68", { r: 3 }); P.fill(rect(3, 7, 42, 10, 2), "#767c8c", { r: 3 }); P.fill(ell(15, 11, 6, 2.6), "#30303c", { flat: true, e: 0.4 }); P.fill(ell(33, 11, 6, 2.6), "#30303c", { flat: true, e: 0.4 }); P.fill(rect(10, 23, 28, 16, 2), "#3c3e4a", { r: 2 }); P.fill(rect(14, 26, 20, 9, 1), "#ee7a2c", { flat: true, tex: (x, y) => (hash(x >> 1, y >> 1, 3) - 0.5) * 0.5 }); P.fill(uni(rect(10, 1, 12, 9, 2), cap(22, 4, 26, 3, 1)), "#b86a44", { r: 4 }); P.outline(); });
  object("cauldron", 1, (P) => { P.shadow(24, 42, 18, 4, 0.4); for (const x of [13, 33]) P.fill(cap(x, 36, x, 42, 2), "#3a3a48", { r: 2 }); P.fill(ell(24, 28, 17, 13), "#4a4a5a", { r: 12 }); P.fill(ell(24, 18, 16, 5), "#5e5e70", { r: 2 }); P.fill(ell(24, 18, 13, 3.6), "#5fd05a", { flat: true, t: 0.1, e: 0.4 }); for (const [x, y, s] of [[19, 17, 2.4], [28, 18, 3], [24, 11, 2], [30, 7, 1.6]]) { P.fill(circ(x, y, s), "#8cf07a", { r: s }); P.put(x - 1, y - 1, [240, 255, 230]); } P.outline(); });
  object("well", 1, (P) => { P.shadow(24, 44, 20, 4, 0.4); P.fill(rect(6, 28, 36, 16, 5), "#96918c", { r: 5, tex: (x, y) => { const b = bricks(x, y, 9, 7, 4, 3); return (b.u < 1 || b.v < 1 ? -0.26 : 0) + (b.id - 0.5) * 0.2; } }); P.fill(ell(24, 28, 18, 6), "#b0aaa4", { r: 2.4 }); P.fill(ell(24, 28, 13, 3.6), "#1e3a5a", { flat: true, t: -0.1, e: 0.5 }); for (const x of [8, 36]) P.fill(rect(x, 9, 4, 20, 1), wood, { r: 2 }); P.fill(cap(24, 13, 24, 23, 0.6), "#d8c49a", { flat: true }); P.fill(rect(20, 20, 8, 7, 1), "#8a5c34", { r: 3 }); P.fill(poly([[2, 13], [24, 0], [46, 13], [46, 16], [2, 16]]), "#b8473c", { r: 5, tex: (x, y) => (y % 4 === 0 || (x + (y >> 2) * 3) % 6 === 0 ? -0.18 : 0) }); P.outline(); });
  object("fountain", 1, (P) => { P.shadow(24, 44, 22, 4, 0.4); P.fill(ell(24, 34, 22, 11), "#b4b2bc", { r: 5 }); P.fill(ell(24, 32, 18, 7.4), "#4c9cd4", { flat: true, e: 0.6, tex: (x, y) => (Math.sin(Math.hypot((x - 24) / 2.4, y - 32) * 1.5) > 0.5 ? 0.2 : 0) }); P.fill(rect(21, 14, 6, 18, 2), "#a8a6b2", { r: 3 }); P.fill(ell(24, 14, 10, 4), "#c4c2ca", { r: 3 }); P.fill(ell(24, 13, 7, 2), "#6fbbe8", { flat: true, t: 0.1, e: 0.4 }); for (const s of [-1, 1]) { P.fill(curve(24, 6, 24 + s * 9, 3, 24 + s * 12, 28, 1.2, 0.8), "#bfe6f8", { flat: true, t: 0.12, e: 0.2 }); P.fill(curve(24, 6, 24 + s * 4, 5, 24 + s * 6, 13, 1, 0.7), "#e4f6fc", { flat: true, t: 0.15, e: 0.15 }); } P.outline(); });
  object("lamp_post", 1, (P) => { P.shadow(24, 45, 9, 3, 0.36); P.fill(rect(19, 40, 10, 5, 1), "#4d5264", { r: 2 }); P.fill(cap(24, 40, 24, 16, 1.8), "#4d5264", { r: 2 }); P.fill(poly([[18, 15], [17, 6], [31, 6], [30, 15]]), "#ffdc7a", { flat: true, t: 0.15, tex: (x, y) => -Math.hypot(x - 24, y - 11) * 0.03 }); P.bar(23, 6, 1, 9, "#4d5264"); P.fill(poly([[15, 6], [24, 0], [33, 6]]), "#4d5264", { r: 2 }); P.fill(rect(17, 14, 14, 3, 1), "#4d5264", { r: 2 }); P.outline(); P.glow(24, 11, 18, "#ffd980", 0.32); });
  object("candles", 1, (P) => { P.shadow(24, 41, 14, 4, 0.32); for (const [x, y] of [[15, 25], [33, 27], [24, 18]]) { P.fill(rect(x - 3, y, 6, 40 - y, 1), "#ece2c8", { r: 3 }); flameAt(P, x, y - 5, 0.6); } P.fill(ell(24, 40, 14, 3), "#c79a3e", { r: 2 }); P.outline(); });
  object("sign_wood", 1, (P) => drawSign(P));
  function drawSign(P) { P.shadow(24, 44, 11, 3, 0.36); P.fill(rect(21, 24, 6, 20, 1), dark, { r: 3 }); P.fill(rect(6, 7, 36, 21, 2), "#b98350", { r: 3, tex: (x, y) => ((y - 7) % 7 === 0 ? -0.2 : 0) + (hash(x >> 2, y, 3) - 0.5) * 0.14 }); for (const [y, w] of [[12, 24], [17, 20], [22, 14]]) P.bar(12, y, w, 2, "#5a3820"); for (const x of [8, 39]) { P.put(x, 9, INK); P.put(x, 25, INK); } P.outline(); }
  object("signpost", 1, (P) => { P.shadow(24, 45, 10, 3, 0.36); P.fill(rect(22, 3, 5, 42, 1), dark, { r: 3 }); P.fill(poly([[8, 7], [36, 7], [42, 12], [36, 17], [8, 17]]), "#b98350", { r: 3 }); P.fill(poly([[40, 20], [12, 20], [6, 25], [12, 30], [40, 30]]), "#a87244", { r: 3 }); P.bar(13, 11, 18, 2, "#5a3820"); P.bar(16, 24, 18, 2, "#5a3820"); P.outline(); });
  object("gravestone", 2, (P, R, v) => { P.shadow(24, 44, 17, 3, 0.4); if (v) P.fill(uni(rect(20, 5, 8, 38, 1), rect(11, 13, 26, 8, 1)), "#9a9ca8", { r: 3 }); else P.fill(uni(circ(24, 19, 13), rect(11, 19, 26, 24)), "#9a9ca8", { r: 4, tex: (x, y) => (hash(x >> 1, y >> 1, 7) - 0.5) * 0.12 }); if (!v) for (const [y, w] of [[18, 14], [23, 14], [28, 9]]) P.bar(17, y, w, 1, INK, 0.55); P.fill(ell(15, 43, 6, 2.6), "#6b9a3f", { r: 2 }); P.fill(ell(33, 43, 5, 2.4), "#6b9a3f", { r: 2 }); P.outline(); });
  object("haystack", 2, (P, R) => { P.shadow(24, 43, 20, 4, 0.38); P.fill(melt(4, ell(24, 28, 19, 15), ell(24, 17, 11, 10)), "#dcb04a", { r: 13, tex: (x, y) => (hash(x + (y >> 1), y >> 2, 3) - 0.5) * 0.34 }); for (let i = 0; i < 16; i++) { const x = 8 + R() * 32, y = 16 + R() * 26; if (P.alpha(x, y)) P.line(x, y, x + 3 - R() * 6, y + 4, ramp("#dcb04a")[R() > 0.5 ? 7 : 2]); } P.outline(); });
  object("scarecrow", 1, (P) => { P.shadow(24, 45, 9, 3, 0.36); P.fill(cap(24, 12, 24, 45, 1.6), dark, { r: 2 }); P.fill(cap(6, 22, 42, 22, 1.6), dark, { r: 2 }); P.fill(poly([[10, 19], [38, 19], [38, 26], [31, 27], [33, 39], [15, 39], [17, 27], [10, 26]]), "#5a78a8", { r: 4 }); P.fill(rect(20, 30, 6, 6), "#c8653e", { r: 2 }); P.fill(circ(24, 12, 6.4), "#e2c48c", { r: 6 }); P.bar(21, 11, 2, 2, INK); P.bar(26, 11, 2, 2, INK); P.bar(21, 15, 6, 1, INK); P.fill(ell(24, 7.4, 12, 2.6), "#c79a3e", { r: 2 }); P.fill(poly([[18, 7], [21, 0], [28, 0], [30, 7]]), "#d2a84a", { r: 3 }); P.outline(); });
  object("tent", 1, (P) => { P.shadow(24, 44, 23, 4, 0.4); P.fill(poly([[2, 44], [24, 4], [46, 44]]), "#d8b06a", { flat: true, tex: (x, y) => (x < 24 ? 0.12 : -0.14) + ((x - 24) % 8 === 0 ? -0.1 : 0) - y * 0.003 }); P.fill(poly([[16, 44], [24, 17], [32, 44]]), "#30222c", { flat: true, t: -0.2, e: 0.6 }); P.fill(poly([[16, 44], [24, 17], [20, 44]]), "#eacb8c", { flat: true, t: 0.05 }); P.fill(cap(24, 6, 24, 1, 1), dark, { r: 2 }); P.outline(); });
  object("campfire", 1, (P) => { P.shadow(24, 40, 18, 6, 0.4); for (let i = 0; i < 9; i++) { const a = (i / 9) * 6.28; P.fill(ell(24 + Math.cos(a) * 16, 37 + Math.sin(a) * 6, 4, 3), "#96918c", { r: 3 }); } P.fill(cap(14, 38, 34, 33, 2.6), dark, { r: 3 }); P.fill(cap(14, 33, 34, 38, 2.6), dark, { r: 3 }); flameAt(P, 24, 24, 1.7); P.outline(0.5); });
  object("sacks", 1, (P) => { P.shadow(24, 43, 20, 4, 0.38); for (const [x, y, s] of [[14, 32, 10], [33, 33, 10], [24, 22, 10]]) { P.fill(melt(3, ell(x, y, s, s * 0.95), cap(x, y - s, x, y - s - 3, 2.4, 3.4)), "#cfae7c", { r: 9, tex: (q, v) => ((q + v) % 2 ? 0.03 : -0.03) }); P.bar(x - 2, y - s, 5, 1, "#7d5230"); } P.outline(); });
  object("weapon_rack", 1, (P) => { P.shadow(24, 44, 20, 3, 0.34); for (const [x, c] of [[12, 0], [24, 1], [36, 2]]) { P.fill(cap(x, 40, x, 14, 1.4), c === 0 ? "#c4ccd8" : wood, { r: 2 }); if (c === 0) { P.fill(poly([[x - 2.4, 30], [x - 2.4, 8], [x, 3], [x + 2.4, 8], [x + 2.4, 30]]), "#ccd6e2", { r: 2 }); P.fill(rect(x - 6, 29, 12, 3, 1), "#d8a83e", { r: 2 }); } else if (c === 1) P.fill(poly([[x - 3.6, 13], [x, 2], [x + 3.6, 13], [x, 16]]), "#ccd6e2", { r: 3 }); else P.fill(uni(ell(x - 4, 11, 5, 7), rect(x - 3, 8, 6, 6)), "#ccd6e2", { r: 3 }); } for (const y of [18, 35]) P.fill(rect(4, y, 40, 4, 1), "#8f5f36", { r: 2 }); for (const x of [4, 41]) P.fill(rect(x, 14, 4, 30, 1), dark, { r: 2 }); P.outline(); });
  object("throne", 1, (P) => { P.shadow(24, 45, 19, 3, 0.38); P.fill(poly([[9, 44], [9, 8], [15, 2], [33, 2], [39, 8], [39, 44]]), "#d8a83e", { r: 4 }); P.fill(rect(14, 7, 20, 24, 3), "#a8303e", { r: 4, tex: (x, y) => ((x + y) % 8 === 0 || (x - y + 48) % 8 === 0 ? -0.12 : 0) }); P.fill(rect(12, 27, 24, 9, 3), "#c03c4a", { r: 4 }); for (const x of [6, 36]) P.fill(rect(x, 22, 6, 22, 2), "#e8bf52", { r: 3 }); P.fill(circ(24, 3.6, 2.6), "#58a8e8", { r: 2.6 }); P.outline(); });
  object("altar", 1, (P) => { P.shadow(24, 45, 21, 3, 0.4); P.fill(rect(6, 22, 36, 23, 1), "#a8a6b2", { r: 3 }); P.fill(rect(3, 15, 42, 9, 1), "#c4c2ca", { r: 3 }); P.fill(poly([[17, 15], [31, 15], [31, 36], [24, 41], [17, 36]]), "#5a4a9a", { r: 3 }); P.fill(poly([[24, 24], [28, 29], [24, 34], [20, 29]]), "#e8bf52", { r: 2 }); flameAt(P, 9, 8, 0.6); flameAt(P, 39, 8, 0.6); P.outline(); });
  object("mirror", 1, (P) => { P.shadow(24, 45, 12, 3, 0.34); P.fill(ell(24, 21, 14, 20), "#d8a83e", { r: 3 }); P.fill(ell(24, 21, 10.5, 16.5), "#a4d4e8", { flat: true, e: 0.6, tex: (x, y) => ((x + y) % 24 < 5 ? 0.24 : 0) - y * 0.005 }); P.fill(rect(16, 40, 16, 5, 1), "#b8842e", { r: 2 }); P.outline(); });
  object("piano", 1, (P) => { P.shadow(24, 45, 22, 3, 0.36); P.fill(rect(3, 3, 42, 41, 2), "#5a3426", { r: 3 }); P.fill(rect(6, 7, 36, 12, 1), "#6e4230", { r: 2 }); P.fill(rect(2, 24, 44, 8, 1), "#f2ece0", { r: 1.5 }); for (let x = 4; x < 45; x += 4) { P.bar(x, 25, 1, 6, "#8a8078"); if (x % 12 !== 0) P.bar(x - 1, 24, 2, 4, INK); } P.outline(); });
  object("clock", 1, (P) => { P.shadow(24, 46, 13, 2, 0.34); P.fill(rect(13, 4, 22, 42, 2), "#8a5530", { r: 3 }); P.fill(poly([[11, 6], [24, 0], [37, 6]]), "#a06a3c", { r: 3 }); P.fill(circ(24, 14, 7), "#f4ecd8", { r: 2 }); P.line(24, 14, 24, 9, INK); P.line(24, 14, 27, 16, INK); P.fill(rect(17, 24, 14, 18, 1), "#2c1c22", { flat: true, t: -0.1 }); P.line(24, 24, 24, 34, "#d8a83e"); P.fill(circ(24, 36, 3), "#f0c862", { r: 3 }); P.outline(); });
  object("rug", 1, (P) => { P.fill(ell(24, 24, 22, 17), "#8f3a4a", { flat: true, tex: (x, y) => (Math.floor(Math.hypot((x - 24) / 22, (y - 24) / 17) * 5) % 2 ? 0.16 : -0.04) }); P.fill(ell(24, 24, 6, 4.4), "#e0b45a", { flat: true, e: 0.2 }); P.outline(0.6); });
  object("trapdoor", 1, (P) => { P.fill(rect(6, 8, 36, 34, 1), "#8f5f36", { r: 2, tex: (x) => ((x - 6) % 7 === 0 ? -0.26 : 0) }); for (const y of [13, 33]) P.fill(rect(6, y, 36, 3), "#565a68", { r: 1.5 }); P.fill(cut(circ(24, 25, 4.4), circ(24, 25, 2.6)), "#9a9ca8", { r: 2 }); P.outline(); });
  object("hole", 1, (P) => { P.fill(ell(24, 26, 19, 14), "#6d6472", { r: 3 }); P.fill(ell(24, 27, 16, 11), "#140e1e", { flat: true, t: -0.3, e: 0.5 }); P.outline(0.5); });
  object("ladder", 1, (P) => { for (const x of [13, 32]) P.fill(rect(x, -2, 4, 52), wood, { r: 2 }); for (let y = 4; y < 48; y += 10) P.fill(rect(13, y, 23, 4, 1), "#c18c54", { r: 2 }); P.outline(); });
  object("market_stall", 1, (P) => { P.shadow(24, 45, 23, 3, 0.4); P.fill(rect(4, 28, 40, 16, 1), "#8f5f36", { r: 2, tex: (x) => (x % 8 === 0 ? -0.2 : 0) }); for (const x of [3, 41]) P.fill(rect(x, 8, 4, 36), dark, { r: 2 }); for (const [x, c] of [[10, "#dc3c34"], [17, "#f0a83a"], [24, "#7fae42"], [31, "#dc3c34"], [38, "#f4d44a"]]) { P.fill(circ(x, 26, 3.4), c, { r: 3 }); P.put(x - 1, 25, [255, 244, 230]); } P.fill(poly([[1, 18], [6, 4], [42, 4], [47, 18]]), "#e8e2d8", { r: 3, tex: (x) => 0, k: 0.5 }); for (let i = 0; i < 3; i++) P.fill(poly([[1 + i * 16, 18], [6 + i * 12.6, 4], [12 + i * 12.6, 4], [9 + i * 16, 18]]), "#c8443c", { r: 3, k: 0.5, e: 0 }); for (let i = 0; i < 6; i++) P.fill(ell(5 + i * 7.8, 18, 4, 3.4), i % 2 ? "#e8e2d8" : "#c8443c", { r: 3 }); P.outline(); });
  object("anvil", 1, (P) => { P.shadow(24, 43, 17, 4, 0.4); P.fill(rect(13, 30, 22, 13, 2), "#7f5533", { r: 4 }); P.fill(uni(rect(12, 14, 26, 8, 1), poly([[12, 14], [2, 16], [12, 21]]), poly([[19, 21], [31, 21], [29, 27], [34, 31], [16, 31], [21, 27]])), "#767c8c", { r: 4 }); P.outline(); });
  object("beehive", 1, (P) => { P.shadow(24, 43, 14, 4, 0.36); P.fill(melt(2, ell(24, 13, 7, 5), ell(24, 20, 11, 5.5), ell(24, 28, 13, 6), ell(24, 36, 12, 6)), "#dca83e", { r: 9, tex: (x, y) => (y % 7 === 0 ? -0.18 : 0) }); P.fill(ell(24, 33, 3.4, 3), "#2c1c12", { flat: true, t: -0.2, e: 0.3 }); for (const [x, y] of [[40, 12], [7, 20], [38, 28]]) { P.bar(x, y, 3, 2, "#f4c83a"); P.put(x + 1, y, INK); P.put(x + 1, y - 1, [240, 246, 255]); } P.outline(); });
  object("coral", 3, (P, R) => { const c = ["#ec6f7c", "#f0a24a", "#b46ad8"][Math.floor(R() * 3)]; for (const [x, y] of [[9, 14], [18, 7], [29, 6], [39, 15]]) P.fill(curve(24, 43, (24 + x) / 2, 30, x, y, 3.4, 2), c, { r: 3 }); for (const [x, y, a, b] of [[13, 25, 6, 20], [35, 25, 42, 22]]) P.fill(curve(x, y, a, b, a, b - 3, 2.4, 1.6), c, { r: 2.4 }); P.outline(); });
  object("starfish", 2, (P) => { P.shadow(25, 27, 11, 8, 0.26); const pts = []; for (let i = 0; i < 10; i++) { const a = (i / 10) * 6.28 - 1.57, r = i % 2 ? 4 : 11; pts.push([24 + Math.cos(a) * r, 24 + Math.sin(a) * r]); } P.fill(poly(pts, 1.6), "#ee8a4c", { r: 4, tex: (x, y) => (hash(x, y, 5) > 0.85 ? 0.2 : 0) }); P.outline(); });
  object("portal", 1, (P) => { P.shadow(24, 45, 18, 3, 0.4); P.fill(cut(ell(24, 23, 20, 23), ell(24, 24, 14, 17)), "#76708a", { r: 4, tex: (x, y) => { const a = Math.floor(Math.atan2(y - 23, x - 24) * 3); return (a % 2 ? 0.08 : -0.06); } }); P.fill(ell(24, 24, 14, 17), "#7a4ae0", { flat: true, e: 0.5, tex: (x, y) => { const d = Math.hypot((x - 24) / 14, (y - 24) / 17), a = Math.atan2(y - 24, x - 24); return Math.sin(a * 3 + d * 10) * 0.22 + 0.25 * (1 - d); } }); P.outline(); P.glow(24, 24, 24, "#b08aff", 0.2); });

  // ---------- rendering + caches ----------
  const bufs = new Map(), cans = new Map();
  const cacheMax = 6000;
  function pick(def, cx, cy) {
    if (def.kind === "object") return def.vars > 1 ? Math.floor(hash(cx, cy, 77) * def.vars) : 0;
    return wrap(cy, 4) * 4 + wrap(cx, 4);
  }
  function buffer(key, sub, mask) {
    const def = defs[key], id = key + "|" + sub + "|" + (mask == null ? "" : mask);
    let P = bufs.get(id);
    if (P) return P;
    P = A.pen(S, S);
    const ox = (sub % 4) * S, oy = Math.floor(sub / 4) * S;
    if (def.kind === "ground") def.paint(P, ox, oy);
    else if (def.kind === "joined") def.paint(P, mask == null ? def.alone : mask, ox, oy);
    else def.paint(P, A.rng(sub * 977 + key.length * 131 + key.charCodeAt(0)), sub);
    if (bufs.size > cacheMax) bufs.clear();
    bufs.set(id, P);
    return P;
  }
  function canvasFor(id, make) {
    let c = cans.get(id);
    if (!c) { c = A.canvasOf(make()); if (cans.size > cacheMax) cans.clear(); cans.set(id, c); }
    return c;
  }
  const tileCanvas = (key, sub, mask) => canvasFor(key + "|" + (sub || 0) + "|" + (mask == null ? "" : mask), () => buffer(key, sub || 0, mask));

  const BANK = ramp("#8a623c"), FOAM = [232, 246, 252];
  const DIRS = [[0, -1, 1], [1, 0, 2], [0, 1, 4], [-1, 0, 8], [1, -1, 16], [1, 1, 32], [-1, 1, 64], [-1, -1, 128]];
  // Distance from a pixel to the nearest flagged neighbour, and whether that
  // neighbour lies above (land above water shows the face of its bank).
  function toEdge(mask, x, y) {
    const u = x + 0.5, v = y + 0.5, r = S - u, b = S - v;
    let d = 99, up = false;
    if (mask & 1 && v < d) { d = v; up = true; }
    if (mask & 2 && r < d) { d = r; up = false; }
    if (mask & 4 && b < d) { d = b; up = false; }
    if (mask & 8 && u < d) { d = u; up = false; }
    if (mask & 16) { const q = Math.hypot(r, v); if (q < d) { d = q; up = v > r; } }
    if (mask & 32) { const q = Math.hypot(r, b); if (q < d) { d = q; up = false; } }
    if (mask & 64) { const q = Math.hypot(u, b); if (q < d) { d = q; up = false; } }
    if (mask & 128) { const q = Math.hypot(u, v); if (q < d) { d = q; up = v > u; } }
    return { d, up };
  }
  function spill(P, a, b, mask, sub) {
    const ox = (sub % 4) * S, oy = Math.floor(sub / 4) * S, src = buffer(b.key, sub), base = b.reach || 7, seed = b.prio + 500;
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const { d, up } = toEdge(mask, x, y);
      if (d > 30) continue;
      const X = ox + x, Y = oy + y, wob = noise(X, Y, 16, seed) * 0.6 + noise(X, Y, 6, seed + 1) * 0.4;
      if (b.wet) { // shallow over deep: a dithered shelf
        const q = d - 5 - wob * 9;
        if (q < 0 || (q < 7 && hash(X, Y, 3) > q / 7)) { const i = (y * S + x) * 4; P.put(x, y, [src.d[i], src.d[i + 1], src.d[i + 2]], q < 0 ? 255 : 170); }
        continue;
      }
      const jag = b.edge === "grass" ? (noise(X, Y, 3, seed + 2) - 0.5) * 4 : 0;
      const e = d - (a.wet ? base * 0.55 : base * 0.5) - (wob - 0.5) * base * (a.wet ? 0.9 : 1.25) - jag;
      const i = (y * S + x) * 4;
      if (e < 0) {
        const c = [src.d[i], src.d[i + 1], src.d[i + 2]];
        P.put(x, y, e > -1 ? mix(c, INK, b.edge === "snow" ? 0.16 : 0.34) : e > -2.2 ? mix(c, [255, 250, 210], 0.16) : c);
        continue;
      }
      if (a.wet) {
        const face = a.still ? 1.5 : up ? 7 : 2.4, q = e - face;
        if (q < 0) { P.put(x, y, tone(BANK, (up ? 0.62 : 0.4) - (e / face) * 0.42 + (noise(X, Y, 6, 520) - 0.5) * 0.24, X, Y, 0.4)); continue; }
        if (a.molten) { if (q < 2) P.put(x, y, [255, 214, 110], 220); continue; }
        if (a.still) { if (q < 1.4) P.put(x, y, FOAM, 150); continue; }
        if (q < 1.5) P.put(x, y, FOAM, 235);
        else if (q < 3.4) P.put(x, y, FOAM, noise(X, Y, 6, 523) > 0.45 ? 95 : 40);
        else if (q > 5 && q < 6.2 && noise(X, Y, 12, 524) > 0.5) P.put(x, y, FOAM, 120);
        continue;
      }
      if (e < 1.4) P.put(x, y, INK, 88); else if (e < 3) P.put(x, y, INK, 38);
    }
  }
  // A patch of ground with nothing beside it (tall grass on its own layer)
  // frays into the tile below instead of stopping at the cell's square edge.
  function patch(def, sub, bare) {
    const P = A.pen(S, S), src = buffer(def.key, sub).d, ox = (sub % 4) * S, oy = Math.floor(sub / 4) * S, seed = def.prio + 540;
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const X = ox + x, Y = oy + y, i = (y * S + x) * 4;
      const e = toEdge(bare, x, y).d - noise(X, Y, 16, seed) * 9 - noise(X, Y, 4, seed + 1) * 5;
      if (e < -1) continue;
      if (e < 0) { P.put(x, y, INK, 70); continue; }
      const c = [src[i], src[i + 1], src[i + 2]];
      P.put(x, y, e < 1 ? mix(c, INK, 0.3) : c);
    }
    return P;
  }
  function carpetTrim(P, def, open) {
    const g = ramp(def.border), r = ramp(def.base);
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      let d = 99;
      if (open & N) d = Math.min(d, y); if (open & E) d = Math.min(d, 47 - x); if (open & SO) d = Math.min(d, 47 - y); if (open & W) d = Math.min(d, x);
      if (open & 16) d = Math.min(d, Math.max(47 - x, y)); if (open & 32) d = Math.min(d, Math.max(47 - x, 47 - y)); if (open & 64) d = Math.min(d, Math.max(x, 47 - y)); if (open & 128) d = Math.min(d, Math.max(x, y));
      if (d > 8) continue;
      P.put(x, y, d === 0 ? r[0] : d === 1 ? r[3] : d === 2 ? g[6] : d === 3 ? g[4] : d === 4 ? g[2] : d < 7 ? r[3] : d === 7 ? g[4] : r[2]);
    }
  }
  const RAIL = (P, open) => {
    for (const [bit, x] of [[W, 2], [E, 41]]) if (open & bit) { P.fill(rect(x, -2, 5, 52, 1), "#8a5a32", { r: 2 }); for (const y of [4, 28]) P.fill(rect(x - 1, y, 7, 7, 1), "#7b5230", { r: 2 }); }
    for (const [bit, y] of [[N, 0], [SO, 43]]) if (open & bit) P.fill(rect(-2, y, 52, 5, 1), "#8a5a32", { r: 2 });
  };

  /* Draw one cell with its surroundings taken into account. `at(dx, dy)` returns
     the art key of a neighbour in the same layer (null = not built-in art, or
     undefined past the map edge, which counts as "carries on", "" = empty). */
  const TALL = { wall: 1, cliff: 1, cavewall: 1, door: 1 };
  const shade = () => canvasFor("shade", () => { const P = A.pen(S, S); [92, 84, 72, 60, 48, 38, 28, 20, 12, 6].forEach((a, y) => { for (let x = 0; x < S; x++) P.put(x, y, INK, a); }); return P; });
  function drawCell(g, key, cx, cy, dx, dy, at) {
    const done = drawBase(g, key, cx, cy, dx, dy, at), def = defs[key];
    if (done && def.kind === "ground") { const up = defs[at(0, -1)]; if (up && TALL[up.cls]) g.drawImage(shade(), dx, dy); }
    return done;
  }
  function drawBase(g, key, cx, cy, dx, dy, at) {
    const def = defs[key];
    if (!def) return false;
    const sub = pick(def, cx, cy);
    if (def.kind === "object") { g.drawImage(tileCanvas(key, sub), dx, dy); return true; }
    if (def.kind === "joined") {
      let m = 0;
      for (const [ox, oy, bit] of DIRS) {
        if (bit > 8) break;
        const k = at(ox, oy), q = k && defs[k];
        if (k === undefined || (q && (q.cls === def.cls || (def.cls === "wall" && (q.cls === "door" || (q.cls === "roof" && bit === N)))))) m |= bit;
      }
      const fixture = def.paint.fixture;
      if (fixture) {
        const near = DIRS.slice(0, 4).map(([ox, oy]) => at(ox, oy));
        const host = [near[3], near[1], near[0], near[2]].find((k) => k && defs[k] && defs[k].cls === "wall" && !defs[k].paint.fixture);
        // On its own layer the wall is underneath already; beside a wall it borrows that wall.
        const alone = near.every((k) => !k);
        if (host && !alone) g.drawImage(tileCanvas(host, sub, m), dx, dy);
        if (host || alone) { g.drawImage(canvasFor("fixture|" + key, () => { const P = A.pen(S, S); fixture(P); return P; }), dx, dy); return true; }
      }
      g.drawImage(tileCanvas(key, sub, m), dx, dy);
      return true;
    }
    if (def.across) { // planks lie across the way you walk
      const next = (ox, oy) => { const k = at(ox, oy), q = k && defs[k]; return q && q.cls === def.cls ? 0 : k === undefined || !q || !q.wet ? 1 : 2; };
      const ew = next(-1, 0) + next(1, 0), ns = next(0, -1) + next(0, 1);
      if (ns > ew) g.drawImage(canvasFor("across|" + key + "|" + sub, () => { const P = A.pen(S, S); def.across(P, (sub % 4) * S, Math.floor(sub / 4) * S); return P; }), dx, dy);
      else g.drawImage(tileCanvas(key, sub), dx, dy);
    } else {
      let bare = 0; // empty cells around a patch painted on an upper layer
      if (def.edge) for (const [ox, oy, bit] of DIRS) if (at(ox, oy) === "") bare |= bit;
      g.drawImage(bare ? canvasFor("patch|" + key + "|" + sub + "|" + bare, () => patch(def, sub, bare)) : tileCanvas(key, sub), dx, dy);
    }
    if (def.cls === "carpet" || def.cls === "bridge") {
      let open = 0;
      for (const [ox, oy, bit] of DIRS) { const k = at(ox, oy), q = k && defs[k]; if (k !== undefined && (!q || (def.cls === "carpet" ? q.key !== key : (q.cls !== def.cls && q.wet)))) open |= bit; }
      if (open) g.drawImage(canvasFor("trim|" + key + "|" + open, () => { const P = A.pen(S, S); if (def.cls === "carpet") carpetTrim(P, def, open); else RAIL(P, open); return P; }), dx, dy);
      return true;
    }
    let list = null;
    for (const [ox, oy, bit] of DIRS) {
      const k = at(ox, oy), q = k && defs[k];
      if (!q || q.kind !== "ground" || !(q.prio > def.prio) || q.grp === def.grp || !(q.edge || (q.wet && def.wet)) || !def.prio) continue;
      list = list || {};
      if (!list[q.grp]) list[q.grp] = { def: q, mask: 0 };
      list[q.grp].mask |= bit;
    }
    if (!list) return true;
    const order = Object.values(list).sort((a, b) => a.def.prio - b.def.prio);
    g.drawImage(canvasFor("spill|" + key + "|" + sub + "|" + order.map((q) => q.def.key + ":" + q.mask).join(","), () => {
      const P = A.pen(S, S);
      for (const q of order) spill(P, def, q.def, q.mask, sub);
      return P;
    }), dx, dy);
    return true;
  }

  /* Tiles beyond the original 58: [key, name, walkable, category]. Ground tiles
     count as terrain. The palette shows them in this order. */
  const EXTRA = [
    ["grass_lush", "Lush Grass", true], ["grass_dry", "Dry Grass", true], ["grass_autumn", "Autumn Grass", true], ["forest_floor", "Forest Floor", true], ["meadow", "Flower Meadow", true], ["magic_grass", "Moonlit Grass", true],
    ["wheat", "Wheat Field", true], ["tilled", "Tilled Soil", true], ["crops", "Crops", true], ["mud", "Mud", true], ["gravel", "Gravel", true], ["ash", "Ash", true],
    ["straw", "Straw", true], ["snowpath", "Snowy Path", true], ["shallows", "Shallow Water", true], ["poison", "Poison Pool", false], ["cloud", "Clouds", true], ["cobblestone", "Cobblestone", true],
    ["flagstone", "Garden Flagstones", true], ["terracotta", "Terracotta Floor", true], ["sandstonefloor", "Sandstone Floor", true], ["dungeonfloor", "Dungeon Floor", true], ["runefloor", "Rune Floor", true], ["marble", "Marble Floor", true],
    ["darkwood", "Dark Wood Floor", true], ["parquet", "Parquet Floor", true], ["mosaic", "Mosaic Floor", true], ["metalfloor", "Metal Floor", true], ["stairs_wood", "Wooden Stairs", true], ["carpet_blue", "Blue Carpet", true],
    ["carpet_green", "Green Carpet", true], ["carpet_purple", "Purple Carpet", true], ["wall_plaster", "Timber Wall", false], ["window_plaster", "Timber Wall Window", false], ["window_lit", "Lit Window", false], ["wall_log", "Log Wall", false],
    ["window_stone", "Stone Wall Window", false], ["wall_castle", "Castle Wall", false], ["banner_wall", "Castle Banner Wall", false], ["wall_dungeon", "Dungeon Wall", false], ["torch_dungeon", "Dungeon Wall Torch", false], ["wall_sandstone", "Sandstone Wall", false],
    ["wall_marble", "Marble Wall", false], ["wall_ice", "Ice Wall", false], ["wall_hell", "Ember Wall", false], ["bookwall", "Library Wall", false], ["cavewall_ice", "Ice Cave Wall", false], ["cavewall_red", "Red Cave Wall", false],
    ["roof_green", "Green Roof", false], ["roof_slate", "Slate Roof", false], ["roof_wood", "Wooden Roof", false], ["roof_thatch", "Thatched Roof", false], ["roof_gold", "Golden Roof", false], ["door_iron", "Iron Door (passable)", true],
    ["door_arch", "Arched Door (passable)", true], ["doorway", "Open Doorway (passable)", true], ["cave_mouth", "Cave Entrance (passable)", true], ["fence_white", "Picket Fence", false], ["fence_iron", "Iron Fence", false], ["hedge", "Hedge", false],
    ["wall_low", "Low Stone Wall", false], ["forest", "Dense Forest", false], ["tree_autumn", "Autumn Tree", false], ["tree_golden", "Golden Tree", false], ["tree_blossom", "Blossom Tree", false], ["tree_fruit", "Apple Tree", false],
    ["tree_magic", "Moonlit Tree", false], ["birch", "Birch Tree", false], ["palm", "Palm Tree", false], ["willow", "Willow Tree", false], ["bamboo", "Bamboo", false], ["stump", "Tree Stump", false],
    ["log", "Fallen Log", false], ["bush_berry", "Berry Bush", false], ["bush_flower", "Flowering Bush", false], ["bush_snow", "Snowy Bush", false], ["fern", "Fern (passable)", true], ["reeds", "Reeds (passable)", true],
    ["vines", "Hanging Vines (passable)", true], ["sunflowers", "Sunflowers", false], ["rock_moss", "Mossy Rock", false], ["rock_snow", "Snowy Rock", false], ["rock_small", "Small Rocks (passable)", true], ["ore", "Gold Ore", false],
    ["crystals_red", "Red Crystals", false], ["crystals_green", "Green Crystals", false], ["stalagmite", "Stalagmites", false], ["bones", "Bones (passable)", true], ["coral", "Coral", false], ["starfish", "Starfish (passable)", true],
    ["table_cloth", "Dining Table", false], ["counter_stone", "Stone Counter", false], ["stool", "Stool (passable)", true], ["bed_blue", "Blue Bed", false], ["vase", "Vase", false], ["fireplace", "Fireplace", false],
    ["stove", "Stove", false], ["cauldron", "Cauldron", false], ["candles", "Candles", false], ["weapon_rack", "Weapon Rack", false], ["throne", "Throne", false], ["altar", "Altar", false],
    ["mirror", "Mirror", false], ["piano", "Piano", false], ["clock", "Grandfather Clock", false], ["rug", "Round Rug (passable)", true], ["trapdoor", "Trapdoor (passable)", true], ["ladder", "Ladder (passable)", true],
    ["hole", "Hole", false], ["well", "Well", false], ["fountain", "Fountain", false], ["lamp_post", "Street Lamp", false], ["sign_wood", "Wooden Sign", false], ["signpost", "Signpost", false],
    ["gravestone", "Gravestone", false], ["haystack", "Haystack", false], ["scarecrow", "Scarecrow", false], ["tent", "Tent", false], ["campfire", "Campfire", false], ["sacks", "Sacks", false],
    ["market_stall", "Market Stall", false], ["anvil", "Anvil", false], ["beehive", "Beehive", false], ["pillar_broken", "Broken Pillar", false], ["portal", "Portal (passable)", true],
  ];

  // Palette group for a tile (same names as src/shared/tile-categories.ts).
  const FLOORS = new Set(["path", "stonefloor", "woodfloor", "checkered", "brickfloor", "bridge", "stairs", "stairs_wood", "cobblestone", "flagstone", "marble", "darkwood", "parquet", "terracotta", "mosaic", "dungeonfloor", "runefloor", "sandstonefloor", "metalfloor", "crystalfloor"]);
  const NATURE = /^(tree|birch|palm|willow|bamboo|stump|log|bush|fern|reeds|vines|sunflowers|cactus|rock|ore|lava_rock|crystals|stalagmite|bones|coral|starfish|pine|snowtree|deadtree|flowerpot)/;
  function category(key) {
    const d = defs[key];
    if (!d) return "other";
    if (d.cat) return d.cat;
    if (d.wet) return "water";
    if (d.kind === "ground") return FLOORS.has(key) || d.cls === "carpet" ? "floor" : "terrain";
    if (d.kind === "joined") return key === "forest" || key === "hedge" ? "nature" : /^(table|counter)/.test(d.cls) ? "object" : "wall";
    return d.cls === "door" ? "wall" : NATURE.test(key) ? "nature" : "object";
  }
  const GLOW = /^(window|torch|lava|crystal|campfire|fireplace|candles|lamp_post|portal|runefloor|altar|tree_magic)/;
  const SHINY = /^(ice|crystal|marble|wall_ice|cavewall_ice|metalfloor|mirror)/;
  const mats = {};
  function material(key) {
    return mats[key] || (mats[key] = { water: !!(defs[key] && defs[key].wet && !defs[key].molten && !defs[key].still), shiny: SHINY.test(key) || !!(defs[key] && defs[key].shiny), glow: GLOW.test(key) || !!(defs[key] && defs[key].glow) });
  }

  // What a tile looks like standing up as a 3D prop, and which shelf it is on.
  // Only the tiles that say so have one; the Studio guesses for the rest.
  function prop(key) {
    const d = defs[key] || {};
    return { theme: d.theme || "", size: d.size || null, flat: !!d.flat, glow: !!d.glow };
  }

  // The painters, for the files that add more tiles.
  A.tileKit = {
    S, INK, N, E, SO, W, ground, scatter, rough, grain, bricks, bevel, tuft, flower, grassy, blades, pebble, earth, stones, moss, liquid,
    brickwork, planks, slabs, weave, groundTile, joined, wallEnds, wall, timber, logs, plaster, ashlar, mounted, windowOn, torchOn, flameAt, roof,
    caveRock, fence, shelfFill, furniture, object, canopy, trunk, ROUND, jitter, tree, conifer, bush, boulder, ROCK, shard, doorPaint, bed, potShape,
  };
  A.tiles = { defs, prop, EXTRA, category, material, buffer, tileCanvas, drawCell, pick, drawChest, drawSign, flameAt, shard, has: (k) => !!defs[k], isGround: (k) => !!defs[k] && defs[k].kind === "ground" };
})();
