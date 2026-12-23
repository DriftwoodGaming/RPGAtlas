/* RPGAtlas — js/art-core.js
   The pixel painter behind all built-in art. Shapes are described as signed
   distance fields, lit from the top-left as if they had volume, and quantised
   onto short hue-shifted colour ramps (shadows drift to blue-violet, highlights
   to warm yellow), so everything the engine ships shares one light and one
   palette logic. Works on plain byte buffers — a canvas is only touched when the
   finished picture is blitted. The painters themselves live in art-tiles.js,
   art-people.js and art-battlers.js. GPL-3.0-or-later (see LICENSE). */
"use strict";

const AtlasArt = (() => {
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const lerp = (a, b, t) => a + (b - a) * t;
  const TAU = Math.PI * 2;

  // ---------- colour ----------
  function rgbOf(c) {
    if (Array.isArray(c)) return c;
    const n = parseInt(String(c).slice(1), 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  function mix(a, b, t) {
    a = rgbOf(a); b = rgbOf(b);
    return [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
  }
  function toHsl(c) {
    const [r, g, b] = rgbOf(c).map((v) => v / 255);
    const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, d = mx - mn;
    if (!d) return [0, 0, l];
    const s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn);
    const h = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
    return [h * 60, s, l];
  }
  function fromHsl(h, s, l) {
    h = ((h % 360) + 360) % 360;
    const c = (1 - Math.abs(2 * l - 1)) * s, x = c * (1 - Math.abs(((h / 60) % 2) - 1)), m = l - c / 2;
    const t = h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x] : h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x];
    return [(t[0] + m) * 255, (t[1] + m) * 255, (t[2] + m) * 255];
  }
  function hueToward(h, target, amount) {
    const d = ((target - h + 540) % 360) - 180;
    return h + clamp(d, -amount, amount);
  }
  // Eight tones, dark to light; the given colour sits at tone 0.6.
  const TONES = 8;
  const rampCache = new Map();
  function ramp(base) {
    if (Array.isArray(base) && Array.isArray(base[0])) return base;
    const id = String(base);
    let out = rampCache.get(id);
    if (out) return out;
    const [h, s, l] = toHsl(base);
    const grey = s < 0.1;
    const floor = 0.27 + 0.3 * clamp((l - 0.6) / 0.4, 0, 1);
    out = [];
    for (let i = 0; i < TONES; i++) {
      const t = i / (TONES - 1);
      if (t < 0.6) {
        const k = 1 - t / 0.6;
        const deep = fromHsl(grey ? 245 : hueToward(h, 255, 24 * k), grey ? s + 0.12 * k : Math.min(1, s * (1 + 0.1 * k)),
          lerp(l, l * floor, Math.pow(k, 1.05)));
        // Pale colours (skin, petals, sand) would turn neon if only their
        // lightness dropped, so they are shaded the way a shadow tints them.
        const c = rgbOf(base), soft = [c[0] * lerp(1, 0.44, k), c[1] * lerp(1, 0.27, k), c[2] * lerp(1, 0.36, k)];
        out.push(grey ? deep : mix(deep, soft, clamp((l - 0.5) / 0.16, 0, 1)));
      } else {
        const k = (t - 0.6) / 0.4;
        out.push(fromHsl(grey ? 50 : hueToward(h, 55, 15 * k), grey ? s : s * (1 - 0.12 * k),
          Math.min(0.98, l + (1 - l) * 0.5 * k)));
      }
    }
    if (rampCache.size > 600) rampCache.clear();
    rampCache.set(id, out);
    return out;
  }
  const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
  function tone(rmp, t, x, y, dith) {
    const j = dith ? ((BAYER[((y & 3) << 2) | (x & 3)] + 0.5) / 16 - 0.5) * dith : 0;
    return rmp[clamp(Math.floor(t * TONES + j), 0, TONES - 1)];
  }

  // ---------- noise (optionally periodic, for seamless ground) ----------
  function hash(x, y, seed) {
    let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul((seed | 0) + 1013, 1274126177);
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    h = Math.imul(h ^ (h >>> 16), 2246822519);
    return ((h ^ (h >>> 15)) >>> 0) / 4294967296;
  }
  const PERIOD = 192; // four tiles: ground patterns repeat only every 4 x 4 cells
  const wrap = (v, n) => ((v % n) + n) % n;
  // Value noise; `cw`/`ch` = lattice cell size in px, both dividing PERIOD.
  function noise(x, y, cw, seed, ch) {
    ch = ch || cw;
    const nx = PERIOD / cw, ny = PERIOD / ch;
    const fx = x / cw, fy = y / ch, ix = Math.floor(fx), iy = Math.floor(fy);
    let u = fx - ix, v = fy - iy;
    u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v);
    const x0 = wrap(ix, nx), x1 = wrap(ix + 1, nx), y0 = wrap(iy, ny), y1 = wrap(iy + 1, ny);
    return lerp(lerp(hash(x0, y0, seed), hash(x1, y0, seed), u), lerp(hash(x0, y1, seed), hash(x1, y1, seed), u), v);
  }
  // Worley cells: nearest/second distance, cell id and offset from its centre.
  // Feature points are tabled per pattern, since every ground pixel asks for nine.
  const pointTables = new Map();
  function points(size, seed, j) {
    const id = size + "|" + seed + "|" + j;
    let t = pointTables.get(id);
    if (!t) {
      const n = PERIOD / size;
      t = { n, px: new Float32Array(n * n), py: new Float32Array(n * n), id: new Float32Array(n * n) };
      for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
        const i = y * n + x;
        t.px[i] = 0.5 + (hash(x, y, seed) - 0.5) * j; t.py[i] = 0.5 + (hash(x, y, seed + 7) - 0.5) * j; t.id[i] = hash(x, y, seed + 13);
      }
      pointTables.set(id, t);
    }
    return t;
  }
  let lastTable = null, lastSize = 0, lastSeed = 0, lastJitter = 0;
  function cells(x, y, size, seed, jitter) {
    const j = jitter == null ? 0.8 : jitter;
    if (size !== lastSize || seed !== lastSeed || j !== lastJitter) { lastTable = points(size, seed, j); lastSize = size; lastSeed = seed; lastJitter = j; }
    const T = lastTable, n = T.n, cx = Math.floor(x / size), cy = Math.floor(y / size);
    let f1 = 1e9, f2 = 1e9, k = 0, dx = 0, dy = 0;
    for (let oy = -1; oy <= 1; oy++) for (let ox = -1; ox <= 1; ox++) {
      const i = wrap(cy + oy, n) * n + wrap(cx + ox, n), qx = x - (cx + ox + T.px[i]) * size, qy = y - (cy + oy + T.py[i]) * size;
      const d = qx * qx + qy * qy;
      if (d < f1) { f2 = f1; f1 = d; k = i; dx = qx; dy = qy; } else if (d < f2) f2 = d;
    }
    return { f1: Math.sqrt(f1), f2: Math.sqrt(f2), id: T.id[k], dx, dy };
  }
  function rng(seed) {
    let s = (seed >>> 0) || 1;
    return () => {
      s = (s + 0x6d2b79f5) >>> 0;
      let t = Math.imul(s ^ (s >>> 15), 1 | s);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // ---------- shapes: { f(x, y) -> signed distance, bb: [x0, y0, x1, y1] } ----------
  function ell(cx, cy, rx, ry, ang) {
    const c = Math.cos(ang || 0), s = Math.sin(ang || 0), m = Math.max(rx, ry);
    ry = ry == null ? rx : ry;
    return {
      f(x, y) {
        const dx = x - cx, dy = y - cy, u = dx * c + dy * s, v = dy * c - dx * s;
        const a = Math.hypot(u / rx, v / ry), b = Math.hypot(u / (rx * rx), v / (ry * ry));
        return b < 1e-6 ? -Math.min(rx, ry) : (a * (a - 1)) / b;
      },
      bb: ang ? [cx - m, cy - m, cx + m, cy + m] : [cx - rx, cy - ry, cx + rx, cy + ry],
    };
  }
  const circ = (cx, cy, r) => ell(cx, cy, r, r);
  function box(cx, cy, hw, hh, rad, ang) {
    const r = rad || 0, c = Math.cos(ang || 0), s = Math.sin(ang || 0), m = Math.hypot(hw, hh);
    return {
      f(x, y) {
        const dx = x - cx, dy = y - cy;
        const qx = Math.abs(dx * c + dy * s) - hw + r, qy = Math.abs(dy * c - dx * s) - hh + r;
        return Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - r;
      },
      bb: ang ? [cx - m, cy - m, cx + m, cy + m] : [cx - hw, cy - hh, cx + hw, cy + hh],
    };
  }
  // Box from corner + size, the way pixel art is usually thought about.
  const rect = (x, y, w, h, rad) => box(x + w / 2, y + h / 2, w / 2, h / 2, rad);
  function cap(x1, y1, x2, y2, r1, r2) {
    const r = r2 == null ? r1 : r2, bx = x2 - x1, by = y2 - y1, l2 = bx * bx + by * by || 1e-6, m = Math.max(r1, r);
    return {
      f(x, y) {
        const t = clamp(((x - x1) * bx + (y - y1) * by) / l2, 0, 1);
        return Math.hypot(x - x1 - bx * t, y - y1 - by * t) - lerp(r1, r, t);
      },
      bb: [Math.min(x1, x2) - m, Math.min(y1, y2) - m, Math.max(x1, x2) + m, Math.max(y1, y2) + m],
    };
  }
  function poly(pts, rad) {
    const r = rad || 0, xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
    return {
      f(x, y) {
        let d = 1e9, inside = false;
        for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
          const ax = pts[i][0], ay = pts[i][1], ex = pts[j][0] - ax, ey = pts[j][1] - ay, wx = x - ax, wy = y - ay;
          const t = clamp((wx * ex + wy * ey) / (ex * ex + ey * ey || 1e-6), 0, 1);
          d = Math.min(d, Math.hypot(wx - ex * t, wy - ey * t));
          if ((ay > y) !== (pts[j][1] > y) && x < (ex * (y - ay)) / ey + ax) inside = !inside;
        }
        return (inside ? -d : d) - r;
      },
      bb: [Math.min(...xs) - r, Math.min(...ys) - r, Math.max(...xs) + r, Math.max(...ys) + r],
    };
  }
  const joinBox = (s) => [Math.min(...s.map((q) => q.bb[0])), Math.min(...s.map((q) => q.bb[1])),
    Math.max(...s.map((q) => q.bb[2])), Math.max(...s.map((q) => q.bb[3]))];
  function uni(...s) {
    return { f(x, y) { let d = 1e9; for (const q of s) d = Math.min(d, q.f(x, y)); return d; }, bb: joinBox(s) };
  }
  // Smooth union: shapes melt together over `k` pixels.
  function melt(k, ...s) {
    return {
      f(x, y) {
        let d = s[0].f(x, y);
        for (let i = 1; i < s.length; i++) {
          const e = s[i].f(x, y), h = clamp(0.5 + (0.5 * (e - d)) / k, 0, 1);
          d = lerp(e, d, h) - k * h * (1 - h);
        }
        return d;
      },
      bb: joinBox(s),
    };
  }
  const cut = (a, b) => ({ f: (x, y) => Math.max(a.f(x, y), -b.f(x, y)), bb: a.bb });
  const both = (a, b) => ({
    f: (x, y) => Math.max(a.f(x, y), b.f(x, y)),
    bb: [Math.max(a.bb[0], b.bb[0]), Math.max(a.bb[1], b.bb[1]), Math.min(a.bb[2], b.bb[2]), Math.min(a.bb[3], b.bb[3])],
  });
  // A tapering curve through a quadratic bezier.
  function curve(x0, y0, x1, y1, x2, y2, r0, r1, steps) {
    const n = steps || 8, s = [];
    let px = x0, py = y0;
    for (let i = 1; i <= n; i++) {
      const t = i / n, u = 1 - t, qx = u * u * x0 + 2 * u * t * x1 + t * t * x2, qy = u * u * y0 + 2 * u * t * y1 + t * t * y2;
      s.push(cap(px, py, qx, qy, lerp(r0, r1, (i - 1) / n), lerp(r0, r1, t)));
      px = qx; py = qy;
    }
    return uni(...s);
  }

  // ---------- the pen ----------
  const LX = -0.45, LY = -0.65, LZ = 0.612;
  function pen(w, h) {
    const d = new Uint8ClampedArray(w * h * 4);
    const P = {
      w, h, d,
      put(x, y, c, a) {
        x |= 0; y |= 0;
        if (x < 0 || y < 0 || x >= w || y >= h) return;
        const i = (y * w + x) * 4;
        d[i] = c[0]; d[i + 1] = c[1]; d[i + 2] = c[2]; d[i + 3] = a == null ? 255 : a;
      },
      // Paint over what is there with an opacity (keeps the alpha underneath).
      tint(x, y, c, a) {
        x |= 0; y |= 0;
        if (x < 0 || y < 0 || x >= w || y >= h) return;
        const i = (y * w + x) * 4;
        if (!d[i + 3]) return;
        d[i] = lerp(d[i], c[0], a); d[i + 1] = lerp(d[i + 1], c[1], a); d[i + 2] = lerp(d[i + 2], c[2], a);
      },
      alpha(x, y) { return x < 0 || y < 0 || x >= w || y >= h ? 0 : d[((y | 0) * w + (x | 0)) * 4 + 3]; },
      /* Fill a shape. Options: r  how far in from the edge the surface curves (px)
         t  tone offset · k  curvature strength · flat  no lighting at all
         tex(x, y)  tone offset per pixel · ao  darken toward the bottom
         e  contact line drawn on whatever is behind (0 = none) · dith  dither
         clip(x, y)  keep only these pixels · a  opacity */
      fill(sdf, color, o) {
        o = o || {};
        const rmp = ramp(color), r = o.r || 6, k = o.k == null ? 1 : o.k, e = o.e == null ? 0.5 : o.e;
        const bb = sdf.bb, x0 = clamp(Math.floor(bb[0]) - 2, 0, w), x1 = clamp(Math.ceil(bb[2]) + 2, 0, w);
        const y0 = clamp(Math.floor(bb[1]) - 2, 0, h), y1 = clamp(Math.ceil(bb[3]) + 2, 0, h), tall = Math.max(1, bb[3] - bb[1]);
        for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
          const sx = x + 0.5, sy = y + 0.5, dist = sdf.f(sx, sy);
          if (dist >= 0) {
            if (e && dist < 1 && (!o.clip || o.clip(x, y))) P.tint(x, y, [22, 14, 40], e);
            continue;
          }
          if (o.clip && !o.clip(x, y)) continue;
          let t = 0.6;
          if (!o.flat) {
            const q = clamp(1 + dist / r, 0, 1) * k;
            let light = LZ;
            if (q > 0.01) {
              const gx = sdf.f(sx + 0.5, sy) - sdf.f(sx - 0.5, sy), gy = sdf.f(sx, sy + 0.5) - sdf.f(sx, sy - 0.5), m = Math.hypot(gx, gy) || 1;
              const n = Math.min(q, 0.98);
              light = (gx / m) * n * LX + (gy / m) * n * LY + Math.sqrt(1 - n * n) * LZ;
            }
            t = 0.2 + 0.65 * Math.max(0, light);
          }
          if (o.t) t += o.t;
          if (o.tex) t += o.tex(x, y);
          if (o.ao) t -= o.ao * Math.pow(clamp((sy - bb[1]) / tall, 0, 1), 1.5);
          const c = tone(rmp, t, x, y, o.dith || 0);
          if (o.a != null && o.a < 1) {
            if (P.alpha(x, y)) P.tint(x, y, c, o.a); else P.put(x, y, c, o.a * 255);
          } else P.put(x, y, c);
        }
        return P;
      },
      line(x0, y0, x1, y1, c, a) {
        const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1);
        for (let i = 0; i <= n; i++) {
          const x = Math.round(lerp(x0, x1, i / n)), y = Math.round(lerp(y0, y1, i / n));
          if (a == null) P.put(x, y, rgbOf(c)); else P.tint(x, y, rgbOf(c), a);
        }
      },
      bar(x, y, bw, bh, c, a) {
        c = rgbOf(c);
        for (let j = 0; j < bh; j++) for (let i = 0; i < bw; i++) { if (a == null) P.put(x + i, y + j, c); else P.tint(x + i, y + j, c, a); }
      },
      // One dark, slightly tinted pixel all round the silhouette.
      outline(strength) {
        const s = strength == null ? 0.72 : strength, src = d.slice();
        for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
          const i = (y * w + x) * 4;
          if (src[i + 3] > 127) continue;
          let r = 0, g = 0, b = 0, n = 0;
          for (const [ox, oy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
            const qx = x + ox, qy = y + oy;
            if (qx < 0 || qy < 0 || qx >= w || qy >= h) continue;
            const j = (qy * w + qx) * 4;
            if (src[j + 3] < 128) continue;
            r += src[j]; g += src[j + 1]; b += src[j + 2]; n++;
          }
          if (n) P.put(x, y, mix([r / n, g / n, b / n], [22, 14, 38], s));
        }
        return P;
      },
      // Soft contact shadow, painted only where nothing has been drawn.
      shadow(cx, cy, rx, ry, a) {
        for (let y = Math.max(0, Math.floor(cy - ry)); y < Math.min(h, cy + ry); y++) for (let x = Math.max(0, Math.floor(cx - rx)); x < Math.min(w, cx + rx); x++) {
          const q = Math.hypot((x + 0.5 - cx) / rx, (y + 0.5 - cy) / ry), i = (y * w + x) * 4;
          if (q >= 1 || d[i + 3]) continue;
          P.put(x, y, [16, 12, 36], (a || 0.38) * 255 * (q < 0.72 ? 1 : 0.55));
        }
        return P;
      },
      glow(cx, cy, r, c, a) {
        c = rgbOf(c);
        for (let y = Math.max(0, Math.floor(cy - r)); y < Math.min(h, cy + r); y++) for (let x = Math.max(0, Math.floor(cx - r)); x < Math.min(w, cx + r); x++) {
          const q = 1 - Math.hypot(x + 0.5 - cx, y + 0.5 - cy) / r;
          if (q <= 0) continue;
          const s = Math.ceil(q * 4) / 4 * a;
          if (P.alpha(x, y) > 200) P.tint(x, y, c, s); else if (P.alpha(x, y) < s * 255) P.put(x, y, c, s * 255);
        }
        return P;
      },
      // Copy another pen on top, optionally mirrored / shifted / faded.
      stamp(src, ox, oy, o) {
        o = o || {};
        for (let y = 0; y < src.h; y++) for (let x = 0; x < src.w; x++) {
          const i = (y * src.w + (o.flip ? src.w - 1 - x : x)) * 4, sa = src.d[i + 3];
          if (!sa) continue;
          const tx = x + (ox || 0), ty = y + (oy || 0);
          if (sa >= 250 || !P.alpha(tx, ty)) P.put(tx, ty, [src.d[i], src.d[i + 1], src.d[i + 2]], sa);
          else P.tint(tx, ty, [src.d[i], src.d[i + 1], src.d[i + 2]], sa / 255);
        }
        return P;
      },
    };
    return P;
  }

  // ---------- to the canvas ----------
  // putImageData ignores transforms, so callers always blit onto a fresh canvas.
  function blit(P, g, dx, dy) {
    dx = dx || 0; dy = dy || 0;
    if (g.createImageData && g.putImageData) {
      const img = g.createImageData(P.w, P.h);
      img.data.set(P.d);
      g.putImageData(img, dx, dy);
      return;
    }
    // Minimal contexts (headless tests): the same picture as runs of rectangles.
    for (let y = 0; y < P.h; y++) for (let x = 0; x < P.w;) {
      const i = (y * P.w + x) * 4;
      let n = 1;
      while (x + n < P.w && [0, 1, 2, 3].every((q) => P.d[i + q] === P.d[i + n * 4 + q])) n++;
      if (P.d[i + 3]) {
        g.fillStyle = "rgba(" + P.d[i] + "," + P.d[i + 1] + "," + P.d[i + 2] + "," + (P.d[i + 3] / 255).toFixed(2) + ")";
        g.fillRect(dx + x, dy + y, n, 1);
      }
      x += n;
    }
  }
  function canvasOf(P) {
    const c = document.createElement("canvas");
    c.width = P.w; c.height = P.h;
    blit(P, c.getContext("2d"));
    return c;
  }

  return {
    clamp, lerp, TAU, PERIOD, TONES, rgbOf, mix, toHsl, fromHsl, ramp, tone, hash, noise, cells, rng, wrap,
    ell, circ, box, rect, cap, poly, uni, melt, cut, both, curve, pen, blit, canvasOf,
  };
})();

if (typeof window !== "undefined") window.AtlasArt = AtlasArt;
