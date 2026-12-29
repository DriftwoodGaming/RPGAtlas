/* RPGAtlas — sound-effects.js
   Every built-in sound effect, as a recipe over the SoundCore stage. Most layer three
   things: a transient (the click or strike), a body (what it is made of) and air (noise
   and a small room). `level` is loudness in dB, so a menu blip sits well under a sword.
   Add one by adding a row: [key, label, group, recipe(seed) → clip, options].
   `takes` is how many slightly different versions to rotate through, `drift` how far
   the pitch wanders per play, so sounds heard often do not turn mechanical.
   GPL-3.0-or-later (see LICENSE). */
"use strict";

// A named builder, not an inline one: sfx.js hands its source to a background worker.
function buildSoundEffects() {
  const { stage, mtof } = SoundCore;
  const GROUPS = ["Menus", "Items & doors", "World", "Fighting", "Magic", "Creatures & signals", "Talking"];

  // Struck materials: [ratio, level, seconds to fade].
  const GLASS = [[1, 1, 0.5], [2.76, 0.45, 0.3], [5.4, 0.25, 0.16], [8.9, 0.1, 0.08]];
  const BELL = [[0.5, 0.35, 2.2], [1, 1, 1.8], [1.19, 0.4, 1.3], [1.5, 0.3, 1.1], [2, 0.5, 0.9], [2.74, 0.25, 0.6], [4.07, 0.15, 0.35]];
  const METAL = [[1, 1, 0.5], [1.47, 0.7, 0.42], [2.09, 0.6, 0.35], [2.56, 0.45, 0.3], [3.39, 0.4, 0.22], [4.61, 0.3, 0.16], [6.2, 0.2, 0.1]];
  const WOOD = [[1, 1, 0.09], [2.57, 0.4, 0.05], [4.9, 0.2, 0.03]];
  const COIN = [[1, 1, 0.34], [1.34, 0.5, 0.26], [2.41, 0.6, 0.2], [3.76, 0.35, 0.12]];
  const SMALL = { tail: 0.35, mix: 0.12, size: 0.5 };
  const HALL = { tail: 1.4, mix: 0.22, size: 1.1, damp: 0.3 };

  // A thud: the deep part, plus a driven copy higher up. Laptop and phone speakers cannot
  // play the deep part at all; the copy is what makes the blow land there too.
  const thump = (s, at, f, vol, dur) => s
    .tone({ at, f: f * 2.6, to: f, glide: 0.045, dur: dur || 0.2, k: 5, vol: vol * 0.42 })
    .tone({ at, f: f * 6.5, to: f * 2.6, glide: 0.06, dur: (dur || 0.2) * 0.75, k: 5.5, drive: 2.4, lp: 1500, vol: vol * 0.34 });
  const chime = (s, at, midi, vol, pan, len) => s.ring({ at, f: mtof(midi), vol, pan,
    parts: [[1, 1, len || 0.7], [2, 0.32, (len || 0.7) * 0.6], [3.01, 0.16, (len || 0.7) * 0.35], [5.4, 0.07, 0.09]] });
  const sparkle = (s, at, span, count, lo, hi, vol) => s.grains(count, (rand, i) => {
    const t = i / count;
    return { at: at + t * span + rand() * 0.03, f: mtof(lo + (hi - lo) * t + Math.floor(rand() * 4) * 3), dur: 0.12 + rand() * 0.12, k: 6, vol: vol * (0.5 + rand() * 0.5), pan: rand() * 1.6 - 0.8 };
  });
  const whoosh = (s, at, dur, f0, f1, vol, q) => s.noise({ at, dur, a: dur * 0.42, k: 3.2, bp: [f0, f1], q: q || 1.4, vol, wide: true, pink: true });

  const LIST = [
    // ---------------- menus: short, soft, tuned to each other (all in G) ----------------
    ["cursor", "Cursor move", 0, (n) => stage(0.12, n)
      .ring({ f: mtof(86), vol: 0.8, parts: [[1, 1, 0.09], [2.8, 0.25, 0.03]] })
      .noise({ dur: 0.008, hp: 3500, vol: 0.12, k: 6 }).done({ level: -28 }), { drift: 0.012 }],
    ["ok", "Confirm", 0, () => { const s = stage(0.45);
      chime(s, 0, 79, 0.7, -0.12, 0.22); chime(s, 0.055, 86, 1, 0.12, 0.4);
      return s.noise({ dur: 0.01, hp: 3000, vol: 0.12 }).done({ level: -23, room: SMALL }); }],
    ["cancel", "Cancel", 0, () => { const s = stage(0.35);
      chime(s, 0, 79, 0.8, 0.1, 0.16); chime(s, 0.055, 74, 0.9, -0.1, 0.26);
      return s.done({ level: -24.5, room: SMALL }); }],
    ["buzzer", "Can't do that", 0, () => stage(0.3)
      .tone({ dur: 0.11, f: 156, shape: "square", lp: 900, vol: 0.5, k: 1.5 }).tone({ dur: 0.11, f: 165, shape: "square", lp: 900, vol: 0.4, k: 1.5 })
      .tone({ at: 0.12, dur: 0.16, f: 139, shape: "square", lp: 800, vol: 0.5, k: 2.5 }).tone({ at: 0.12, dur: 0.16, f: 147, shape: "square", lp: 800, vol: 0.4, k: 2.5 })
      .done({ level: -22 })],
    ["open", "Menu open", 0, () => { const s = stage(0.5); whoosh(s, 0, 0.2, 500, 2600, 0.35);
      chime(s, 0.05, 74, 0.5, -0.3, 0.3); chime(s, 0.09, 79, 0.5, 0, 0.3); chime(s, 0.13, 83, 0.6, 0.3, 0.4); return s.done({ level: -25, room: SMALL }); }],
    ["close", "Menu close", 0, () => { const s = stage(0.4); whoosh(s, 0, 0.18, 2200, 450, 0.35);
      chime(s, 0, 83, 0.5, 0.3, 0.2); chime(s, 0.045, 79, 0.5, 0, 0.2); chime(s, 0.09, 74, 0.6, -0.3, 0.3); return s.done({ level: -25.5, room: SMALL }); }],
    ["page", "Turn a page", 0, (n) => stage(0.34, n)
      .noise({ dur: 0.2, a: 0.07, bp: [1500, 5200], q: 0.8, vol: 0.7, k: 3, pan: -0.2 }).noise({ at: 0.13, dur: 0.12, a: 0.004, bp: [4200, 1700], q: 0.7, vol: 0.9, k: 5, pan: 0.25 })
      .grains(14, (r) => ({ at: r() * 0.22, dur: 0.006, hp: 2500, vol: 0.5 * r(), pan: r() - 0.5 })).done({ level: -24 }), { takes: 2, drift: 0.04 }],
    ["notify", "Notice", 0, () => { const s = stage(0.9); chime(s, 0, 83, 0.8, -0.2, 0.6); chime(s, 0.13, 90, 0.9, 0.2, 0.8); return s.done({ level: -22, room: SMALL }); }],
    ["save", "Save game", 0, () => { const s = stage(1.6);
      [67, 74, 79, 83, 86].forEach((m, i) => chime(s, i * 0.085, m, 0.55 + i * 0.09, i * 0.22 - 0.45, 1 + i * 0.1));
      s.tone({ dur: 1.3, f: mtof(55), a: 0.12, k: 3, vol: 0.35, uni: [3, 9] }).tone({ dur: 1.3, f: mtof(62), a: 0.12, k: 3, vol: 0.22, uni: [3, 9] });
      return s.done({ level: -20, room: HALL }); }],

    // ---------------- items & doors ----------------
    ["item", "Pick up item", 1, () => { const s = stage(0.6);
      s.noise({ dur: 0.05, a: 0.01, bp: [900, 2600], vol: 0.4 }); [79, 83, 86, 91].forEach((m, i) => chime(s, 0.02 + i * 0.048, m, 0.6 + i * 0.1, i * 0.25 - 0.4, 0.4));
      return s.done({ level: -21, room: SMALL }); }],
    ["equip", "Put on gear", 1, () => stage(0.5)
      .noise({ dur: 0.07, bp: [700, 1800], q: 0.9, vol: 0.7, a: 0.012 }).ring({ at: 0.06, f: 1180, vol: 0.6, parts: METAL, pan: 0.15 })
      .ring({ at: 0.115, f: 1620, vol: 0.45, parts: METAL, pan: -0.15 }).tone({ at: 0.06, dur: 0.09, f: 240, to: 130, vol: 0.7 })
      .done({ level: -20, room: SMALL })],
    ["coin", "Coins", 1, (n) => { const s = stage(0.8, n);
      [0, 0.07, 0.12, 0.2].forEach((at, i) => s.ring({ at: at + s.rand() * 0.012, f: 2350 * [1, 1.13, 0.94, 1.26][i], vol: 0.8 - i * 0.12, pan: s.rand() - 0.5, parts: COIN }));
      return s.noise({ dur: 0.012, hp: 5000, vol: 0.2 }).done({ level: -20, room: SMALL }); }, { takes: 2, drift: 0.02 }],
    ["potion", "Drink a potion", 1, () => { const s = stage(0.95);
      s.noise({ dur: 0.03, bp: 1300, vol: 0.5 }).tone({ dur: 0.05, f: 340, to: 900, vol: 0.6, k: 4 });
      [0.14, 0.27, 0.4].forEach((at, i) => s.tone({ at, dur: 0.1, f: 210 + i * 26, to: 480 + i * 60, a: 0.02, vol: 0.8, k: 2.5 }).noise({ at, dur: 0.08, a: 0.02, lp: 900, vol: 0.25 }));
      sparkle(s, 0.5, 0.25, 7, 84, 96, 0.18); return s.done({ level: -20, room: SMALL }); }],
    ["chest", "Open a chest", 1, () => { const s = stage(1.7);
      s.ring({ f: 900, vol: 0.5, parts: METAL }).ring({ at: 0.05, f: 330, vol: 0.8, parts: WOOD });
      s.tone({ at: 0.1, dur: 0.24, f: 95, to: 170, shape: "saw", bp: [600, 1300], q: 4, vol: 0.35, a: 0.05, k: 1.5, vib: [31, 160] });
      thump(s, 0.33, 90, 0.7, 0.14);
      [67, 71, 74, 79, 83].forEach((m, i) => chime(s, 0.36 + i * 0.07, m, 0.5 + i * 0.08, i * 0.24 - 0.48, 0.9));
      sparkle(s, 0.55, 0.5, 12, 88, 100, 0.14); return s.done({ level: -18, room: HALL }); }],
    ["door", "Open a door", 1, (n) => { const s = stage(0.75, n);
      s.ring({ f: 1250, vol: 0.35, parts: METAL }).noise({ dur: 0.02, bp: 2400, vol: 0.5 });
      s.tone({ at: 0.07, dur: 0.3, f: 120, to: 176, shape: "saw", bp: [700, 1500], q: 5, a: 0.06, k: 1.2, vol: 0.3, vib: [27, 190] });
      thump(s, 0.36, 72, 1, 0.24); return s.noise({ at: 0.36, dur: 0.1, lp: 700, vol: 0.8 }).ring({ at: 0.36, f: 210, vol: 0.5, parts: WOOD }).done({ level: -18, room: SMALL }); }, { drift: 0.03 }],
    ["shut", "Shut a door", 1, () => { const s = stage(0.6); thump(s, 0, 62, 1.2, 0.28);
      return s.noise({ dur: 0.13, lp: 900, vol: 1 }).ring({ f: 180, vol: 0.7, parts: WOOD }).ring({ at: 0.07, f: 1400, vol: 0.25, parts: METAL }).done({ level: -16.5, room: { tail: 0.6, mix: 0.2 } }); }],
    ["unlock", "Unlock", 1, () => stage(0.6)
      .noise({ dur: 0.05, bp: 3000, vol: 0.4 }).ring({ at: 0.06, f: 2100, vol: 0.4, parts: METAL }).ring({ at: 0.13, f: 1700, vol: 0.35, parts: METAL })
      .ring({ at: 0.25, f: 760, vol: 0.9, parts: METAL }).tone({ at: 0.25, dur: 0.1, f: 260, to: 110, vol: 0.9 }).noise({ at: 0.25, dur: 0.03, bp: 1800, vol: 0.7 })
      .done({ level: -19, room: SMALL })],
    ["switch", "Switch", 1, () => stage(0.25)
      .noise({ dur: 0.012, bp: 2600, vol: 0.8 }).ring({ f: 720, vol: 0.7, parts: WOOD }).ring({ at: 0.05, f: 980, vol: 0.8, parts: WOOD }).noise({ at: 0.05, dur: 0.012, bp: 3300, vol: 0.7 })
      .done({ level: -20, room: SMALL })],
    ["lever", "Heavy lever", 1, () => { const s = stage(1.1);
      for (let i = 0; i < 5; i++) s.ring({ at: i * 0.055, f: 520 + i * 22, vol: 0.45, parts: METAL }).noise({ at: i * 0.055, dur: 0.02, bp: 1900, vol: 0.4 });
      thump(s, 0.33, 58, 1.1, 0.3); return s.ring({ at: 0.33, f: 240, vol: 0.8, parts: METAL }).noise({ at: 0.33, dur: 0.16, lp: 800, vol: 0.8 }).done({ level: -16.5, room: { tail: 0.9, mix: 0.22 } }); }],
    ["craft", "Hammer & anvil", 1, () => { const s = stage(1.1);
      [0, 0.3].forEach((at, i) => { thump(s, at, 110, 0.6, 0.1); s.ring({ at, f: 1120 + i * 14, vol: 1 - i * 0.25, parts: METAL.map(([a, b, c]) => [a, b, c * 1.7]), pan: i * 0.2 - 0.1 }).noise({ at, dur: 0.02, hp: 3000, vol: 0.5 }); });
      return s.done({ level: -17, room: { tail: 0.7, mix: 0.16 } }); }],

    // ---------------- world ----------------
    ["step", "Footstep", 2, (n) => { const s = stage(0.2, n); thump(s, 0, 78, 0.5, 0.07);
      return s.noise({ dur: 0.05, lp: 1500, vol: 0.7, k: 6, pink: true }).noise({ at: 0.035, dur: 0.06, bp: 2600, q: 0.8, vol: 0.25, k: 5 }).done({ level: -28 }); }, { takes: 4, drift: 0.07 }],
    ["grass", "Rustle in grass", 2, (n) => stage(0.3, n).noise({ dur: 0.24, a: 0.05, bp: [3000, 5200], q: 0.7, vol: 0.5, k: 3, wide: true })
      .grains(16, (r) => ({ at: r() * 0.18, dur: 0.012, bp: 3000 + r() * 4000, vol: 0.6 * r(), pan: r() * 1.4 - 0.7 })).done({ level: -26 }), { takes: 3, drift: 0.06 }],
    ["jump", "Jump", 2, () => stage(0.32).tone({ dur: 0.22, f: 230, to: 620, shape: "tri", vol: 0.8, k: 2.5, a: 0.008 }).noise({ dur: 0.16, a: 0.04, bp: [600, 1900], vol: 0.35, pink: true }).done({ level: -21 }), { drift: 0.03 }],
    ["land", "Land", 2, (n) => { const s = stage(0.35, n); thump(s, 0, 64, 1.1, 0.16); return s.noise({ dur: 0.12, lp: 1100, vol: 0.9, pink: true }).noise({ at: 0.03, dur: 0.16, bp: 3200, q: 0.7, vol: 0.18 }).done({ level: -19 }); }, { drift: 0.04 }],
    ["fall", "Fall", 2, () => stage(1.1).tone({ dur: 1, f: 1250, to: 170, shape: "tri", vol: 0.7, a: 0.03, k: 0.8, rel: 0.25, vib: [7, 22] }).noise({ dur: 1, a: 0.35, bp: [2400, 420], vol: 0.3, k: 0.8, wide: true, pink: true }).done({ level: -20, room: SMALL })],
    ["stairs", "Stairs", 2, (n) => { const s = stage(0.95, n);
      for (let i = 0; i < 4; i++) { thump(s, i * 0.17, 96 - i * 7, 0.5 - i * 0.07, 0.07); s.noise({ at: i * 0.17, dur: 0.06, lp: 1700 - i * 250, vol: 0.8 - i * 0.13, pink: true }); }
      return s.done({ level: -21, room: { tail: 0.7, mix: 0.25 } }); }],
    ["teleport", "Teleport", 2, () => { const s = stage(1.3); whoosh(s, 0, 0.8, 300, 6500, 0.45, 2.2);
      s.tone({ dur: 0.75, f: 180, to: 1450, a: 0.15, k: 0.6, rel: 0.2, vol: 0.45, uni: [3, 22], fm: [1.5, 1.6, 1] });
      sparkle(s, 0.25, 0.65, 18, 79, 101, 0.2); return s.done({ level: -18, room: HALL }); }],
    ["splash", "Splash", 2, (n) => stage(0.95, n).noise({ dur: 0.5, bp: [900, 3400], q: 0.6, vol: 0.9, a: 0.012, k: 5, wide: true }).tone({ dur: 0.14, f: 330, to: 90, vol: 0.6 })
      .grains(26, (r) => ({ at: 0.06 + r() * r() * 0.75, f: 700 + r() * 1700, to: 1400 + r() * 2200, dur: 0.02 + r() * 0.035, vol: 0.24 * r(), pan: r() * 1.8 - 0.9 })).done({ level: -18.5, room: SMALL }), { takes: 2, drift: 0.04 }],
    ["push", "Push a stone", 2, () => stage(0.75).noise({ dur: 0.62, a: 0.08, bp: [260, 420], q: 1.1, vol: 2.4, k: 1, pink: true, wide: true })
      .grains(44, (r) => ({ at: 0.03 + r() * 0.55, dur: 0.018, bp: 500 + r() * 1500, vol: 0.55 * r(), pan: r() - 0.5 })).tone({ dur: 0.6, f: 52, a: 0.08, k: 1, vol: 0.14 }).done({ level: -18, room: SMALL })],
    ["dig", "Dig", 2, (n) => stage(0.4, n).noise({ dur: 0.1, a: 0.012, bp: [2600, 900], q: 0.8, vol: 0.9 }).noise({ at: 0.09, dur: 0.2, lp: 1200, vol: 0.6, k: 4, pink: true })
      .grains(18, (r) => ({ at: 0.1 + r() * 0.22, dur: 0.01, bp: 1200 + r() * 2600, vol: 0.5 * r(), pan: r() - 0.5 })).done({ level: -20.5 }), { takes: 2, drift: 0.05 }],
    ["break", "Break", 2, () => { const s = stage(0.95); thump(s, 0, 80, 0.8, 0.14);
      s.noise({ dur: 0.12, hp: 900, vol: 0.9 });
      return s.grains(34, (r) => ({ at: r() * r() * 0.6, f: 900 + r() * 4200, dur: 0.03 + r() * 0.08, k: 7, vol: 0.32 * r() + 0.05, pan: r() * 1.6 - 0.8, fm: [2.76, 1.4, 4] })).done({ level: -17, room: SMALL }); }],
    ["knock", "Knock on wood", 2, () => { const s = stage(0.7); [0, 0.16, 0.32].forEach((at, i) => { thump(s, at, 150, 0.6, 0.07); s.ring({ at, f: 390 + i * 8, vol: 0.9, parts: WOOD }).noise({ at, dur: 0.015, bp: 1500, vol: 0.5 }); }); return s.done({ level: -19, room: SMALL }); }],
    ["bell", "Bell", 2, () => stage(3).ring({ f: 392, vol: 0.9, parts: BELL.map(([a, b, c], i) => [a, b, c * 1.5, i % 2 ? 0.3 : -0.3]) }).noise({ dur: 0.02, bp: 2600, vol: 0.4 }).done({ level: -18, room: HALL })],
    ["rumble", "Earthquake", 2, () => stage(2).noise({ dur: 1.9, a: 0.35, lp: [520, 190], vol: 1.6, k: 1, rel: 0.7, pink: true, wide: true }).tone({ dur: 1.8, f: 38, a: 0.3, k: 0.8, rel: 0.7, vol: 0.2, vib: [5.5, 140] })
      .grains(30, (r) => ({ at: 0.2 + r() * 1.3, dur: 0.05, bp: 250 + r() * 700, vol: 0.5 * r(), pan: r() * 1.4 - 0.7 })).done({ level: -15.5, hp: 24 })],

    // ---------------- fighting ----------------
    ["hit", "Hit", 3, (n) => { const s = stage(0.42, n); thump(s, 0, 82, 1.2, 0.16);
      return s.noise({ dur: 0.07, lp: [5200, 700], vol: 1, k: 5 }).noise({ dur: 0.18, bp: [1500, 380], q: 0.9, vol: 0.8, k: 6, pink: true }).tone({ dur: 0.07, f: 420, to: 130, shape: "tri", vol: 0.5, drive: 2 }).done({ level: -15, room: SMALL }); }, { takes: 3, drift: 0.045 }],
    ["crit", "Critical hit", 3, () => { const s = stage(0.95); thump(s, 0, 54, 1.7, 0.36);
      s.noise({ dur: 0.12, lp: [9000, 900], vol: 1.2, k: 4 }).noise({ dur: 0.4, bp: [2400, 240], q: 0.7, vol: 0.9, k: 5, wide: true }).ring({ f: 940, vol: 0.4, parts: METAL }).tone({ dur: 0.16, f: 620, to: 95, shape: "saw", lp: 2600, drive: 3, vol: 0.4 });
      return s.ring({ at: 0.03, f: 2300, vol: 0.18, parts: GLASS }).done({ level: -12, room: { tail: 0.8, mix: 0.2 } }); }, { drift: 0.03 }],
    ["slash", "Sword slash", 3, (n) => { const s = stage(0.5, n); s.noise({ dur: 0.17, a: 0.07, bp: [1300, 6200], q: 1.7, vol: 0.9, k: 3, pan: -0.25 }).noise({ at: 0.09, dur: 0.12, bp: [5200, 1200], q: 0.8, vol: 0.9, k: 6, pan: 0.2 });
      thump(s, 0.1, 96, 0.6, 0.1); return s.ring({ at: 0.09, f: 2850, vol: 0.26, parts: METAL }).done({ level: -15.5, room: SMALL }); }, { takes: 2, drift: 0.045 }],
    ["stab", "Stab", 3, (n) => { const s = stage(0.3, n); s.noise({ dur: 0.07, a: 0.03, bp: [2600, 7000], q: 1.6, vol: 0.6 }).noise({ at: 0.055, dur: 0.07, lp: [4500, 600], vol: 1 }); thump(s, 0.055, 110, 0.9, 0.1); return s.done({ level: -16, room: SMALL }); }, { drift: 0.045 }],
    ["blunt", "Heavy blow", 3, (n) => { const s = stage(0.55, n); thump(s, 0, 52, 1.7, 0.3); return s.noise({ dur: 0.1, lp: [2600, 300], vol: 1.1, pink: true }).ring({ f: 185, vol: 0.6, parts: WOOD.map(([a, b, c]) => [a, b, c * 2]) }).done({ level: -14, room: SMALL }); }, { takes: 2, drift: 0.04 }],
    ["arrow", "Bow & arrow", 3, () => { const s = stage(0.6); s.pluck({ f: 131, dur: 0.18, t60: 0.2, bright: 0.7, vol: 0.7, pan: -0.35 }).noise({ at: 0.02, dur: 0.18, a: 0.05, bp: [4200, 2300], q: 2.6, vol: 0.7, k: 2 });
      thump(s, 0.21, 140, 0.6, 0.07); return s.ring({ at: 0.21, f: 480, vol: 0.8, pan: 0.3, parts: WOOD }).noise({ at: 0.21, dur: 0.02, bp: 2300, vol: 0.7, pan: 0.3 }).done({ level: -17, room: SMALL }); }, { drift: 0.03 }],
    ["claw", "Claws", 3, (n) => { const s = stage(0.45, n); [0, 0.045, 0.09].forEach((at, i) => s.noise({ at, dur: 0.1, a: 0.022, bp: [5200 - i * 700, 1300], q: 1.9, vol: 0.85, k: 5, pan: i * 0.4 - 0.4 })); thump(s, 0.07, 100, 0.7, 0.1); return s.done({ level: -15.5, room: SMALL }); }, { drift: 0.05 }],
    ["block", "Block", 3, () => { const s = stage(0.75); thump(s, 0, 125, 0.8, 0.1); return s.ring({ f: 1030, vol: 0.8, parts: METAL, pan: -0.1 }).ring({ f: 1377, vol: 0.45, parts: METAL, pan: 0.15 }).noise({ dur: 0.03, hp: 2200, vol: 0.7 }).done({ level: -16.5, room: SMALL }); }, { drift: 0.03 }],
    ["miss", "Miss", 3, (n) => { const s = stage(0.32, n); whoosh(s, 0, 0.26, 700, 2900, 0.8, 1.7); return s.done({ level: -22.5 }); }, { takes: 2, drift: 0.06 }],
    ["escape", "Run away", 3, (n) => { const s = stage(0.9, n); for (let i = 0; i < 5; i++) { const v = 1 - i * 0.17, at = i * 0.09; thump(s, at, 92, 0.5 * v, 0.06); s.noise({ at, dur: 0.05, lp: 2000, vol: 0.8 * v, pan: i * 0.2 - 0.2, pink: true }); }
      whoosh(s, 0.12, 0.6, 500, 2600, 0.5); return s.done({ level: -18.5, room: SMALL }); }],
    ["encounter", "Battle begins", 3, () => { const s = stage(1.7); thump(s, 0, 46, 1.7, 0.6); thump(s, 0.2, 46, 1.9, 0.8);
      for (const [m, p] of [[40, -0.4], [47, 0.4], [52, -0.15], [53, 0.2]]) s.tone({ at: 0.02, dur: 1.15, f: mtof(m), shape: "saw", a: 0.05, k: 2.2, lp: [700, 2300, 0.5], uni: [3, 14], vol: 0.36, pan: p });
      whoosh(s, 0, 0.42, 300, 5200, 0.7); return s.noise({ at: 0.2, dur: 1.1, hp: 3800, vol: 0.3, k: 5, wide: true }).done({ level: -13.5, room: HALL }); }],
    ["enemydown", "Enemy defeated", 3, () => { const s = stage(0.95); s.tone({ dur: 0.55, f: 520, to: 62, shape: "saw", lp: [2600, 240], vol: 0.6, k: 2.4, drive: 1.6, fm: [0.51, 2.2, 1] }).noise({ dur: 0.65, bp: [2400, 260], q: 0.8, vol: 0.8, k: 3.2, wide: true, pink: true });
      thump(s, 0.26, 56, 0.9, 0.3); return s.grains(16, (r) => ({ at: 0.2 + r() * 0.5, f: 900 + r() * 1700, to: 300, dur: 0.05, vol: 0.12 * r(), pan: r() * 1.6 - 0.8 })).done({ level: -15.5, room: { tail: 0.7, mix: 0.2 } }); }, { drift: 0.04 }],
    ["allydown", "Hero falls", 3, () => { const s = stage(1.4); thump(s, 0, 50, 1.4, 0.4); [62, 58, 55, 50].forEach((m, i) => s.tone({ at: 0.08 + i * 0.13, dur: 0.6, f: mtof(m), shape: "tri", vol: 0.45, k: 3.5, uni: [2, 8] })); return s.noise({ at: 0.02, dur: 0.3, lp: 700, vol: 0.7, pink: true }).done({ level: -15.5, room: HALL }); }],
    ["explosion", "Explosion", 3, () => { const s = stage(1.8); thump(s, 0, 34, 2.2, 0.9); s.noise({ dur: 0.08, vol: 1.2, k: 3, lp: 7000 }).noise({ dur: 1.5, lp: [3600, 110], vol: 1.6, k: 5, wide: true, pink: true });
      return s.grains(50, (r) => ({ at: 0.08 + r() * r() * 1.1, dur: 0.02 + r() * 0.03, bp: 400 + r() * 2600, vol: 0.7 * r(), pan: r() * 1.8 - 0.9 })).done({ level: -10.5, hp: 24, room: { tail: 1.2, mix: 0.2 } }); }],

    // ---------------- magic ----------------
    ["magic", "Cast a spell", 4, () => { const s = stage(1.1); whoosh(s, 0, 0.55, 500, 4600, 0.5, 2);
      s.tone({ dur: 0.7, f: mtof(62), to: mtof(74), a: 0.08, k: 2, vol: 0.5, uni: [3, 16], fm: [2, 1.8, 2] }).tone({ dur: 0.7, f: mtof(69), to: mtof(81), a: 0.1, k: 2, vol: 0.32, uni: [3, 16] });
      sparkle(s, 0.18, 0.5, 14, 84, 100, 0.2); return s.done({ level: -17, room: HALL }); }, { drift: 0.02 }],
    ["fire", "Fire", 4, (n) => { const s = stage(1.15, n); thump(s, 0.02, 60, 1, 0.3); s.noise({ dur: 0.95, a: 0.06, bp: [380, 1700, 0.3], q: 0.6, vol: 1.1, k: 3.4, wide: true, pink: true }).noise({ dur: 0.8, a: 0.12, lp: 300, vol: 0.9, k: 3, pink: true });
      return s.grains(60, (r) => ({ at: 0.05 + r() * 0.85, dur: 0.005 + r() * 0.01, hp: 1400 + r() * 2500, vol: 0.9 * r() * r(), pan: r() * 1.6 - 0.8 })).done({ level: -14.5, room: SMALL }); }, { takes: 2, drift: 0.04 }],
    ["ice", "Ice", 4, () => { const s = stage(1.3); s.noise({ dur: 0.35, a: 0.1, bp: [2500, 8000], q: 1.4, vol: 0.4, wide: true });
      [88, 95, 91, 100, 98, 103].forEach((m, i) => s.ring({ at: 0.05 + i * 0.045, f: mtof(m), vol: 0.5, pan: (i % 3 - 1) * 0.6, parts: GLASS }));
      return s.grains(30, (r) => ({ at: 0.32 + r() * r() * 0.55, f: 2600 + r() * 5200, dur: 0.02 + r() * 0.06, k: 7, vol: 0.2 * r(), pan: r() * 1.8 - 0.9 })).noise({ at: 0.31, dur: 0.07, hp: 2600, vol: 0.6 }).done({ level: -17, room: HALL }); }, { drift: 0.03 }],
    ["thunder", "Lightning", 4, (n) => { const s = stage(1.9, n); s.noise({ dur: 0.05, vol: 1.6, hp: 900 }).noise({ at: 0.05, dur: 0.14, hp: 1600, vol: 1, k: 3 }).grains(26, (r) => ({ at: r() * 0.22, dur: 0.012, hp: 2000 + r() * 3000, vol: 1.1 * r(), pan: r() * 1.6 - 0.8 }));
      thump(s, 0.03, 40, 1.6, 0.7); return s.noise({ at: 0.06, dur: 1.7, lp: [1500, 90], vol: 1.3, k: 3.4, wide: true, pink: true }).tone({ dur: 0.18, f: 1900, to: 140, shape: "saw", drive: 3, lp: 5000, vol: 0.35, vib: [90, 500] }).done({ level: -12.5, room: { tail: 1.4, mix: 0.18 } }); }, { drift: 0.04 }],
    ["water", "Water", 4, () => stage(1.25).noise({ dur: 1, a: 0.25, bp: [420, 1900, 0.5], q: 0.8, vol: 1, k: 2.6, wide: true, pink: true })
      .grains(48, (r, i) => ({ at: 0.03 + r() * 0.9, f: 320 + r() * 900, to: 700 + r() * 1500, dur: 0.03 + r() * 0.05, a: 0.008, vol: 0.3 * r(), pan: Math.sin(i) * 0.8 })).tone({ dur: 0.6, f: 150, to: 330, a: 0.1, vol: 0.4, k: 2 }).done({ level: -16, room: SMALL }), { drift: 0.04 }],
    ["wind", "Wind", 4, () => { const s = stage(1.3); whoosh(s, 0, 1, 380, 2700, 0.9, 2.6); whoosh(s, 0.18, 0.9, 900, 3900, 0.5, 4); return s.noise({ at: 0.45, dur: 0.16, a: 0.05, bp: [2500, 6200], q: 1.6, vol: 0.5, pan: 0.4 }).done({ level: -17, room: SMALL }); }, { drift: 0.04 }],
    ["earth", "Earth", 4, (n) => { const s = stage(1.4, n); thump(s, 0, 42, 1.8, 0.5); thump(s, 0.14, 50, 1.1, 0.35); s.noise({ dur: 1, lp: [900, 140], vol: 1.3, k: 3, wide: true, pink: true });
      return s.grains(44, (r) => ({ at: 0.03 + r() * 0.95, dur: 0.02 + r() * 0.03, bp: 260 + r() * 1300, q: 2, vol: 1 * r(), pan: r() * 1.5 - 0.75 })).done({ level: -13.5, hp: 24, room: SMALL }); }, { drift: 0.04 }],
    ["holy", "Holy light", 4, () => { const s = stage(1.9); for (const [m, p] of [[62, -0.5], [69, 0.5], [74, -0.2], [78, 0.3], [81, 0]]) s.tone({ dur: 1.5, f: mtof(m), a: 0.22, k: 1.6, rel: 0.6, uni: [3, 10], vol: 0.3, pan: p, fm: [1, 0.7, 0], vib: [5, 9, 0.2] });
      [86, 90, 93, 98].forEach((m, i) => chime(s, 0.08 + i * 0.09, m, 0.32, i * 0.4 - 0.6, 1.1)); sparkle(s, 0.4, 0.7, 14, 93, 105, 0.09); return s.done({ level: -16, room: HALL }); }],
    ["dark", "Darkness", 4, () => { const s = stage(1.6); for (const m of [38, 44, 50, 51]) s.tone({ dur: 1.3, f: mtof(m) * 1.06, to: mtof(m), a: 0.25, k: 1.6, rel: 0.4, shape: "saw", lp: [300, 1100, 0.6], uni: [3, 26], vol: 0.36 });
      whoosh(s, 0, 0.7, 3200, 240, 0.7, 2.2); thump(s, 0.5, 40, 1.2, 0.6); return s.tone({ dur: 1.1, f: 610, to: 290, a: 0.3, vol: 0.12, vib: [6, 90], k: 1 }).done({ level: -15, room: HALL }); }],
    ["poison", "Poison", 4, (n) => stage(1, n).grains(24, (r) => ({ at: r() * 0.7, f: 130 + r() * 260, to: 330 + r() * 420, a: 0.012, dur: 0.05 + r() * 0.07, vol: 0.7 * r() + 0.1, pan: r() * 1.2 - 0.6 }))
      .tone({ dur: 0.8, f: 210, to: 148, shape: "tri", a: 0.05, vol: 0.4, k: 2, vib: [9, 70] }).tone({ dur: 0.8, f: 297, to: 209, a: 0.05, vol: 0.25, k: 2, vib: [7, 80] }).noise({ dur: 0.7, a: 0.1, bp: 700, q: 2, vol: 0.2 }).done({ level: -17.5, room: SMALL }), { drift: 0.03 }],
    ["heal", "Heal", 4, () => { const s = stage(1.6); [67, 71, 74, 79, 83, 86].forEach((m, i) => chime(s, i * 0.075, m, 0.5 + i * 0.05, Math.sin(i * 1.7) * 0.6, 0.9));
      for (const m of [55, 62, 71]) s.tone({ dur: 1.2, f: mtof(m), a: 0.18, k: 2.2, rel: 0.4, uni: [3, 9], vol: 0.24 }); sparkle(s, 0.3, 0.6, 14, 91, 103, 0.11); return s.done({ level: -18, room: HALL }); }],
    ["revive", "Revive", 4, () => { const s = stage(2.3); whoosh(s, 0, 0.9, 260, 3800, 0.45, 1.8); [55, 62, 67, 71, 74, 79, 83, 86, 91].forEach((m, i) => chime(s, 0.2 + i * 0.085, m, 0.42 + i * 0.05, Math.sin(i * 1.3) * 0.6, 1.2));
      for (const [m, p] of [[55, -0.4], [62, 0.4], [67, 0], [71, 0.2]]) s.tone({ at: 0.3, dur: 1.7, f: mtof(m), a: 0.5, k: 1.2, rel: 0.6, uni: [3, 10], vol: 0.3, pan: p }); return s.done({ level: -16.5, room: HALL }); }],
    ["buff", "Power up", 4, () => { const s = stage(0.95); [62, 66, 69, 74].forEach((m, i) => s.tone({ at: i * 0.075, dur: 0.4, f: mtof(m), shape: "pulse", lp: 3200, vol: 0.4, k: 4, uni: [2, 9] })); whoosh(s, 0, 0.45, 600, 3600, 0.4); chime(s, 0.3, 86, 0.4, 0, 0.5); return s.done({ level: -18.5, room: SMALL }); }],
    ["debuff", "Power down", 4, () => { const s = stage(0.95); [74, 70, 67, 61].forEach((m, i) => s.tone({ at: i * 0.085, dur: 0.42, f: mtof(m), to: mtof(m - 1), shape: "pulse", lp: 2000, vol: 0.4, k: 4, uni: [2, 14] })); whoosh(s, 0, 0.5, 2600, 350, 0.4); return s.done({ level: -18.5, room: SMALL }); }],
    ["sleep", "Sleep", 4, () => { const s = stage(1.6); [79, 76, 72, 67].forEach((m, i) => s.tone({ at: i * 0.21, dur: 0.75, f: mtof(m), a: 0.03, k: 3, vol: 0.45, vib: [4, 16, 0.1], uni: [2, 7], pan: i % 2 ? 0.35 : -0.35 })); return s.done({ level: -20.5, room: HALL }); }],
    ["charge", "Gather power", 4, () => { const s = stage(1.5); s.tone({ dur: 1.35, f: 82, to: 660, a: 0.7, k: 0, rel: 0.1, shape: "saw", lp: [300, 4200], uni: [3, 18], vol: 0.5, vib: [11, 30] }); whoosh(s, 0, 1.4, 300, 6000, 0.6, 1.8);
      return s.grains(26, (r, i, c) => ({ at: 1.25 * Math.sqrt(i / c), f: 700 + 2600 * i / c + r() * 300, dur: 0.07, vol: 0.05 + 0.16 * i / c, pan: r() * 1.8 - 0.9 })).done({ level: -17, room: SMALL }); }],

    // ---------------- creatures & signals ----------------
    ["levelup", "Level up", 5, () => { const s = stage(2);
      [[67, 0], [71, 0.09], [74, 0.18], [79, 0.27], [83, 0.42], [86, 0.42], [91, 0.42]].forEach(([m, at], i) => { chime(s, at, m, 0.62, Math.sin(i * 2) * 0.5, i > 3 ? 1.4 : 0.6); s.tone({ at, dur: i > 3 ? 0.95 : 0.16, f: mtof(m - 12), shape: "saw", lp: 2600, uni: [3, 8], a: 0.012, k: i > 3 ? 2.6 : 2, vol: 0.26 }); });
      s.tone({ at: 0.42, dur: 0.9, f: mtof(43), shape: "tri", vol: 0.5, k: 3 }); sparkle(s, 0.45, 0.6, 14, 91, 103, 0.12); return s.done({ level: -15.5, room: HALL }); }],
    ["success", "Puzzle solved", 5, () => { const s = stage(1.7); [74, 78, 81, 85, 86].forEach((m, i) => { chime(s, i * 0.11, m, 0.7, i * 0.3 - 0.6, i === 4 ? 1.3 : 0.5); s.pluck({ at: i * 0.11, f: mtof(m - 12), dur: 0.8, bright: 0.4, vol: 0.4 }); }); return s.done({ level: -18, room: HALL }); }],
    ["fail", "Puzzle failed", 5, () => { const s = stage(1.3); [[65, 0], [64, 0.2], [63, 0.4]].forEach(([m, at], i) => s.tone({ at, dur: i === 2 ? 0.75 : 0.19, f: mtof(m - 12), to: i === 2 ? mtof(m - 13) : 0, shape: "saw", lp: 1100, a: 0.02, k: 1.6, uni: [2, 9], vol: 0.6, vib: i === 2 ? [5.5, 35, 0.1] : null })); return s.done({ level: -18.5, room: SMALL }); }],
    ["alert", "Alarm!", 5, () => { const s = stage(0.75); [0, 0.11].forEach((at) => s.tone({ at, dur: 0.1, f: mtof(83), shape: "pulse", lp: 4200, vol: 0.5, k: 1.5 }).tone({ at, dur: 0.1, f: mtof(77), shape: "pulse", lp: 4200, vol: 0.4, k: 1.5 })); s.tone({ at: 0.22, dur: 0.34, f: mtof(89), shape: "pulse", lp: 4600, vol: 0.5, k: 3.5 }).tone({ at: 0.22, dur: 0.34, f: mtof(83), shape: "pulse", lp: 4200, vol: 0.4, k: 3.5 }); return s.done({ level: -17.5, room: SMALL }); }],
    ["roar", "Monster roar", 5, (n) => stage(1.5, n).tone({ dur: 1.25, f: 88, to: 58, a: 0.09, k: 1.6, rel: 0.35, shape: "saw", fm: [0.49, 5, 0.4], drive: 3, bp: [420, 230], q: 0.9, uni: [3, 40], vib: [23, 120], vol: 1 })
      .tone({ dur: 1.15, f: 131, to: 84, a: 0.07, k: 1.8, shape: "saw", fm: [1.51, 4, 0.4], bp: [1100, 620], q: 1.6, vol: 0.55, vib: [29, 150] }).noise({ dur: 1.2, a: 0.1, bp: [900, 420], q: 0.8, vol: 0.7, k: 2, wide: true, pink: true }).done({ level: -13.5, room: { tail: 1.2, mix: 0.24 } }), { drift: 0.05 }],
    ["ghost", "Ghost", 5, () => stage(1.9).tone({ dur: 1.6, f: 470, to: 330, a: 0.45, k: 0.7, rel: 0.6, vib: [5.2, 75], uni: [3, 18], vol: 0.55 }).tone({ dur: 1.5, f: 705, to: 520, a: 0.5, k: 0.7, rel: 0.6, vib: [4.7, 90], vol: 0.2, pan: 0.4 }).noise({ dur: 1.6, a: 0.5, bp: [1100, 600], q: 5, k: 0.8, rel: 0.6, vol: 0.55, wide: true }).done({ level: -18.5, room: { tail: 2, mix: 0.4, size: 1.3 } })],
    ["chirp", "Bird", 5, (n) => { const s = stage(0.75, n); for (let i = 0; i < 4; i++) { const f = 2900 + s.rand() * 1100; s.tone({ at: i * 0.12 + s.rand() * 0.03, dur: 0.075, a: 0.012, f, to: f * (i % 2 ? 0.72 : 1.32), vol: 0.6, k: 1.5 }); } return s.done({ level: -23, room: SMALL }); }, { takes: 3, drift: 0.05 }],
    ["heartbeat", "Heartbeat", 5, () => { const s = stage(0.75); thump(s, 0, 48, 1.3, 0.16); thump(s, 0.2, 42, 1, 0.2); return s.done({ level: -17, hp: 24 }); }],
    ["tick", "Clock tick", 5, () => stage(0.12).ring({ f: 1900, vol: 0.8, parts: WOOD }).noise({ dur: 0.006, hp: 3000, vol: 0.6 }).done({ level: -25 }), { drift: 0.02 }],
    ["whistle", "Whistle", 5, () => stage(0.75).tone({ dur: 0.2, f: 1250, to: 1900, a: 0.03, k: 0.5, vol: 0.7 }).tone({ at: 0.2, dur: 0.36, f: 1900, to: 1480, a: 0.02, k: 0.8, vol: 0.7, vib: [6, 25] }).noise({ dur: 0.55, bp: 1900, q: 6, vol: 0.2, k: 0.8 }).done({ level: -21, room: SMALL })],

    // ---------------- talking: very short and soft, many in a row ----------------
    ["talk", "Soft voice", 6, () => stage(0.075).tone({ dur: 0.06, f: 300, to: 285, shape: "tri", a: 0.008, k: 2.5, rel: 0.02, lp: 1700, vol: 0.8 }).tone({ dur: 0.05, f: 600, to: 570, a: 0.008, k: 3, vol: 0.2 }).done({ level: -25 })],
    ["talk_deep", "Deep voice", 6, () => stage(0.095).tone({ dur: 0.08, f: 128, to: 118, shape: "saw", a: 0.01, k: 2.2, rel: 0.025, lp: 900, vol: 0.8 }).tone({ dur: 0.07, f: 256, a: 0.01, k: 2.5, vol: 0.35 }).done({ level: -23 })],
    ["talk_small", "Small voice", 6, () => stage(0.06).tone({ dur: 0.045, f: 690, to: 760, a: 0.006, k: 2.5, rel: 0.015, vol: 0.7 }).tone({ dur: 0.04, f: 1380, to: 1500, a: 0.006, k: 4, vol: 0.12 }).done({ level: -27 })],
    ["talk_old", "Creaky voice", 6, () => stage(0.085).tone({ dur: 0.07, f: 205, to: 180, shape: "saw", a: 0.008, k: 2, rel: 0.02, bp: 780, q: 1.1, vib: [42, 90], vol: 0.9 }).done({ level: -25 })],
    ["talk_robot", "Robot", 6, () => stage(0.07).tone({ dur: 0.055, f: 220, shape: "pulse", a: 0.003, k: 1.2, rel: 0.012, fm: [2.01, 1.6, 0.05], lp: 2400, vol: 0.7 }).done({ level: -27 })],
    ["talk_monster", "Growly voice", 6, () => stage(0.11).tone({ dur: 0.095, f: 82, to: 70, shape: "saw", a: 0.012, k: 1.8, rel: 0.03, drive: 2, lp: 620, uni: [2, 24], vol: 0.9 }).noise({ dur: 0.08, a: 0.012, bp: 420, q: 1, vol: 0.25 }).done({ level: -22 })],
    ["talk_type", "Typewriter", 6, (n) => stage(0.07, n).ring({ f: 2300, vol: 0.5, parts: WOOD }).noise({ dur: 0.012, a: 0.001, hp: 2200, vol: 0.8 }).tone({ dur: 0.03, f: 190, to: 120, vol: 0.4 }).done({ level: -27 }), { takes: 3 }],
    ["talk_bubble", "Bubbles", 6, () => stage(0.07).tone({ dur: 0.055, f: 420, to: 900, a: 0.008, k: 2, rel: 0.015, vol: 0.8 }).done({ level: -26 })],
  ];

  const byKey = new Map(LIST.map((row) => [row[0], row]));
  return {
    GROUPS,
    CATALOG: LIST.map(([key, label, group]) => ({ key, label, group: GROUPS[group] })),
    has: (key) => byKey.has(key),
    options: (key) => (byKey.get(key) || [])[4] || {},
    /** Render one take of a sound: { l, r, rate }. */
    render: (key, take) => byKey.get(key)[3](101 + (take || 0) * 37),
  };
}
const SoundEffects = buildSoundEffects();
if (typeof window !== "undefined") window.SoundEffects = SoundEffects;
