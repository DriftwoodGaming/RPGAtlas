/* RPGAtlas — sound-core.js
   The sound toolbox: oscillators, noise, plucked strings, struck bodies, filters,
   reverb and loudness levelling. Everything here is plain arithmetic on arrays of
   samples (no Web Audio), so the same sound comes out on every machine, a sound can
   be rendered once and replayed cheaply, and tests can check it in Node.
   Load order: sound-core, sound-effects, sound-ambience, sound-instruments,
   sound-songs, sfx. GPL-3.0-or-later (see LICENSE). */
"use strict";

// A named builder, not an inline one: sfx.js hands its source to a background worker.
function buildSoundCore() {
  const SR = 44100, TAU = Math.PI * 2;
  const mtof = (midi) => 440 * Math.pow(2, (midi - 69) / 12);
  const dB = (d) => Math.pow(10, d / 20);
  const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);

  function rng(seed) {
    let s = seed >>> 0;
    return function () {
      s = (s + 0x6D2B79F5) >>> 0;
      let t = s;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // ---------- filters ----------
  // State-variable filter; `f` is a number or a function of time in seconds. The
  // cutoff is refreshed every 32 samples, which is inaudible and keeps sweeps cheap.
  function filter(buf, type, f, q) {
    const k = 1 / (q || 0.707), n = buf.length, moving = typeof f === "function";
    let ic1 = 0, ic2 = 0, g = 0, a1 = 0, a2 = 0, a3 = 0;
    const tune = (hz) => {
      g = Math.tan(Math.PI * clamp(hz, 10, SR * 0.45) / SR);
      a1 = 1 / (1 + g * (g + k)); a2 = g * a1; a3 = g * a2;
    };
    tune(moving ? f(0) : f);
    for (let i = 0; i < n; i++) {
      if (moving && (i & 31) === 0) tune(f(i / SR));
      const x = buf[i], v3 = x - ic2, v1 = a1 * ic1 + a2 * v3, v2 = ic2 + a2 * ic1 + a3 * v3;
      ic1 = 2 * v1 - ic1; ic2 = 2 * v2 - ic2;
      buf[i] = type === "lp" ? v2 : type === "bp" ? v1 * k : x - k * v1 - v2;
    }
    return buf;
  }

  /** Pink-ish noise: softer on the ear than white, closer to air, water and dust. */
  function noiseBuf(n, rand, pink) {
    const out = new Float32Array(n);
    if (!pink) { for (let i = 0; i < n; i++) out[i] = rand() * 2 - 1; return out; }
    let b0 = 0, b1 = 0, b2 = 0;
    for (let i = 0; i < n; i++) {
      const w = rand() * 2 - 1;
      b0 = 0.99765 * b0 + w * 0.0990460;
      b1 = 0.96300 * b1 + w * 0.2965164;
      b2 = 0.57000 * b2 + w * 1.0526913;
      out[i] = (b0 + b1 + b2 + w * 0.1848) * 0.25;
    }
    return out;
  }

  // Band-limited edges, so bright saw/square tones do not hiss with aliasing.
  function blep(p, dp) {
    if (p < dp) { p /= dp; return p + p - p * p - 1; }
    if (p > 1 - dp) { p = (p - 1) / dp; return p * p + p + p + 1; }
    return 0;
  }
  function shapeAt(shape, p, dp) {
    switch (shape) {
      case "saw": return 2 * p - 1 - blep(p, dp);
      case "square": return (p < 0.5 ? 1 : -1) + blep(p, dp) - blep((p + 0.5) % 1, dp);
      case "pulse": return (p < 0.25 ? 1.3 : -0.5) + blep(p, dp) - blep((p + 0.75) % 1, dp);
      case "tri": return 1 - 4 * Math.abs(p - 0.5);
      default: return Math.sin(TAU * p);
    }
  }

  /** Attack, then an exponential fall (`k` = how steep; 0 = flat), always ending at
   *  silence so nothing clicks. */
  function envelope(o, dur) {
    const a = Math.max(0.0008, o.a == null ? 0.002 : o.a);
    const k = o.k == null ? 5 : o.k;
    const rel = Math.min(dur * 0.5, o.rel == null ? Math.max(0.006, dur * 0.12) : o.rel);
    const start = dur - rel;
    return (t) => {
      let e = t < a ? t / a : k ? Math.exp(-k * (t - a) / dur) : 1;
      if (t > start) e *= Math.max(0, (dur - t) / rel);
      return e;
    };
  }

  // ---------- the stage: a stereo clip that recipes add layers to ----------
  function stage(seconds, seed) {
    const n = Math.ceil(seconds * SR);
    const l = new Float32Array(n), r = new Float32Array(n);
    const rand = rng(seed || 1);

    function put(buf, at, vol, pan) {
      const s = Math.max(0, Math.round((at || 0) * SR));
      const ang = (clamp(pan || 0, -1, 1) + 1) * Math.PI / 4;
      const gl = Math.cos(ang) * Math.SQRT2 * vol, gr = Math.sin(ang) * Math.SQRT2 * vol;
      const m = Math.min(buf.length, n - s);
      for (let i = 0; i < m; i++) { l[s + i] += buf[i] * gl; r[s + i] += buf[i] * gr; }
    }
    function post(buf, o) {
      const dur = buf.length / SR;
      const sweep = (v) => (Array.isArray(v)
        ? (t) => v[0] * Math.pow(v[1] / v[0], Math.min(1, t / (v[2] || dur))) : v);
      if (o.drive) for (let i = 0; i < buf.length; i++) buf[i] = Math.tanh(buf[i] * o.drive);
      if (o.lp) filter(buf, "lp", sweep(o.lp), o.q);
      if (o.bp) filter(buf, "bp", sweep(o.bp), o.q || 1.5);
      if (o.hp) filter(buf, "hp", sweep(o.hp), 0.707);
      return buf;
    }

    const api = {
      l, r, rand, put,

      /** A pitched tone. f → to glides over `glide` seconds (default: the whole note).
       *  vib [Hz, cents, delay], fm [ratio, index, falloff], uni [voices, cents]. */
      tone(o) {
        const dur = o.dur, m = Math.ceil(dur * SR), env = envelope(o, dur);
        const voices = o.uni ? o.uni[0] : 1, spread = o.uni ? o.uni[1] : 0;
        const ratio = o.to ? o.to / o.f : 1, glide = o.glide || dur;
        for (let v = 0; v < voices; v++) {
          const place = voices > 1 ? v / (voices - 1) * 2 - 1 : 0;
          const base = o.f * Math.pow(2, place * spread / 1200);
          const buf = new Float32Array(m);
          let p = voices > 1 ? rand() : 0, mp = 0;
          // Pitch and level move slowly, so they are worked out every 16 samples.
          for (let i = 0; i < m; i += 16) {
            const t = i / SR, stop = Math.min(m, i + 16);
            let f = base;
            if (ratio !== 1) f *= Math.pow(ratio, Math.min(1, t / glide));
            if (o.vib && t > (o.vib[2] || 0)) f *= Math.pow(2, Math.sin(TAU * o.vib[0] * t) * o.vib[1] / 1200);
            const dp = f / SR, index = o.fm ? o.fm[1] * Math.exp(-(o.fm[2] || 0) * t / dur) / TAU : 0;
            let e = env(t); const step = (env(t + 16 / SR) - e) / 16;
            for (let j = i; j < stop; j++) {
              let ph = p;
              if (o.fm) {
                mp += dp * o.fm[0]; if (mp >= 1) mp -= Math.floor(mp);
                ph += Math.sin(TAU * mp) * index;
                ph -= Math.floor(ph);
              }
              buf[j] = shapeAt(o.shape, ph, dp) * e; e += step;
              p += dp; if (p >= 1) p -= Math.floor(p);
            }
          }
          put(post(buf, o), o.at, (o.vol == null ? 1 : o.vol) / Math.sqrt(voices), (o.pan || 0) + place * (o.width == null ? 0.6 : o.width));
        }
        return api;
      },

      /** Filtered noise. `wide` uses a different noise in each ear. */
      noise(o) {
        const m = Math.ceil(o.dur * SR), env = envelope(o, o.dur), vol = o.vol == null ? 1 : o.vol;
        const make = () => {
          const buf = post(noiseBuf(m, rand, o.pink), o);
          for (let i = 0; i < m; i++) buf[i] *= env(i / SR);
          return buf;
        };
        if (o.wide) { put(make(), o.at, vol * 0.75, -0.9); put(make(), o.at, vol * 0.75, 0.9); }
        else put(make(), o.at, vol, o.pan);
        return api;
      },

      /** A struck body: parts are [ratio, level, seconds to fade by 60 dB]. */
      ring(o) {
        const vol = o.vol == null ? 1 : o.vol;
        for (const [ratio, amp, t60, pan] of o.parts) {
          const f = o.f * ratio; if (f > SR * 0.45) continue;
          const len = Math.min(n, Math.ceil(t60 * SR)), buf = new Float32Array(len);
          const w = TAU * f / SR, d = Math.pow(0.001, 1 / (t60 * SR)), c = 2 * d * Math.cos(w), d2 = d * d;
          let y1 = 0, y2 = -Math.sin(w) / d; // a damped sine that starts at zero
          for (let i = 0; i < len; i++) { const y = c * y1 - d2 * y2; y2 = y1; y1 = y; buf[i] = y; }
          put(buf, o.at, vol * amp, pan == null ? o.pan : pan);
        }
        return api;
      },

      pluck(o) {
        put(post(pluck(o.f, o.dur, rand, o), o), o.at, o.vol == null ? 1 : o.vol, o.pan);
        return api;
      },

      /** Many tiny grains: crackle, rubble, sparkle, droplets. make(rand, i) → tone or noise options. */
      grains(count, make) {
        for (let i = 0; i < count; i++) {
          const g = make(rand, i, count);
          if (g.f) api.tone(g); else api.noise(g);
        }
        return api;
      },

      /** Finish: optional room, then trim and level. */
      done(o) { return finish(l, r, o || {}); },
    };
    return api;
  }

  /** Plucked string (Karplus–Strong): a burst of noise circling a tuned delay. */
  function pluck(f, seconds, rand, o) {
    o = o || {};
    const n = Math.ceil(seconds * SR), out = new Float32Array(n);
    const bright = o.bright == null ? 0.5 : o.bright;   // 0 = felt, 1 = wire
    const period = SR / f, soft = 0.5 * (1 - bright);
    // The averaging filter delays by `soft` samples; an all-pass tunes the rest.
    const whole = Math.max(2, Math.floor(period - soft - 0.3)), frac = period - soft - whole;
    const ap = (1 - frac) / (1 + frac);
    const line = new Float32Array(whole);
    let lp = 0, mean = 0;
    const cut = 0.12 + 0.88 * (o.pick == null ? bright : o.pick);
    for (let i = 0; i < whole; i++) { lp += ((rand() * 2 - 1) - lp) * cut; line[i] = lp; mean += lp; }
    mean /= whole;
    // Plucking away from the bridge removes some harmonics; it is what makes a harp round.
    const pos = Math.max(1, Math.floor(whole * (o.at0 || 0.18)));
    const src = Float32Array.from(line, (x) => x - mean);
    let peak = 1e-6;
    for (let i = 0; i < whole; i++) { line[i] = src[i] - src[(i + whole - pos) % whole] * 0.9; peak = Math.max(peak, Math.abs(line[i])); }
    for (let i = 0; i < whole; i++) line[i] /= peak;
    const loss = Math.pow(0.001, 1 / (f * (o.t60 || seconds)));
    let idx = 0, last = 0, apx = 0, apy = 0;
    for (let i = 0; i < n; i++) {
      const x = line[idx]; out[i] = x;
      const y = ((1 - soft) * x + soft * last) * loss; last = x;
      apy = ap * (y - apy) + apx; apx = y;
      line[idx] = apy; if (++idx === whole) idx = 0;
    }
    const fade = Math.min(n, Math.floor(SR * 0.03));
    for (let i = 0; i < fade; i++) out[n - 1 - i] *= i / fade;
    return out;
  }

  /** A small stereo room (eight cross-fed delays). Adds `tail` seconds to the clip. */
  function room(l, r, o) {
    const tail = o.tail || 0.8, mix = o.mix == null ? 0.2 : o.mix, size = o.size || 1;
    const n = l.length + Math.ceil(tail * SR), pre = Math.floor((o.pre || 0.008) * SR);
    const L = new Float32Array(n), R = new Float32Array(n);
    L.set(l); R.set(r);
    const len = [1031, 1327, 1523, 1801, 2053, 2311, 2633, 2939].map((d) => Math.floor(d * size));
    const lines = len.map((d) => new Float32Array(d)), at = new Int32Array(8), low = new Float32Array(8), out = new Float32Array(8);
    const gain = len.map((d) => Math.pow(0.001, d / SR / tail)), damp = o.damp == null ? 0.35 : o.damp;
    for (let i = 0; i < n; i++) {
      const j = i - pre, inL = j >= 0 && j < l.length ? l[j] : 0, inR = j >= 0 && j < l.length ? r[j] : 0;
      let sum = 0;
      for (let k = 0; k < 8; k++) {
        low[k] += (lines[k][at[k]] - low[k]) * (1 - damp);
        out[k] = low[k] * gain[k]; sum += out[k];
      }
      sum *= 0.25;
      for (let k = 0; k < 8; k++) {
        lines[k][at[k]] = ((k & 1) ? inR : inL) + out[k] - sum;
        if (++at[k] === len[k]) at[k] = 0;
      }
      L[i] += (out[0] - out[2] + out[4] - out[6]) * mix;
      R[i] += (out[1] - out[3] + out[5] - out[7]) * mix;
    }
    return [L, R];
  }

  // ---------- loudness ----------
  // K-weighting (the broadcast loudness curve): lows count less, highs a little more.
  function kWeight(buf) {
    const n = buf.length, out = new Float32Array(n);
    let x1 = 0, x2 = 0, y1 = 0, y2 = 0, u1 = 0, u2 = 0;
    for (let i = 0; i < n; i++) {
      const x = buf[i];
      const y = 1.53084123 * x - 2.65097999 * x1 + 1.16907520 * x2 + 1.66363748 * y1 - 0.71259127 * y2;
      const z = y - 2 * y1 + y2 + 1.98916967 * u1 - 0.98919977 * u2;
      x2 = x1; x1 = x; y2 = y1; y1 = y; u2 = u1; u1 = z;
      out[i] = z;
    }
    return out;
  }
  /** Loudness of the loudest 200 ms (about how long the ear averages), in dB. */
  function loudness(l, r) {
    const a = kWeight(l), b = kWeight(r), win = Math.floor(SR * 0.2), hop = Math.floor(SR * 0.02);
    let sum = 0, best = 0;
    for (let i = 0; i < a.length + win; i++) {
      if (i < a.length) sum += a[i] * a[i] + b[i] * b[i];
      if (i >= win && i - win < a.length) sum -= a[i - win] * a[i - win] + b[i - win] * b[i - win];
      if (i % hop === 0 && sum > best) best = sum;
    }
    return -0.691 + 10 * Math.log10(best / win + 1e-12);
  }

  /** Room, rumble filter, level to `o.level` dB, round off peaks, trim the silence. */
  function finish(l, r, o) {
    if (o.room) [l, r] = room(l, r, o.room);
    filter(l, "hp", o.hp || 28, 0.707); filter(r, "hp", o.hp || 28, 0.707);
    let gain = dB((o.level == null ? -20 : o.level) - loudness(l, r));
    const knee = 0.6, top = 0.93;
    let end = 0;
    for (let i = 0; i < l.length; i++) {
      for (const c of [l, r]) {
        let x = c[i] * gain; const ax = Math.abs(x);
        if (ax > knee) x = Math.sign(x) * (knee + (top - knee) * Math.tanh((ax - knee) / (top - knee)));
        c[i] = x;
        if (ax > 0.0006) end = i;
      }
    }
    const n = Math.min(l.length, end + Math.floor(SR * 0.02)), fade = Math.min(n, Math.floor(SR * 0.012));
    l = l.slice(0, n); r = r.slice(0, n);
    for (let i = 0; i < fade; i++) { l[n - 1 - i] *= i / fade; r[n - 1 - i] *= i / fade; }
    return { l, r, rate: SR };
  }

  return { SR, TAU, mtof, dB, clamp, rng, filter, noiseBuf, stage, pluck, room, loudness, kWeight, finish };
}
const SoundCore = buildSoundCore();
if (typeof window !== "undefined") window.SoundCore = SoundCore;
