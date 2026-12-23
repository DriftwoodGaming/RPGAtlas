/* RPGAtlas — sound-ambience.js
   Built-in background sounds: weather, water, forest, night, cave, fire. Each is one
   seamless stereo loop, rendered the first time a map asks for it. In map data they are
   named "builtin:rain" and so on, beside imported "asset:audio/…" loops.
   GPL-3.0-or-later (see LICENSE). */
"use strict";

// A named builder, not an inline one: sfx.js hands its source to a background worker.
function buildSoundAmbience() {
  const { SR, TAU, rng, filter, noiseBuf, loudness, dB, mtof } = SoundCore;
  const PREFIX = "builtin:";

  // A loop is built `overlap` seconds too long; the extra tail is faded under the start.
  function loop(seconds, level, build) {
    const overlap = 1.2, n = Math.round(seconds * SR), x = Math.round(overlap * SR), total = n + x;
    const L = new Float32Array(total), R = new Float32Array(total), rand = rng(9001 + Math.round(seconds * 7));
    const BL = new Float32Array(n), BR = new Float32Array(n); // short events, already circular
    const slow = (hz, phase) => { // swells that come out whole over the loop
      const w = TAU * Math.max(1, Math.round(hz * seconds)) / seconds;
      return (t) => 0.5 + 0.5 * Math.sin(w * t + phase);
    };
    /** A bed of noise per ear: filter type/frequency/q, volume as a number or curve. */
    function bed(o) {
      for (const ch of [L, R]) {
        const b = filter(noiseBuf(total, rand, o.pink !== false), o.type || "lp", o.f, o.q);
        if (o.hp) filter(b, "hp", o.hp);
        if (typeof o.vol === "function") for (let i = 0; i < total; i++) ch[i] += b[i] * o.vol(i / SR);
        else for (let i = 0; i < total; i++) ch[i] += b[i] * o.vol;
      }
    }
    /** One short event (drop, chirp, crackle), wrapped around the loop's end. */
    function blip(at, dur, pan, fn) {
      const s = Math.floor(at * SR), m = Math.floor(dur * SR), a = (pan + 1) * Math.PI / 4, gl = Math.cos(a), gr = Math.sin(a);
      for (let i = 0; i < m; i++) {
        const v = fn(i / SR, i / m), j = (s + i) % n;
        BL[j] += v * gl; BR[j] += v * gr;
      }
    }
    build({ bed, blip, rand, slow, seconds });
    const l = new Float32Array(n), r = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const w = i < x ? i / x : 1, up = Math.sin(w * Math.PI / 2), down = Math.cos(w * Math.PI / 2);
      l[i] = BL[i] + (i < x ? L[i] * up + L[n + i] * down : L[i]);
      r[i] = BR[i] + (i < x ? R[i] * up + R[n + i] * down : R[i]);
    }
    const g = dB(level - loudness(l, r));
    for (let i = 0; i < n; i++) { l[i] = Math.tanh(l[i] * g); r[i] = Math.tanh(r[i] * g); }
    return { l, r, rate: SR };
  }

  const drop = (f, bend) => (t, u) => Math.sin(TAU * f * (1 + bend * u) * t) * Math.exp(-5 * u) * Math.min(1, u * 14);
  function drips(c, count, lo, hi, vol) {
    for (let i = 0; i < count; i++) {
      const at = (i + c.rand() * 0.8) * c.seconds / count, f = lo + c.rand() * (hi - lo), pan = c.rand() * 1.6 - 0.8, v = vol * (0.4 + c.rand() * 0.6);
      const voice = drop(f, 0.35);
      for (let e = 0; e < 4; e++) c.blip((at + e * 0.19) % c.seconds, 0.09, pan * (e % 2 ? -0.7 : 1), (t, u) => voice(t, u) * v * Math.pow(0.42, e));
    }
  }
  function rainOn(c, heavy) {
    c.bed({ type: "bp", f: 5200, q: 0.5, pink: false, vol: 0.32 * heavy });
    c.bed({ type: "lp", f: 900, vol: 0.5 * heavy });
    const count = Math.floor(c.seconds * 46);
    for (let i = 0; i < count; i++) {
      const v = 0.32 * c.rand() * c.rand();
      c.blip(c.rand() * c.seconds, 0.012 + c.rand() * 0.014, c.rand() * 2 - 1, ((voice) => (t, u) => voice(t, u) * v)(drop(1500 + c.rand() * 3800, 0.4)));
    }
  }
  function gusts(c, base, vol) {
    const a = c.slow(0.11, 0), b = c.slow(0.27, 2), d = c.slow(0.18, 4);
    const f = (t) => base * (0.7 + 0.9 * a(t) + 0.4 * b(t));
    c.bed({ type: "bp", f, q: 1.6, vol: (t) => vol * (0.35 + 0.65 * a(t) * (0.6 + 0.4 * b(t))) });
    c.bed({ type: "bp", f: (t) => f(t) * 2.7, q: 5, vol: (t) => vol * 0.5 * d(t) * a(t) });
    c.bed({ type: "lp", f: 220, vol: vol * 0.5 });
  }

  const LIST = [
    ["rain", "Rain", () => loop(8, -27, (c) => rainOn(c, 1))],
    ["storm", "Thunderstorm", () => loop(17, -20, (c) => {
      rainOn(c, 1.5); gusts(c, 420, 0.5);
      for (const [at, v] of [[4.2, 1], [11.5, 0.65]]) {
        let lp = 0, lp2 = 0; const roll = c.slow(1.3, at);
        c.blip(at, 4.6, at > 8 ? 0.4 : -0.3, (t, u) => {
          const cut = 0.012 + 0.09 * Math.exp(-t * 2.4);
          lp += ((c.rand() * 2 - 1) - lp) * cut; lp2 += (lp - lp2) * cut;
          return lp2 * 26 * v * Math.min(1, t * 9) * Math.exp(-3 * u) * (0.55 + 0.45 * roll(t * 2)) * (1 - u);
        });
      }
    })],
    ["wind", "Wind", () => loop(12, -28, (c) => gusts(c, 430, 1))],
    ["blizzard", "Blizzard", () => loop(12, -25, (c) => { gusts(c, 760, 1.2); c.bed({ type: "hp", f: 4200, pink: false, vol: ((s) => (t) => 0.03 + 0.05 * s(t))(c.slow(0.21, 1)) }); })],
    ["river", "River", () => loop(9, -28, (c) => {
      c.bed({ type: "bp", f: 700, q: 0.6, vol: 0.8 }); c.bed({ type: "bp", f: 2400, q: 0.7, vol: ((s) => (t) => 0.2 + 0.12 * s(t))(c.slow(0.4, 0)) });
      for (let i = 0; i < c.seconds * 30; i++) { const v = 0.24 * c.rand(); c.blip(c.rand() * c.seconds, 0.03 + c.rand() * 0.06, c.rand() * 1.8 - 0.9, ((voice) => (t, u) => voice(t, u) * v)(drop(340 + c.rand() * 900, 0.7))); }
    })],
    ["ocean", "Ocean waves", () => loop(18, -24, (c) => {
      const wave = (phase) => (t) => { const u = (t / 9 + phase) % 1; return u < 0.38 ? Math.pow(u / 0.38, 2.2) : Math.exp(-(u - 0.38) * 5); };
      const a = wave(0), b = wave(0.45);
      c.bed({ type: "lp", f: (t) => 350 + 1500 * a(t), vol: (t) => 0.2 + 1.1 * a(t) });
      c.bed({ type: "bp", f: 3800, q: 0.5, pink: false, vol: (t) => 0.015 + 0.2 * a(t) * a(t) });
      c.bed({ type: "lp", f: (t) => 300 + 900 * b(t), vol: (t) => 0.5 * b(t) });
    })],
    ["forest", "Forest birds", () => loop(16, -27, (c) => {
      c.bed({ type: "bp", f: 1500, q: 0.4, vol: ((s) => (t) => 0.12 + 0.12 * s(t))(c.slow(0.13, 0)) });
      for (let k = 0; k < 11; k++) {
        const at = c.rand() * c.seconds, pan = c.rand() * 1.8 - 0.9, base = 2100 + c.rand() * 2300, kind = k % 3, count = kind === 1 ? 7 : 3 + Math.floor(c.rand() * 3), v = 0.16 + c.rand() * 0.24;
        for (let i = 0; i < count; i++) {
          const f = base * (kind === 0 ? 1 + 0.12 * Math.sin(i * 2.1) : kind === 1 ? 1 : 1.2 - i * 0.08), bend = kind === 2 ? -0.22 : 0.16;
          c.blip((at + i * (kind === 1 ? 0.075 : 0.19)) % c.seconds, kind === 1 ? 0.05 : 0.12, pan, (t, u) => Math.sin(TAU * f * (t + bend * t * u / 2)) * Math.sin(Math.PI * u) * v);
        }
      }
    })],
    ["night", "Night crickets", () => loop(12, -29, (c) => {
      c.bed({ type: "lp", f: 420, vol: 0.35 });
      for (const [f, rate, pan, v] of [[4150, 1.5, -0.7, 0.2], [4620, 1.25, 0.6, 0.16], [3800, 0.75, 0.1, 0.1]]) {
        const count = Math.round(c.seconds * rate);
        for (let i = 0; i < count; i++) for (let p = 0; p < 3; p++) c.blip((i / count * c.seconds + p * 0.052) % c.seconds, 0.036, pan, (t, u) => Math.sin(TAU * f * t) * Math.sin(Math.PI * u) * v);
      }
      for (let i = 0; i < 2; i++) for (const d of [0, 0.42]) c.blip((2.6 + i * 6.1 + d) % c.seconds, 0.3, -0.35, (t, u) => Math.sin(TAU * (d ? 372 : 430) * t) * Math.sin(Math.PI * u) * 0.22);
    })],
    ["cave", "Cave drips", () => loop(14, -31, (c) => {
      c.bed({ type: "lp", f: 170, vol: 1.1 }); c.bed({ type: "bp", f: ((s) => (t) => 260 + 120 * s(t))(c.slow(0.14, 0)), q: 4, vol: 0.35 });
      drips(c, 9, 900, 2100, 0.8);
    })],
    ["fire", "Campfire", () => loop(9, -29, (c) => {
      c.bed({ type: "lp", f: 260, vol: ((a, b) => (t) => 0.7 + 0.4 * a(t) + 0.3 * b(t))(c.slow(0.8, 0), c.slow(2.1, 1)) }); c.bed({ type: "bp", f: 900, q: 0.5, vol: 0.16 });
      for (let i = 0; i < c.seconds * 17; i++) { const v = 1.3 * Math.pow(c.rand(), 4) + 0.05; c.blip(c.rand() * c.seconds, 0.003 + c.rand() * 0.012, c.rand() * 1.2 - 0.6, (t, u) => (c.rand() * 2 - 1) * v * Math.exp(-6 * u)); }
    })],
    ["swamp", "Swamp", () => loop(13, -30, (c) => {
      c.bed({ type: "lp", f: 380, vol: 0.4 });
      for (let i = 0; i < 9; i++) { const at = c.rand() * c.seconds, f = 135 + c.rand() * 70, pan = c.rand() * 1.8 - 0.9; for (let p = 0; p < 2; p++) c.blip((at + p * 0.26) % c.seconds, 0.17, pan, (t, u) => Math.sin(TAU * f * t + 3 * Math.sin(TAU * 31 * t)) * Math.sin(Math.PI * u) * 0.4); }
      drips(c, 6, 500, 1100, 0.3);
      const count = Math.round(c.seconds * 2); for (let i = 0; i < count; i++) c.blip(i / count * c.seconds, 0.2, 0.7, (t, u) => Math.sin(TAU * 3300 * t) * (0.5 + 0.5 * Math.sin(TAU * 38 * t)) * Math.sin(Math.PI * u) * 0.05);
    })],
    ["machine", "Old machinery", () => loop(8, -30, (c) => {
      for (const [m, v] of [[31, 0.5], [38, 0.3], [43, 0.18]]) { const f = Math.round(mtof(m) * c.seconds) / c.seconds; c.blip(0, c.seconds, 0, (t) => (Math.sin(TAU * f * t) + 0.4 * Math.sin(TAU * 2 * f * t)) * v); }
      for (let i = 0; i < 8; i++) c.blip(i, 0.22, i % 2 ? 0.4 : -0.4, (t, u) => (c.rand() * 2 - 1) * 0.35 * Math.sin(Math.PI * Math.min(1, u * 2)) * (1 - u));
      for (let i = 0; i < 8; i++) c.blip(i + 0.5, 0.09, 0, (t, u) => (Math.sin(TAU * 610 * t) + 0.6 * Math.sin(TAU * 1490 * t)) * Math.exp(-7 * u) * 0.22);
    })],
  ];

  const byKey = new Map(LIST.map((row) => [PREFIX + row[0], row]));
  return {
    PREFIX,
    CATALOG: LIST.map(([key, label]) => ({ key: PREFIX + key, label })),
    has: (key) => byKey.has(key),
    render: (key) => byKey.get(key)[2](),
  };
}
const SoundAmbience = buildSoundAmbience();
if (typeof window !== "undefined") window.SoundAmbience = SoundAmbience;
