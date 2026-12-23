/* RPGAtlas — sound-instruments.js
   The band. Each instrument renders one note at a time into a short sample; the
   sequencer in sfx.js pitches that sample across a few neighbouring notes, so a whole
   song needs only a handful of samples per instrument. Held instruments (strings,
   flute, horn, choir) loop perfectly because every wave in them fits the loop a whole
   number of times. GPL-3.0-or-later (see LICENSE). */
"use strict";

// A named builder, not an inline one: sfx.js hands its source to a background worker.
function buildSoundInstruments() {
  const { SR, TAU, mtof, rng, filter, noiseBuf, pluck, stage, loudness, dB } = SoundCore;

  // ---------- held notes ----------
  /** One cycle of a wave built from harmonic levels. */
  function table(f, level, rand) {
    const N = 2048, out = new Float32Array(N + 1), top = Math.min(70, Math.floor(15000 / f));
    let power = 0;
    for (let h = 1; h <= top; h++) {
      const a = level(h, h * f); if (a < 0.0004) continue;
      power += a * a;
      const w = TAU * h / N, c = Math.cos(w), s = Math.sin(w), ph = rand() * TAU;
      let x = a * Math.cos(ph), y = a * Math.sin(ph);
      for (let i = 0; i < N; i++) { out[i] += y; const nx = x * c - y * s; y = x * s + y * c; x = nx; }
    }
    const g = 1 / Math.sqrt(power / 2 + 1e-9);
    for (let i = 0; i < N; i++) out[i] *= g;
    out[N] = out[0];
    return out;
  }
  const bump = (f, at, width) => Math.exp(-Math.pow(Math.log2(f / at) / width, 2)); // a resonance

  /** o: level(h, hz), dark(h, hz)?, bloom s, voices, cents, width, vib [Hz, cents, delay, rise], air [level, hz ratio, q], sway */
  function held(midi, o) {
    const f = mtof(midi), rand = rng(midi * 131 + 7), voices = o.voices || 1;
    const loopSec = Math.round((voices > 1 ? Math.max(2, 220 / f) : 1.6) * SR) / SR;
    const intro = o.vib ? (o.vib[2] || 0) + (o.vib[3] || 0.35) : 0.35;
    const lead = Math.max(intro, o.bloom || 0) + 0.05;
    const start = Math.round(lead * SR), len = Math.round(loopSec * SR), n = start + len + 4;
    const bright = table(f, o.level, rand), dark = o.dark ? table(f, o.dark, rand) : null;
    const l = new Float32Array(n), r = voices > 1 ? new Float32Array(n) : null;
    const whole = (hz) => Math.max(1, Math.round(hz * loopSec)) / loopSec;
    const exact = whole(f);
    for (let v = 0; v < voices; v++) {
      const place = voices > 1 ? v / (voices - 1) * 2 - 1 : 0;
      const fv = whole(f * Math.pow(2, place * (o.cents || 0) / 1200)), dp = fv / SR * 2048;
      const vr = o.vib ? whole(o.vib[0] * (1 + 0.07 * place)) : 0, vd = o.vib ? Math.pow(2, o.vib[1] / 1200) - 1 : 0, vph = rand() * TAU;
      const sr = whole(o.swayRate || 1.1 + v * 0.4), sph = rand() * TAU, sway = o.sway || 0;
      const ang = (place * (o.width == null ? 0.8 : o.width) + 1) * Math.PI / 4, gl = r ? Math.cos(ang) : 1, gr = Math.sin(ang), g = 1 / Math.sqrt(voices);
      let p = rand() * 2048, wob = 1, amp = g;
      for (let i = 0; i < n; i++) {
        const t = i / SR;
        if ((i & 15) === 0) {
          if (vr) wob = 1 + vd * Math.sin(TAU * vr * t + vph) * Math.min(1, Math.max(0, (t - (o.vib[2] || 0)) / (o.vib[3] || 0.35)));
          amp = g * (1 + sway * Math.sin(TAU * sr * t + sph));
        }
        const k = p | 0, q = p - k;
        let x = bright[k] + (bright[k + 1] - bright[k]) * q;
        if (dark && t < o.bloom) { const b = t / o.bloom, d = dark[k] + (dark[k + 1] - dark[k]) * q; x = d + (x - d) * b * b * (3 - 2 * b); }
        x *= amp; l[i] += x * gl; if (r) r[i] += x * gr;
        p += dp * wob; if (p >= 2048) p -= 2048;
      }
    }
    if (o.air) {
      const x = Math.floor(SR * 0.1), nz = filter(noiseBuf(len + x, rand, true), "bp", Math.min(9000, f * o.air[1]), o.air[2] || 1.2), ring = new Float32Array(len);
      for (let i = 0; i < len; i++) ring[i] = i < x ? nz[i] * Math.sqrt(i / x) + nz[len + i] * Math.sqrt(1 - i / x) : nz[i];
      for (let i = 0; i < n; i++) {
        const j = ((i - start) % len + len) % len, chiff = 1 + (o.chiff || 0) * Math.exp(-i / SR * 28), a = ring[j] * o.air[0] * chiff;
        l[i] += a; if (r) r[i] += a;
      }
    }
    // Samples are played back at the note asked for, so pass on the exact pitch rendered.
    return { l, r, start: start / SR, end: (start + len) / SR, midi: voices > 1 ? midi : 69 + 12 * Math.log2(exact / 440) };
  }

  // ---------- struck and plucked notes ----------
  const once = (midi, l, r) => ({ l, r: r || null, start: 0, end: 0, midi });
  function tidy(buf, peak) {
    let m = 1e-6; for (let i = 0; i < buf.length; i++) m = Math.max(m, Math.abs(buf[i]));
    for (let i = 0; i < buf.length; i++) buf[i] *= peak / m;
    return buf;
  }
  function string(midi, sec, o) {
    const f = mtof(midi), rand = rng(midi * 17 + 3);
    const buf = pluck(f, sec, rand, { bright: o.bright, pick: o.pick, at0: o.at0, t60: o.t60 });
    if (o.course) { const b = pluck(f * (o.course === 2 ? 2 : 1.0025), sec, rand, o); for (let i = 0; i < buf.length; i++) buf[i] = buf[i] * 0.75 + b[i] * (o.course === 2 ? 0.35 : 0.6); }
    if (o.body) { // the wooden box behind the strings
      const wet = Float32Array.from(buf); filter(wet, "bp", o.body, 1.2);
      for (let i = 0; i < buf.length; i++) buf[i] += wet[i] * 0.9;
    }
    if (o.lp) filter(buf, "lp", o.lp, 0.6);
    return once(midi, tidy(buf, 0.8));
  }
  /** Sum of dying sine waves: parts [ratio, level, seconds to fade]. */
  function struck(midi, parts, o) {
    const f = mtof(midi), sec = Math.max(...parts.map((p) => p[2])) * 0.9, s = stage(sec, midi);
    s.ring({ f, parts });
    if (o && o.knock) s.noise({ dur: o.knock[0], bp: o.knock[1], q: 0.8, vol: o.knock[2], k: 6 });
    const fade = Math.floor(SR * 0.05); for (let i = 0; i < fade; i++) s.l[s.l.length - 1 - i] *= i / fade;
    return once(midi, tidy(s.l, 0.8));
  }
  function piano(midi) {
    const f = mtof(midi), parts = [], stiff = 0.00035 * Math.pow(2, (midi - 60) / 14), long = 5.2 * Math.pow(2, (57 - midi) / 20);
    for (let h = 1; h <= Math.min(18, Math.floor(7000 / f)); h++) {
      const a = Math.pow(h, -1.25) * Math.abs(Math.sin(Math.PI * h * 0.13)) * 2.4 * Math.exp(-h * f / 3200), ratio = h * Math.sqrt(1 + stiff * h * h), t = long / (1 + 0.42 * (h - 1));
      parts.push([ratio * 1.00035, a * 0.55, t], [ratio * 0.99965, a * 0.45, t * 0.8], [ratio, a * 0.5, t * 0.16]);
    }
    const note = struck(midi, parts, { knock: [0.05, 420, 0.22] });
    return note;
  }

  // ---------- drums ----------
  const drum = (sec, build, level) => () => { const c = build(stage(sec, 5)).done({ level: level == null ? -16 : level }); return { l: c.l, r: c.r, start: 0, end: 0, midi: 60 }; };
  const skin = (s, f, drop, dur, vol) => s.tone({ f: f * drop, to: f, glide: 0.05, dur, k: 5, vol: vol * 0.62, a: 0.001 })
    .tone({ f: f * drop * 2.4, to: f * 2.2, glide: 0.05, dur: dur * 0.6, k: 5.5, vol: vol * 0.3, a: 0.001, drive: 2, lp: 1400 }); // heard on small speakers

  const DRUMS = {
    kick: drum(0.42, (s) => skin(s, 48, 3.1, 0.36, 1.2).noise({ dur: 0.018, lp: 3200, vol: 0.4 })),
    snare: drum(0.32, (s) => skin(s, 178, 1.7, 0.13, 0.7).noise({ dur: 0.24, bp: 2600, q: 0.5, vol: 0.9, k: 6 }).noise({ dur: 0.1, hp: 5000, vol: 0.3 })),
    march: drum(0.3, (s) => { skin(s, 205, 1.4, 0.1, 0.5); for (let i = 0; i < 4; i++) s.noise({ at: i * 0.018, dur: 0.12, bp: 3300, q: 0.6, vol: 0.28 + 0.16 * i, k: 6 }); return s; }, -18),
    rim: drum(0.09, (s) => s.ring({ f: 820, parts: [[1, 1, 0.05], [2.3, 0.6, 0.03]] }).noise({ dur: 0.01, bp: 3200, vol: 0.6 }), -20),
    brush: drum(0.24, (s) => s.noise({ dur: 0.2, a: 0.025, bp: 4200, q: 0.5, vol: 0.7, k: 4, wide: true }), -24),
    hat: drum(0.07, (s) => s.noise({ dur: 0.055, hp: 7600, vol: 0.8, k: 6 }), -26),
    open: drum(0.4, (s) => s.noise({ dur: 0.34, hp: 7000, vol: 0.8, k: 5 }), -24),
    shaker: drum(0.11, (s) => s.noise({ dur: 0.095, a: 0.03, bp: 6800, q: 0.9, vol: 0.8, k: 3 }), -26),
    tamb: drum(0.24, (s) => { for (const f of [5200, 6900, 8300, 9700]) s.ring({ f, vol: 0.2, parts: [[1, 1, 0.16], [1.09, 0.7, 0.12]] }); return s.noise({ dur: 0.09, hp: 6000, vol: 0.5 }); }, -25),
    frame: drum(0.45, (s) => skin(s, 92, 1.7, 0.34, 1).noise({ dur: 0.05, lp: 1300, vol: 0.6, pink: true })),
    slap: drum(0.18, (s) => skin(s, 260, 1.5, 0.08, 0.5).noise({ dur: 0.07, bp: 1900, q: 0.8, vol: 0.9 }), -19),
    taiko: drum(1.1, (s) => skin(s, 58, 2, 0.8, 1.3).tone({ f: 104, to: 88, dur: 0.4, vol: 0.4, k: 6 }).noise({ dur: 0.05, lp: 1700, vol: 0.9, pink: true }), -13.5),
    tom: drum(0.5, (s) => skin(s, 108, 1.7, 0.4, 1).noise({ dur: 0.03, lp: 2400, vol: 0.4 }), -15.5),
    crash: drum(2.4, (s) => s.noise({ dur: 2.3, hp: 3600, vol: 0.7, k: 6, wide: true }).noise({ dur: 0.3, bp: 5200, q: 0.5, vol: 0.5, wide: true }), -19),
    swell: drum(2, (s) => s.noise({ dur: 1.95, a: 1.7, hp: 3800, vol: 0.7, k: 0.2, rel: 0.2, wide: true }), -23),
    triangle: drum(1.5, (s) => s.ring({ f: 4180, parts: [[1, 1, 1.4], [1.72, 0.6, 1], [2.3, 0.3, 0.6]] }), -29),
    sleigh: drum(0.3, (s) => { for (const f of [4400, 5650, 7100]) s.ring({ f, vol: 0.25, parts: [[1, 1, 0.22], [1.06, 0.8, 0.18]] }); return s.noise({ dur: 0.12, hp: 5500, vol: 0.3 }); }, -27),
    block: drum(0.12, (s) => s.ring({ f: 940, parts: [[1, 1, 0.09], [2.6, 0.3, 0.04]] }), -22),
    drip: drum(0.5, (s) => s.tone({ f: 1250, to: 1750, dur: 0.07, vol: 1, k: 5 }), -25),
  };

  // ---------- the instruments ----------
  // make(midi) → sample. every: how many semitones share one sample. a/rel: how fast a
  // note starts and lets go. ring: keeps sounding after its written length.
  const BAND = {
    strings: { every: 4, a: 0.16, rel: 0.45, make: (m) => held(m, { voices: 6, cents: 11, width: 0.85, vib: [5.3, 9, 0, 0.3], sway: 0.1, level: (h, f) => Math.pow(h, -1.05) * (0.6 + bump(f, 450, 1) + 0.7 * bump(f, 2400, 0.7)) / (1 + Math.pow(f / 4200, 2)) }) },
    lowstr: { every: 4, a: 0.012, rel: 0.09, make: (m) => held(m, { voices: 4, cents: 9, width: 0.6, bloom: 0.05, sway: 0.05, level: (h, f) => Math.pow(h, -0.8) * f / (f + 110) * (1 + 0.6 * bump(f, 750, 0.8)) / (1 + Math.pow(f / 2300, 2)), dark: (h, f) => Math.pow(h, -0.5) * f / (f + 110) / (1 + Math.pow(f / 4200, 2)) }) },
    cello: { every: 3, a: 0.09, rel: 0.22, make: (m) => held(m, { vib: [5.4, 17, 0.22, 0.4], sway: 0.04, air: [0.025, 5, 0.8], bloom: 0.16, level: (h, f) => Math.pow(h, -0.9) * (0.5 + bump(f, 260, 0.6) + 0.8 * bump(f, 700, 0.5) + 0.5 * bump(f, 2100, 0.5)) / (1 + Math.pow(f / 3600, 2)), dark: (h, f) => Math.pow(h, -1.7) }) },
    fiddle: { every: 3, a: 0.035, rel: 0.1, make: (m) => held(m, { vib: [5.9, 15, 0.14, 0.25], sway: 0.04, air: [0.03, 4, 0.8], bloom: 0.07, level: (h, f) => Math.pow(h, -0.85) * (0.4 + bump(f, 480, 0.5) + 0.8 * bump(f, 1250, 0.6) + 0.7 * bump(f, 2900, 0.5)) / (1 + Math.pow(f / 5200, 2)), dark: (h, f) => Math.pow(h, -1.5) }) },
    flute: { every: 3, a: 0.045, rel: 0.14, make: (m) => held(m, { vib: [5.1, 13, 0.28, 0.45], sway: 0.05, air: [0.12, 2.1, 1.1], chiff: 2.2, level: (h) => [0, 1, 0.42, 0.2, 0.07, 0.035, 0.015][h] || 0 }) },
    ocarina: { every: 3, a: 0.03, rel: 0.12, make: (m) => held(m, { vib: [5.4, 15, 0.25, 0.4], air: [0.07, 1.6, 1.4], chiff: 2, level: (h) => [0, 1, 0.06, 0.09, 0.012][h] || 0 }) },
    oboe: { every: 3, a: 0.04, rel: 0.1, make: (m) => held(m, { vib: [5.3, 14, 0.25, 0.4], sway: 0.03, bloom: 0.06, level: (h, f) => Math.pow(h, -0.5) * (0.35 + 1.5 * bump(f, 1150, 0.45) + 0.7 * bump(f, 2900, 0.35)) / (1 + Math.pow(f / 4300, 3)), dark: (h) => Math.pow(h, -1.5) }) },
    clarinet: { every: 3, a: 0.028, rel: 0.09, make: (m) => held(m, { vib: [4.8, 5, 0.3, 0.4], air: [0.025, 3, 0.9], bloom: 0.05, level: (h, f) => (h & 1 ? Math.pow(h, -0.9) : 0.07 * Math.pow(h, -0.6)) / (1 + Math.pow(f / 2600, 2)), dark: (h) => (h & 1 ? Math.pow(h, -2) : 0) }) },
    horn: { every: 3, a: 0.055, rel: 0.2, make: (m) => held(m, { voices: 3, cents: 5, width: 0.35, vib: [4.9, 5, 0.35, 0.4], bloom: 0.17, level: (h, f) => Math.pow(h, -0.7) * (0.6 + bump(f, 430, 0.8)) / (1 + Math.pow(f / 1150, 2.4)), dark: (h, f) => Math.pow(h, -1.2) / (1 + Math.pow(f / 520, 2)) }) },
    brass: { every: 3, a: 0.022, rel: 0.11, make: (m) => held(m, { voices: 3, cents: 7, width: 0.5, vib: [5.2, 7, 0.3, 0.3], bloom: 0.08, level: (h, f) => Math.pow(h, -0.42) * (0.6 + 0.9 * bump(f, 1250, 0.8)) / (1 + Math.pow(f / 2900, 2.6)), dark: (h, f) => Math.pow(h, -1) / (1 + Math.pow(f / 900, 2)) }) },
    choir: { every: 4, a: 0.28, rel: 0.6, make: (m) => held(m, { voices: 6, cents: 15, width: 0.9, vib: [5, 16, 0, 0.3], sway: 0.12, air: [0.05, 6, 0.6], level: (h, f) => Math.pow(h, -0.8) * (0.12 + 1.4 * bump(f, 640, 0.42) + 0.85 * bump(f, 1080, 0.3) + 0.3 * bump(f, 2650, 0.25)) }) },
    hum: { every: 4, a: 0.5, rel: 1, make: (m) => held(m, { voices: 5, cents: 13, width: 0.95, vib: [4.6, 10, 0, 0.3], sway: 0.16, air: [0.05, 5, 0.6], level: (h, f) => Math.pow(h, -1.2) * (0.5 + bump(f, 340, 0.6)) / (1 + Math.pow(f / 900, 2)) }) },
    pad: { every: 5, a: 0.6, rel: 1.2, make: (m) => held(m, { voices: 6, cents: 17, width: 1, sway: 0.22, swayRate: 0.5, level: (h, f) => Math.pow(h, -1.35) / (1 + Math.pow(f / 1700, 2)) }) },
    organ: { every: 5, a: 0.03, rel: 0.2, make: (m) => held(m, { voices: 3, cents: 3, width: 0.5, sway: 0.03, air: [0.02, 4, 0.7], level: (h) => ({ 1: 1, 2: 0.85, 3: 0.4, 4: 0.55, 5: 0.12, 6: 0.25, 8: 0.32, 12: 0.1, 16: 0.08 }[h] || 0.012) }) },
    reed: { every: 3, a: 0.045, rel: 0.09, make: (m) => held(m, { voices: 2, cents: 9, width: 0.3, sway: 0.05, bloom: 0.06, level: (h, f) => Math.pow(h, -0.55) * (0.5 + bump(f, 900, 0.8)) / (1 + Math.pow(f / 3300, 2)), dark: (h) => Math.pow(h, -1.3) }) },

    harp: { every: 3, a: 0.001, rel: 0.6, ring: 1.6, make: (m) => string(m, 2.6, { bright: 0.3, pick: 0.42, at0: 0.4, t60: 2.8 * Math.pow(2, (60 - m) / 24), body: 260 }) },
    lute: { every: 3, a: 0.001, rel: 0.25, ring: 0.5, make: (m) => string(m, 1.7, { bright: 0.46, pick: 0.6, at0: 0.16, t60: 1.8, body: 210, course: 1 }) },
    guitar: { every: 3, a: 0.001, rel: 0.2, ring: 0.3, make: (m) => string(m, 2, { bright: 0.36, pick: 0.45, at0: 0.22, t60: 2.1, body: 115 }) },
    harpsi: { every: 3, a: 0.001, rel: 0.09, make: (m) => string(m, 1.8, { bright: 0.82, pick: 1, at0: 0.09, t60: 2.2, course: 2, body: 900 }) },
    pizz: { every: 3, a: 0.001, rel: 0.14, make: (m) => string(m, 0.6, { bright: 0.12, pick: 0.34, at0: 0.28, t60: 0.55, body: 330, lp: 3800 }) },
    bass: { every: 3, a: 0.002, rel: 0.12, make: (m) => string(m, 1.8, { bright: 0.12, pick: 0.22, at0: 0.3, t60: 1.7, body: 95, lp: 1900 }) },
    piano: { every: 3, a: 0.001, rel: 0.35, ring: 0.25, make: piano },
    kalimba: { every: 3, a: 0.001, rel: 0.4, ring: 0.9, make: (m) => struck(m, [[1, 1, 1.4], [2, 0.08, 0.6], [5.42, 0.16, 0.16], [8.9, 0.07, 0.06]], { knock: [0.02, 900, 0.25] }) },
    marimba: { every: 3, a: 0.001, rel: 0.3, ring: 0.6, make: (m) => struck(m, [[1, 1, 0.75], [3.93, 0.26, 0.18], [9.6, 0.08, 0.05]], { knock: [0.018, 700, 0.3] }) },
    musicbox: { every: 3, a: 0.001, rel: 0.7, ring: 1.6, make: (m) => struck(m, [[1, 1, 2.1], [2.005, 0.2, 1.1], [3.02, 0.12, 0.6], [6.27, 0.14, 0.22]], { knock: [0.008, 5200, 0.12] }) },
    celesta: { every: 3, a: 0.001, rel: 0.6, ring: 1.2, make: (m) => struck(m, [[1, 1, 1.6], [2, 0.12, 0.8], [4, 0.24, 0.42], [6.7, 0.06, 0.12]], { knock: [0.01, 2400, 0.12] }) },
    bell: { every: 4, a: 0.001, rel: 1.5, ring: 3, make: (m) => struck(m, [[0.5, 0.3, 4], [1, 1, 3.4], [1.19, 0.35, 2.4], [1.5, 0.22, 2], [2, 0.42, 1.7], [2.74, 0.18, 1], [4.1, 0.1, 0.5]], { knock: [0.01, 2600, 0.15] }) },
    timpani: { every: 3, a: 0.001, rel: 0.6, ring: 0.9, make: (m) => struck(m, [[1, 1, 1.5], [1.5, 0.5, 1], [1.98, 0.35, 0.75], [2.44, 0.2, 0.5], [0.62, 0.3, 0.3]], { knock: [0.05, 260, 0.9] }) },
  };

  return {
    BAND, DRUMS,
    isDrum: (name) => name in DRUMS,
    /** The sample to use for a note: which one, and how it is rendered. */
    rootOf(name, midi) { const e = BAND[name].every; return Math.round(midi / e) * e; },
    /** Render a sample, every note of every instrument equally loud to the ear. */
    render(name, root) {
      if (DRUMS[name]) return DRUMS[name]();
      const s = BAND[name].make(root), g = dB(-20 - loudness(s.l, s.r || s.l));
      for (const c of [s.l, s.r]) if (c) for (let i = 0; i < c.length; i++) c[i] *= g;
      return s;
    },
  };
}
const SoundInstruments = buildSoundInstruments();
if (typeof window !== "undefined") window.SoundInstruments = SoundInstruments;
