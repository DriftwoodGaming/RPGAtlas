/* RPGAtlas — sound-songs.js
   The built-in music: 17 looping themes and 8 short jingles, written as sheet music in
   text and turned into a timed list of notes, and the list of recorded songs in
   audio/music. Nothing here makes sound; sfx.js plays it.

   How a song is written
     bar      length of a bar in sixteenths (16 = 4/4, 12 = 3/4 or 6/8)
     mix      the players: name: [instrument, volume, pan, room]
     parts    named sections. Each has `chords` ("Am7 | D7 G", bars split by |) and one
              line per player:
                "4c5 2d5 8e5 | …"   a melody: length in sixteenths, then the note. The length
                                    sticks until changed. r = rest, _ = hold the last note,
                                    , after a note = short, ^ = accent
                { arp: "0 1 2 1" }  chord tones by number, evenly spread over the bar;
                                    + stacks tones, . leaves the note ringing
                { bass: "R . 5 ." } root / third / fifth / octave of the chord
                { pad: 1 }          hold the chord, moving each voice as little as possible
                { stab: "x..x" }    strike the chord in a rhythm
                { hits: "x.o." }    drums: x normal, X loud, o soft
     form     the order of sections; the song loops back to section number `loop`.
              ["A", { flute: "horn" }] plays a section with the flute's line on the horn;
              { drums: 0 } leaves a player out; { flute: ["horn", -12] } also moves it.
   Bars that do not add up are caught by tests-unit/sound-songs.test.ts.
   GPL-3.0-or-later (see LICENSE). */
"use strict";

const SoundSongs = (() => {
  const S = {}; // looping themes
  const J = {}; // jingles

  // ======================= themes =======================
  S.title = { label: "Title: The Atlas Opens", bpm: 74, bar: 16, gain: 0.8,
    mix: { flute: ["flute", 0.8, 0.1, 0.5], horn: ["horn", 0.75, -0.3, 0.55], harp: ["harp", 0.55, 0.3, 0.45], str: ["strings", 0.5, 0, 0.5], low: ["cello", 0.5, 0.15, 0.3], timp: ["timpani", 0.5, 0, 0.5], bell: ["celesta", 0.3, -0.35, 0.6], air: ["swell", 0.6, 0, 0.3] },
    parts: {
      I: { chords: "Dadd9 | Gmaj7/D | Dadd9 | A7sus4", harp: { arp: "0 1 2 3 4 5 4 3 2 1 2 3 4 3 2 1", lo: 50 }, str: { pad: 1, lo: 57 }, low: { bass: "R" }, bell: "16r | 8r 8f#6 | 16r | 8r 8e6" },
      A: { chords: "D | A/C# | Bm7 | G | D/F# | G | Em7 | A7sus4 A",
        flute: "6d5 2e5 8f#5 | 6e5 2c#5 8a4 | 6d5 2e5 4f#5 4a5 | 8b5 4a5 4g5 | 6a5 2f#5 8d5 | 6g5 2f#5 4e5 4d5 | 6e5 2f#5 4g5 4b5 | 8a5 8e5",
        harp: { arp: "0 2 3 4 5 4 3 2", lo: 50 }, str: { pad: 1, lo: 57, v: 0.75 }, low: { bass: "R" } },
      B: { chords: "Bm | F#m7 | G | D | Em7 | F#m7 | G | A7sus4 A",
        horn: "4f#4 4b4 8d5 | 6c#5 2b4 8a4 | 4b4 2a4 2g4 8d4 | 12f#4 4a4 | 4g4 4b4 6e5 2d5 | 6c#5 2b4 4a4 4f#4 | 4g4 4a4 4b4 4d5 | 8e5 8c#5",
        harp: { arp: "0 1 2 3 4 3 2 1 0 1 2 3 4 3 2 1", lo: 50 }, str: { pad: 1, lo: 57 }, low: { bass: "R . . 5" }, bell: "16r | 16r | 8r 8d6 | 16r | 16r | 16r | 16r | 16r", air: { hits: "x...............", bars: ".......x" }, timp: { bass: "R . . . . . . .", bars: "x...x...", v: 0.6 } },
      C: { chords: "D | A/C# | Bm7 | G | D/F# | G | Em7 A7 | D",
        flute: "6d5 2e5 8f#5 | 6e5 2c#5 8a4 | 6d5 2e5 4f#5 4a5 | 8b5 4c#6 4d6 | 6a5 2f#5 8d5 | 6g5 2f#5 4e5 4d5 | 4e5 4g5 4f#5 4e5 | 16d5",
        horn: "16f#4 | 16e4 | 16f#4 | 16g4 | 16a4 | 16b4 | 8g4 8g4 | 16f#4",
        harp: { arp: "0 1 2 3 4 5 4 3 2 3 4 5 4 3 2 1", lo: 50 }, str: { pad: 1, lo: 57, v: 1.15 }, low: { bass: "R" }, timp: { bass: "R . . . . . 5 .", v: 0.7 } } },
    form: ["I", "A", ["A", { flute: ["horn", -12] }], "B", "C", "I"], loop: 1 };

  S.town = { label: "Town: Hearthside", bpm: 100, bar: 16, swing: 0.1, gain: 2.4,
    mix: { flute: ["flute", 0.75, 0.15, 0.35], lute: ["lute", 0.6, -0.25, 0.25], bass: ["bass", 0.65, 0, 0.1], str: ["strings", 0.28, 0, 0.45], shaker: ["shaker", 0.55, 0.4, 0.1], frame: ["frame", 0.3, 0, 0.2], bell: ["celesta", 0.3, 0.4, 0.45] },
    parts: {
      I: { chords: "G | Cmaj7 | G | D7", lute: { arp: "0 2 3 4 3 2 3 2", lo: 55 }, bass: { bass: "R . . 5" } },
      A: { chords: "G | Em7 | C | D7 | G/B | C | Am7 D7 | G",
        flute: "2r 2d5 2g5 2a5 4b5 2a5 2g5 | 4e5 2g5 2e5 4d5 4b4 | 2r 2c5 2e5 2g5 4a5 2g5 2e5 | 6f#5 2e5 8d5 | 2r 2d5 2g5 2a5 4b5 2c6 2b5 | 4a5 2g5 2e5 8g5 | 4c5 4e5 4d5 4f#5 | 12g5 4r",
        lute: { arp: "0 2 3 4 3 2 3 2", lo: 55 }, bass: { bass: "R . 5 . R . 5 ." }, shaker: { hits: "o.x.o.x.o.x.o.xo" }, frame: { hits: "x.......o......." } },
      B: { chords: "C | D | Bm7 | Em | Am7 | D7 | G | D7sus4 D7",
        flute: "4e5 2g5 2c6 4b5 4g5 | 4a5 2f#5 2a5 8d5 | 4d5 2f#5 2b5 4a5 4f#5 | 4g5 2f#5 2e5 8b4 | 4c5 2e5 2a5 4g5 4e5 | 4f#5 2e5 2f#5 4a5 4c6 | 6b5 2a5 4g5 4d5 | 8g5 8f#5",
        lute: { arp: "0 1 2 3 4 3 2 1", lo: 55 }, bass: { bass: "R . . . 5 . . ." }, str: { pad: 1, lo: 55 }, shaker: { hits: "o.x.o.x.o.x.o.x." }, frame: { hits: "x.....o.x......." }, bell: "8r 8g6 | 16r | 8r 8f#6 | 16r | 8r 8e6 | 16r | 8r 8d6 | 16r" } },
    form: ["I", "A", "A", "B", ["A", { flute: "oboe" }], "B", ["A", { shaker: 0, frame: 0, flute: ["celesta", 0] }]], loop: 1 };

  S.field = { label: "Field: The Open Road", bpm: 118, bar: 16, gain: 0.2,
    mix: { horn: ["horn", 0.85, -0.15, 0.45], fl: ["flute", 0.55, 0.3, 0.4], ost: ["lowstr", 0.42, 0.25, 0.25], str: ["strings", 0.42, 0, 0.45], bass: ["lowstr", 0.55, 0, 0.2], march: ["march", 0.42, 0.1, 0.25], kick: ["frame", 0.6, 0, 0.2], tamb: ["tamb", 0.5, 0.4, 0.15], harp: ["harp", 0.4, -0.4, 0.35], crash: ["crash", 0.55, 0.2, 0.3] },
    parts: {
      I: { chords: "D | C/D | D | A7sus4", ost: { arp: "0 2 1 2 0 2 1 2", lo: 57, st: 0.55 }, bass: { bass: "R . R . R . R ." }, march: { hits: "x.oox.o.x.oox.oo" }, str: { pad: 1, lo: 57 } },
      A: { chords: "D | D | C | G | D | Bm | G A | D",
        horn: "6d4 2a3 4d4 4e4 | 6f#4 2g4 4a4 4f#4 | 6g4 2e4 8c4 | 4b3 4d4 8g4 | 6f#4 2e4 4d4 4a4 | 8b4 4a4 4f#4 | 4g4 2a4 2b4 4a4 4e4 | 12d4 4a3",
        ost: { arp: "0 2 1 2 0 2 1 2", lo: 57, st: 0.55 }, bass: { bass: "R . R . R . 5 ." }, march: { hits: "x.o.x.o.x.o.x.oo" }, kick: { hits: "x.......x......." }, harp: { arp: "0 1 2 3 4 3 2 1", lo: 62 }, crash: { hits: "x...............", bars: "x......." } },
      B: { chords: "G | A | F#m | Bm | G | D/F# | Em7 | A",
        str: { pad: 1, lo: 57 }, fl: "4b5 2a5 2b5 8d6 | 4c#6 2b5 2a5 8e5 | 4a5 2f#5 2a5 8c#6 | 6b5 2a5 4f#5 4d5 | 4g5 2f#5 2g5 4b5 4d6 | 8a5 4f#5 4d5 | 4e5 4g5 4b5 4d6 | 8c#6 4a5 4e5",
        horn: "16d4 | 16c#4 | 16c#4 | 16d4 | 16d4 | 16d4 | 16g4 | 8a4 8c#5", bass: { bass: "R . . R . . R ." }, ost: { arp: "0 2 1 2 0 2 1 2", lo: 57, st: 0.55, v: 0.8 }, march: { hits: "o...x...o...x.oo" }, tamb: { hits: "....x.......x..." }, kick: { hits: "x.....x.x......." } } },
    form: ["I", "A", ["A", { horn: ["strings", 12], harp: 0 }], "B", ["A", { fl: 0 }], ["I", { march: 0 }]], loop: 1 };

  S.cave = { label: "Cave: Under Stone", bpm: 64, bar: 16, gain: -0.4,
    mix: { kal: ["kalimba", 0.6, -0.3, 0.75], hum: ["hum", 0.5, 0, 0.55], low: ["pad", 0.5, 0, 0.3], bell: ["bell", 0.35, 0.35, 0.8], drip: ["drip", 0.9, 0.6, 0.9], drip2: ["drip", 0.5, -0.7, 1], oc: ["ocarina", 0.45, 0.1, 0.75], taiko: ["taiko", 0.25, 0, 0.7] },
    parts: {
      A: { chords: "Em9 | Cmaj7 | Am9 | Bm7 | Em9 | Fmaj7 | Am6 | B7sus4", kal: { arp: "0 . 2 . 3 1 . . 4 . 2 . . 3 . .|. . 1 . 3 . 4 . . 2 . . 5 . . .", lo: 59 }, hum: { pad: 1, lo: 50 }, low: { bass: "R", oct: -12 }, drip: { hits: "..........x.....|....o..........." }, drip2: { hits: "...............o|................|......x........." }, bell: "16r | 16r | 12r 4e5 | 16r | 16r | 16r | 8r 8c5 | 16r" },
      B: { chords: "Em9 | Cmaj7 | Am9 | Bm7 | Em9 | Fmaj7 | Am6 | B7sus4 B7", oc: "8r 8b4 | 6e5 2d5 8b4 | 8r 4c5 4b4 | 12a4 4r | 8r 4g5 4f#5 | 6e5 2c5 8a4 | 4f#4 4a4 8c5 | 8b4 8r", kal: { arp: "0 . 2 . . 3 . . 4 . . . 2 . . .", lo: 59, v: 0.8 }, hum: { pad: 1, lo: 50 }, low: { bass: "R", oct: -12 }, drip: { hits: "................|..x............." }, taiko: { hits: "x...............|................" } } },
    form: ["A", "B", ["A", { bell: 0 }], ["B", { oc: ["cello", -12] }]], loop: 0 };

  S.battle = { label: "Battle: Steel and Spark", bpm: 152, bar: 16, gain: -0.1,
    mix: { lead: ["brass", 0.72, -0.12, 0.3], top: ["strings", 0.55, 0.1, 0.35], ost: ["lowstr", 0.6, -0.3, 0.15], ost2: ["lowstr", 0.42, 0.35, 0.15], bass: ["lowstr", 0.75, 0, 0.1], stab: ["brass", 0.42, 0.25, 0.3], kick: ["kick", 0.65, 0, 0.05], snare: ["snare", 0.62, 0.05, 0.18], hat: ["hat", 0.6, 0.35, 0.05], tom: ["tom", 0.7, -0.25, 0.2], crash: ["crash", 0.7, 0.2, 0.25], timp: ["timpani", 0.5, 0, 0.3] },
    parts: {
      I: { chords: "Am | Am | F | E", ost: { arp: "0 0 2 0 3 0 2 1 0 0 2 0 3 2 1 2", lo: 57, st: 0.5 }, bass: { bass: "R R . R R . R R" }, timp: { bass: "R . . . R . 5 5" }, stab: { stab: "x...............|................|x...............|x.....x...x.x.x.", lo: 60 }, tom: { hits: "x..x..x.x..x..x.|x..x..x.x.x.xxxx" }, crash: { hits: "x...............", bars: "x..." } },
      A: { chords: "Am | Am | F | G | Am | C | Dm | E",
        lead: "6a4 2b4 4c5 4e5 | 6d5 2c5 8a4 | 6a4 2c5 4f5 4a5 | 6g5 2f5 4d5 4b4 | 6c5 2d5 4e5 4a5 | 6g5 2e5 8c5 | 4f5 4a5 4f5 4d5 | 4e5 2f5 2e5 8g#5",
        ost: { arp: "0 0 2 0 3 0 2 1 0 0 2 0 3 2 1 2", lo: 57, st: 0.5 }, bass: { bass: "R R . R R . R R" }, kick: { hits: "x.....x.x......." }, snare: { hits: "....x.......x...|....x.......x..o" }, hat: { hits: "x.o.x.o.x.o.x.o." }, crash: { hits: "x...............", bars: "x......." } },
      B: { chords: "F | G | Em | Am | F | G | Am | E7",
        top: "8c6 4a5 4f5 | 8b5 4g5 4d5 | 8b5 4g5 4e5 | 12a5 4e5 | 4f5 4a5 4c6 4f6 | 8d6 4b5 4g5 | 8c6 4b5 4a5 | 8g#5 8b5",
        lead: "16f4 | 16g4 | 16g4 | 16a4 | 16a4 | 16b4 | 16c5 | 8b4 8d5", ost: { arp: "0 1 2 3 2 1 0 1 2 3 4 3 2 1 2 1", lo: 57, st: 0.5 }, bass: { bass: "R . R . R . 5 ." }, kick: { hits: "x.......x.x....." }, snare: { hits: "........x......." }, hat: { hits: "x...x...x...x..." }, tom: { hits: "................|................|................|..........x.x.xx" }, crash: { hits: "x...............", bars: "x...x..." } },
      C: { chords: "Am | G | F | E | Am | G | F | E", stab: { stab: "x..x..x...x.x...|x..x..x.........", lo: 60 }, ost: { arp: "0 0 3 0 0 2 0 0 3 0 0 2 0 3 2 1", lo: 57, st: 0.45 }, ost2: { arp: "3 2 3 4 3 2 3 4 3 2 3 4 5 4 3 2", lo: 57, st: 0.45 }, bass: { bass: "R R R R R R R R" }, kick: { hits: "x..x..x.x.x....." }, snare: { hits: "....x.......x...|....x.......xoxx" }, hat: { hits: "x.x.x.x.x.x.x.x." }, tom: { hits: "................|................|................|x.x.x.x.xxxxxxxx" }, timp: { bass: "R . . . . . . ." }, crash: { hits: "x...............", bars: "x...x..." } } },
    form: ["I", "A", ["A", { lead: ["strings", 12] }], "B", "C", "A", "B", "I"], loop: 1 };

  S.boss = { label: "Boss: The Shattered Crown", bpm: 164, bar: 16, gain: 0.3,
    mix: { lead: ["brass", 0.75, -0.15, 0.3], choir: ["choir", 0.6, 0.1, 0.45], ost: ["lowstr", 0.62, 0.25, 0.12], bass: ["lowstr", 0.6, 0, 0.1], org: ["organ", 0.3, -0.2, 0.4], taiko: ["taiko", 0.4, 0, 0.2], kick: ["kick", 0.55, 0, 0.05], snare: ["snare", 0.6, 0.05, 0.2], hat: ["hat", 0.5, 0.4, 0.05], tom: ["tom", 0.7, -0.3, 0.2], crash: ["crash", 0.75, 0.2, 0.25], bell: ["bell", 0.5, 0, 0.6] },
    parts: {
      I: { chords: "Cm | Cm | Ab | G", bass: "2c3, 2c3, 2eb3, 2c3, 2f#3, 2f3, 2eb3, 2g2, | 2c3, 2c3, 2eb3, 2c3, 2g3, 2f#3, 2f3, 2eb3, | 2ab2, 2ab2, 2c3, 2ab2, 2eb3, 2d3, 2c3, 2ab2, | 2g2, 2g2, 2b2, 2g2, 2d3, 2f3, 2d3, 2b2,", taiko: { hits: "X..x..x.X..x..x.|X..x..x.X.x.xxxx" }, bell: "16c4 | 16r | 16ab3 | 16g3", org: { pad: 1, lo: 55 }, crash: { hits: "x...............", bars: "x..." } },
      A: { chords: "Cm | Cm | Ab | G | Cm | Fm | Db | G",
        lead: "8c5 4eb5 4d5 | 4c5 4g4 8c5 | 8eb5 4f5 4eb5 | 8d5 8b4 | 8g5 4f5 4eb5 | 4f5 4ab5 8c6 | 8ab5 4f5 4db5 | 8d5 4g5 4b5",
        ost: { arp: "0 2 1 2 3 2 1 2 0 2 1 2 3 2 1 2", lo: 60, st: 0.45 }, bass: { bass: "R R . R R . R R" }, kick: { hits: "x.x...x.x.x...x." }, snare: { hits: "....x.......x..." }, hat: { hits: "x.x.x.x.x.x.x.x." }, taiko: { hits: "X.......x......." }, crash: { hits: "x...............", bars: "x......." } },
      B: { chords: "Fm | Cm/Eb | Dm7b5 | G | Ab | Bb | Cm | G",
        choir: "6c5 2bb4 8ab4 | 6g4 2f4 8eb4 | 4d4 4f4 4ab4 4c5 | 12b4 4g4 | 8c5 4eb5 4c5 | 8d5 4bb4 4f4 | 8eb5 4d5 4c5 | 8b4 8d5",
        org: { pad: 1, lo: 55 }, bass: { bass: "R . . R . . R ." }, ost: { arp: "0 1 2 3 4 3 2 1 0 1 2 3 4 3 2 1", lo: 60, st: 0.45, v: 0.8 }, taiko: { hits: "X.....x...x.....|X.....x...x.x.x." }, tom: { hits: "................|............x.xx" }, crash: { hits: "x...............", bars: "x...x..." } } },
    form: ["I", "A", ["A", { lead: ["strings", 12] }], "B", "I", "B", "A"], loop: 1 };

  S.gameover = { label: "Game over: Last Light", bpm: 58, bar: 16, gain: 2.5,
    mix: { pno: ["piano", 0.75, -0.1, 0.45], left: ["piano", 0.42, 0.1, 0.4], str: ["strings", 0.32, 0, 0.6], vc: ["cello", 0.55, 0.2, 0.5] },
    parts: {
      A: { chords: "Dm | Bb | Gm | A7 | Dm | F/C | Gm | A7sus4 A7", pno: "6a4 2d5 8f5 | 6d5 2f5 8bb4 | 6bb4 2d5 8g5 | 8e5 8c#5 | 6a5 2g5 8f5 | 8c5 4f5 4a5 | 6bb5 2a5 8g5 | 8d5 8c#5", left: { arp: "0 2 3 4 3 2 3 2", lo: 45 }, str: { pad: 1, lo: 53 } },
      B: { chords: "Bb | F/A | Gm7 | Dm | Bb | C | Gm6 | A7", vc: "8f4 4d4 4bb3 | 8c4 8a3 | 4bb3 4d4 8f4 | 12e4 4d4 | 8d4 4f4 4bb4 | 8g4 8e4 | 8e4 4d4 4bb3 | 16c#4", left: { arp: "0 1 2 3 4 3 2 1", lo: 45 }, str: { pad: 1, lo: 53, v: 1.2 } } },
    form: ["A", "B"], loop: 0 };

  S.castle = { label: "Castle: Marble Halls", bpm: 88, bar: 16, gain: 2.5,
    mix: { ob: ["oboe", 0.6, 0.15, 0.45], cem: ["harpsi", 0.5, -0.25, 0.35], str: ["strings", 0.42, 0, 0.5], vc: ["cello", 0.5, 0.2, 0.3], tr: ["brass", 0.4, -0.1, 0.5], timp: ["timpani", 0.4, 0, 0.5] },
    parts: {
      A: { chords: "Dm | Gm | C7 | F | Bb | Em7b5 | A7 | Dm",
        ob: "4d5 2e5 2f5 4a5 4f5 | 6g5 2a5 8bb5 | 4e5 2f5 2g5 4bb5 4g5 | 6a5 2g5 8f5 | 4d5 2f5 2bb5 4a5 4f5 | 4g5 2f5 2e5 4bb5 4g5 | 4e5 2f5 2g5 4c#5 4e5 | 12d5 4r",
        cem: { arp: "0 1 2 3 2 1 2 3 0 1 2 3 2 1 2 1", lo: 57 }, vc: { bass: "R . 5 . R . 3 ." }, str: { pad: 1, lo: 55, v: 0.7 } },
      B: { chords: "F | C/E | Dm | Am | Bb | F/A | Gm7 | A7sus4 A7",
        tr: "6c5 2bb4 4a4 4f4 | 6g4 2a4 8g4 | 4f4 2e4 2f4 4a4 4d5 | 6c5 2a4 8e4 | 4d4 4f4 6bb4 2a4 | 6a4 2g4 8f4 | 4bb4 2a4 2g4 4f4 4d4 | 8d4 8c#4",
        str: { pad: 1, lo: 57 }, cem: { arp: "0+2 . 1 . 3 . 1 . 0+2 . 1 . 3 . 1 .", lo: 57 }, vc: { bass: "R . . . 5 . . ." }, timp: { bass: "R . . . R . R R", bars: "x...x..." } } },
    form: ["A", ["A", { ob: "strings", str: 0 }], "B", "A", ["B", { tr: ["flute", 12], timp: 0 }]], loop: 0 };

  S.temple = { label: "Temple: Vaulted Light", bpm: 60, bar: 16, gain: 0.7,
    mix: { choir: ["choir", 0.6, 0, 0.7], org: ["organ", 0.35, 0, 0.6], ped: ["organ", 0.35, 0, 0.4], bell: ["bell", 0.32, 0.3, 0.8], harp: ["harp", 0.35, -0.35, 0.6] },
    parts: {
      A: { chords: "Dm | C | G/B | Am | F | C | G | Dsus4 D", choir: "8d5 8f5 | 8e5 8g5 | 8d5 4b4 4d5 | 16c5 | 8a5 4g5 4f5 | 8g5 8e5 | 4d5 4e5 4f5 4g5 | 8g5 8f#5", org: { pad: 1, lo: 53 }, ped: { bass: "R", oct: -12 }, bell: "16d5 | 16r | 16r | 16r | 16r | 8r 8c5 | 16r | 16r" },
      B: { chords: "Bb | F/A | Gm | Dm | Bb | C | Dm | Asus4 A", harp: { arp: "0 1 2 3 4 5 4 3 2 3 4 3 2 1 2 1", lo: 53 }, org: { pad: 1, lo: 53, v: 0.8 }, ped: { bass: "R", oct: -12 }, choir: "16f4 | 16f4 | 16g4 | 8f4 8e4 | 16f4 | 16g4 | 8a4 8f4 | 8e4 8c#4", bell: "8r 8f5 | 16r | 16r | 8r 8d5 | 16r | 16r | 16r | 8r 8a4" } },
    form: ["A", "B"], loop: 0 };

  S.forest = { label: "Forest: Moss and Fern", bpm: 84, bar: 16, gain: 1.2,
    mix: { oc: ["ocarina", 0.6, 0.1, 0.55], mar: ["marimba", 0.55, -0.3, 0.35], kal: ["kalimba", 0.35, 0.4, 0.5], pad: ["pad", 0.4, 0, 0.5], bass: ["bass", 0.6, 0, 0.1], frame: ["frame", 0.3, 0, 0.3], shaker: ["shaker", 0.4, 0.5, 0.2], cl: ["clarinet", 0.5, -0.1, 0.45] },
    parts: {
      I: { chords: "Em7 | A | Em7 | A", mar: { arp: "0 2 3 1 2 4 3 2 0 2 3 1 2 4 3 1", lo: 55 }, pad: { pad: 1, lo: 52 }, bass: { bass: "R . . . . . 5 ." } },
      A: { chords: "Em7 | A | Em7 | D | G | A | C | Bm7", oc: "6b4 2d5 8e5 | 4e5 2c#5 2e5 8a4 | 6g5 2f#5 4e5 4d5 | 8f#5 8a4 | 4d5 4g5 4b5 4a5 | 6a5 2g5 4e5 4c#5 | 4e5 4g5 6e5 2d5 | 6d5 2b4 8b4", mar: { arp: "0 2 3 1 2 4 3 2 0 2 3 1 2 4 3 1", lo: 55 }, pad: { pad: 1, lo: 52 }, bass: { bass: "R . . . 5 . R ." }, frame: { hits: "x.....o...o....." }, shaker: { hits: "..o...o...o...oo" } },
      B: { chords: "C | D | Bm7 | Em7 | C | D | Em7 | Em7", cl: "8e4 4g4 4c5 | 8a4 4f#4 4d4 | 8f#4 4a4 4d5 | 12b4 4g4 | 4c5 4b4 4g4 4e4 | 4f#4 4a4 8d5 | 16e5 | 8_ 8r", kal: { arp: "0 . 2 . 4 . 3 . 5 . 3 . 4 . 2 .", lo: 59 }, pad: { pad: 1, lo: 52 }, bass: { bass: "R . . 5 . . R ." }, frame: { hits: "x.......o......." } } },
    form: ["I", "A", ["A", { oc: ["flute", 0], kal: 0 }], "B", "I", "A"], loop: 1 };

  S.desert = { label: "Desert: Amber Dunes", bpm: 96, bar: 16, gain: 0.6,
    mix: { ob: ["oboe", 0.62, 0.1, 0.45], lute: ["lute", 0.6, -0.25, 0.25], bass: ["bass", 0.6, 0, 0.1], str: ["strings", 0.32, 0, 0.5], frame: ["frame", 0.65, 0, 0.2], slap: ["slap", 0.42, 0.15, 0.25], tamb: ["tamb", 0.45, 0.4, 0.2] },
    parts: {
      I: { chords: "D | D | Eb | D", lute: "4d4 2eb4 2f#4 2g4 2f#4 2eb4 2d4 | 4a4 2g4 2f#4 4eb4 4d4 | 4g4 2bb4 2a4 2g4 2f#4 2eb4 2g4 | 4f#4 2eb4 2f#4 8d4", bass: { bass: "R . . R . . 5 ." }, frame: { hits: "x..x..x.x..x..x." } },
      A: { chords: "D | Eb | D | Cm | D | Gm | Eb | D", ob: "6d5 2eb5 4f#5 4g5 | 4g5 2bb5 2a5 8g5 | 2f#5 2g5 2f#5 2eb5 8d5 | 4eb5 2d5 2c5 8g4 | 6a5 2bb5 4a5 2g5 2f#5 | 6g5 2a5 4bb5 4d6 | 4c6 2bb5 2a5 4g5 4eb5 | 2f#5 2eb5 12d5", lute: { arp: "0 . 2 1 . 2 0 . 2 1 . 2 0 2 1 2", lo: 55 }, bass: { bass: "R . . R . . 5 ." }, frame: { hits: "x..o..x.x...o..." }, slap: { hits: "....x..x....x.x." }, tamb: { hits: "x.o.x.o.x.o.x.oo" } },
      B: { chords: "Gm | Cm | D | D | Gm | Cm | Eb | D", str: { pad: 1, lo: 55 }, lute: "2g4 2a4 2bb4 2d5 4c5 2bb4 2a4 | 2g4 2eb4 2g4 2c5 8bb4 | 2a4 2bb4 2a4 2g4 4f#4 4a4 | 12d4 4r | 2g4 2a4 2bb4 2d5 4g5 2f5 2eb5 | 2d5 2c5 2bb4 2c5 8g4 | 2bb4 2a4 2g4 2f#4 4eb4 4g4 | 4f#4 4eb4 8d4", bass: { bass: "R . . . R . 5 ." }, frame: { hits: "x.....x...x....." }, slap: { hits: "....o.......x..." } } },
    form: ["I", "A", ["A", { ob: ["strings", 0] }], "B", ["I", { lute: ["oboe", 12] }]], loop: 1 };

  S.snow = { label: "Snow: First Frost", bpm: 92, bar: 12, gain: 2.1,
    mix: { box: ["musicbox", 0.6, 0.15, 0.55], cel: ["celesta", 0.35, -0.35, 0.5], str: ["strings", 0.38, 0, 0.6], vc: ["cello", 0.42, 0.2, 0.4], sleigh: ["sleigh", 0.5, 0.4, 0.3], tri: ["triangle", 0.6, -0.4, 0.5] },
    parts: {
      A: { chords: "A | Amaj7 | B/A | E | F#m7 | Dmaj7 | Bm7 | E7sus4 E", box: "4e5 4a5 4c#6 | 8b5 4g#5 | 4f#5 4b5 4d#6 | 12b5 | 4a5 4c#6 4e6 | 8c#6 4a5 | 4b5 4a5 4f#5 | 6a5 6g#5", cel: { arp: "0 1 2 3 2 1", lo: 64 }, str: { pad: 1, lo: 57 }, vc: { bass: "R" }, tri: { hits: "x...........", bars: "x......." } },
      B: { chords: "F#m | C#m | D | A | Bm7 | C#m7 | Dmaj7 | Esus4 E", vc: "8f#4 4a4 | 8g#4 4e4 | 4f#4 4a4 4d5 | 12c#5 | 8b4 4d5 | 4c#5 4b4 4g#4 | 8a4 4f#4 | 6a4 6g#4", box: { arp: "0 2 3 4 3 2", lo: 69, v: 0.7 }, str: { pad: 1, lo: 57 }, sleigh: { hits: "x...o...o..." } } },
    form: ["A", ["A", { box: ["flute", 0], cel: "musicbox" }], "B", ["A", { tri: 0 }]], loop: 0 };

  S.tavern = { label: "Tavern: The Merry Mug", bpm: 174, bar: 12, gain: 1.0,
    mix: { fid: ["fiddle", 0.6, 0.15, 0.25], lute: ["lute", 0.58, -0.3, 0.15], bass: ["bass", 0.68, 0, 0.08], reed: ["reed", 0.4, -0.1, 0.2], tamb: ["tamb", 0.55, 0.35, 0.12], frame: ["frame", 0.55, 0, 0.12], slap: ["slap", 0.28, 0.1, 0.15] },
    parts: {
      I: { chords: "D | G | D | A", lute: { stab: "x...x.x...x.", lo: 55 }, bass: { bass: "R . 5 ." }, frame: { hits: "x.....x....." } },
      A: { chords: "D | G | D | A | D | G | A | D", fid: "2a5 2f#5 2d5 2f#5 2a5 2d6 | 2b5 2g5 2d5 4b5 2a5 | 2a5 2f#5 2d5 2f#5 2e5 2d5 | 6e5 4e5 2f#5 | 2a5 2f#5 2d5 2f#5 2a5 2d6 | 2b5 2c#6 2d6 4b5 2g5 | 2a5 2g5 2f#5 2e5 2f#5 2g5 | 6d5 4d5 2r", lute: { stab: "x...x.x...x.", lo: 55 }, bass: { bass: "R . 5 ." }, frame: { hits: "x.....x..o.." }, tamb: { hits: "x.o.x.x.o.x." } },
      B: { chords: "Bm | G | D | A | Bm | G | A | D", fid: "4f#5 2b5 4b5 2c#6 | 4d6 2b5 6g5 | 4a5 2f#5 4d5 2f#5 | 6e5 4c#5 2e5 | 4f#5 2b5 4b5 2c#6 | 4d6 2e6 4d6 2b5 | 2a5 2b5 2a5 2g5 2e5 2c#5 | 6d5 6d5", reed: { pad: 1, lo: 57 }, lute: { arp: "0 1 2 3 2 1", lo: 55 }, bass: { bass: "R . 5 ." }, frame: { hits: "x...o.x...o." }, slap: { hits: "......x....." }, tamb: { hits: "x.o.o.x.o.o." } } },
    form: ["I", "A", "A", "B", "B", ["A", { fid: ["flute", 0] }], ["B", { fid: "reed", reed: 0 }]], loop: 1 };

  S.sea = { label: "Sea: Fair Winds", bpm: 134, bar: 12, gain: 1.7,
    mix: { reed: ["reed", 0.6, -0.12, 0.3], fid: ["fiddle", 0.5, 0.25, 0.35], guit: ["guitar", 0.6, 0.25, 0.2], bass: ["bass", 0.65, 0, 0.08], str: ["strings", 0.38, 0, 0.5], frame: ["frame", 0.5, 0, 0.15], tamb: ["tamb", 0.4, 0.4, 0.15], horn: ["horn", 0.5, -0.3, 0.45] },
    parts: {
      I: { chords: "G | D/F# | Em | C", guit: { arp: "0 2 3 4 3 2", lo: 52 }, bass: { bass: "R" } },
      A: { chords: "G | D/F# | Em | C | G/B | C | D | G", reed: "8d5 4g5 | 8a5 4f#5 | 4g5 4b5 4g5 | 12e5 | 4d5 4g5 4b5 | 8c6 4a5 | 4b5 4a5 4f#5 | 12g5", guit: { arp: "0 2 3 4 3 2", lo: 52 }, bass: { bass: "R . 5" }, frame: { hits: "x...o...o..." }, tamb: { hits: "....x...x..." } },
      B: { chords: "Em | Bm | C | G | Am | G/B | C | D", fid: "8b5 4e6 | 8d6 4b5 | 4c6 4b5 4a5 | 12b5 | 4a5 4c6 4e6 | 8d6 4b5 | 4c6 4b5 4g5 | 12a5", horn: "12g4 | 12f#4 | 12e4 | 12d4 | 12e4 | 12g4 | 12g4 | 6f#4 6a4", str: { pad: 1, lo: 55 }, guit: { arp: "0 1 2 3 2 1", lo: 52 }, bass: { bass: "R . 5" }, frame: { hits: "x.....o.o..." } } },
    form: ["I", "A", ["A", { reed: "fiddle" }], "B", ["A", { reed: ["flute", 0] }], "B"], loop: 1 };

  S.night = { label: "Night: Lantern Lullaby", bpm: 74, bar: 12, gain: 3.7,
    mix: { pno: ["piano", 0.65, -0.05, 0.4], left: ["piano", 0.36, 0.1, 0.35], box: ["musicbox", 0.35, 0.3, 0.55], str: ["strings", 0.26, 0, 0.6], fl: ["flute", 0.4, 0.1, 0.55] },
    parts: {
      A: { chords: "F | C/E | Dm | Bb | F/A | Gm7 | C7 | F", pno: "8a4 4c5 | 8g4 4c5 | 4f5 4e5 4d5 | 12d5 | 8c5 4f5 | 4d5 4c5 4bb4 | 8bb4 4g4 | 12a4", left: { arp: "0 2 3 4 3 2", lo: 45 }, str: { pad: 1, lo: 53, v: 0.7 } },
      B: { chords: "Dm | Am | Bb | F | Gm7 | F/A | Bb | C7", pno: "8f5 4d5 | 8e5 4c5 | 4d5 4f5 4bb5 | 12a5 | 8g5 4f5 | 8c5 4f5 | 4d5 4c5 4bb4 | 8g4 4c5", left: { arp: "0 1 2 3 2 1", lo: 45 }, str: { pad: 1, lo: 53 }, box: "12r | 12r | 12r | 4r 4c6 4f6 | 12r | 12r | 12r | 4r 4e6 4g6" } },
    form: ["A", ["A", { pno: "musicbox" }], "B", ["A", { pno: "flute" }], "B"], loop: 0 };

  S.mystery = { label: "Mystery: Tiptoe", bpm: 104, bar: 16, swing: 0.12, gain: 3.8,
    mix: { cl: ["clarinet", 0.6, 0.1, 0.35], pz: ["pizz", 0.65, -0.25, 0.3], bass: ["bass", 0.62, 0, 0.12], cel: ["celesta", 0.35, 0.35, 0.5], str: ["strings", 0.22, 0, 0.5], brush: ["brush", 0.5, 0.2, 0.15], rim: ["rim", 0.25, -0.35, 0.35] },
    parts: {
      A: { chords: "Cm | Cm | Ab | G7 | Cm | Fm | D7 | G7", cl: "2g4, 2c5, 2r 2eb5, 2r 2d5, 4r | 2c5, 2b4, 2c5, 2r 8g4 | 2ab4, 2r 2c5, 2r 2eb5, 2r 2f5, 2r | 2d5, 2c#5, 2d5, 2r 8b4 | 2g5, 2r 2eb5, 2r 2c5, 2r 2g5, 2r | 2ab5, 2g5, 2f5, 2r 8c5 | 2f#5, 2r 2a5, 2r 2c6, 2r 2a5, 2r | 4g5 4f5 8b4", pz: { stab: "....x.......x...|....x.......x.x.", lo: 58 }, bass: { bass: "R . 5 . R . 5 ." }, brush: { hits: "x...x.o.x...x.o." }, rim: { hits: "......x.......x." } },
      B: { chords: "Ab | Eb/G | Fm | Cm | Db | Cm | D7 | G7", cel: { arp: "0 2 3 4 3 2 3 1", lo: 63 }, str: { pad: 1, lo: 55 }, cl: "8c5 4eb5 4ab5 | 8g5 8bb4 | 4ab4 4c5 8f5 | 12eb5 4c5 | 8f5 4ab5 4f5 | 8eb5 8g4 | 4f#4 4a4 4c5 4eb5 | 8d5 4b4 4r", bass: { bass: "R . . . 5 . . ." }, brush: { hits: "x...o...x...o..." } } },
    form: ["A", ["A", { cl: ["pizz", 0], pz: 0 }], "B", "A"], loop: 0 };

  S.sorrow = { label: "Sorrow: Letters Unsent", bpm: 62, bar: 16, gain: 3.7,
    mix: { pno: ["piano", 0.65, -0.1, 0.4], left: ["piano", 0.4, 0.1, 0.35], vc: ["cello", 0.65, 0.15, 0.45], str: ["strings", 0.3, 0, 0.6] },
    parts: {
      A: { chords: "Am | Em/G | F | C/E | Dm7 | Am/C | Bm7b5 | E7", pno: "8e5 4c5 4a4 | 8g5 4e5 4b4 | 8f5 4e5 4c5 | 8e5 8g4 | 4a4 4d5 4f5 4a5 | 8e5 8c5 | 4d5 4c5 4b4 4a4 | 8g#4 8b4", left: { arp: "0 2 3 4 3 2 3 2", lo: 45 } },
      B: { chords: "F | G | Em7 | Am | Dm7 | G | Am | E7sus4 E7", vc: "8a4 4f4 4c4 | 8b4 4g4 4d4 | 4g4 4b4 8d5 | 12c5 4a4 | 8f4 4a4 4d5 | 8b4 4a4 4g4 | 8a4 4e4 4c4 | 8a4 8g#4", left: { arp: "0 1 2 3 4 3 2 1", lo: 45 }, str: { pad: 1, lo: 55 } } },
    form: ["A", ["A", { pno: ["cello", -12] }], "B", ["A", { left: ["harp", 0] }], "B"], loop: 0 };

  // ======================= jingles =======================
  J.victory = { label: "Victory!", bpm: 150, bar: 16, gain: 1.5,
    mix: { tr: ["brass", 0.8, -0.1, 0.35], hn: ["horn", 0.6, 0.25, 0.35], str: ["strings", 0.45, 0, 0.4], bass: ["lowstr", 0.6, 0, 0.15], sn: ["march", 0.6, 0.1, 0.2], timp: ["timpani", 0.6, 0, 0.35], cr: ["crash", 0.7, 0.2, 0.3], gl: ["celesta", 0.4, 0.3, 0.45] },
    parts: { A: { chords: "C | F G | C | C", tr: "2g4, 2c5, 2e5, 4g5 2e5, 4g5 | 4a5 2a5, 2c6 4b5 4d6 | 16c6 | 12_ 4r", hn: "2e4, 2g4, 2c5, 4e5 2c5, 4e5 | 4f5 2f5, 2a5 4g5 4g5 | 16g5 | 12_ 4r", str: "16r | 16r | 16e5 | 12_ 4r", bass: { bass: "R . R . R . R R", bars: "xxx." }, sn: { hits: "x.x.x.oox.x.oooo|x.xox.x.xxxxxxxx|x...............|................" }, timp: { bass: "R . . . R . R R", bars: "xxx." }, cr: { hits: "x...............", bars: "x.x." }, gl: "16r | 16r | 2c6 2e6 2g6 2c7 8r | 16r" } }, form: ["A"] };
  J.gameover = { label: "Game over", bpm: 72, bar: 16, gain: 3.4,
    mix: { pno: ["piano", 0.75, 0, 0.5], vc: ["cello", 0.6, 0.15, 0.5], str: ["strings", 0.4, 0, 0.6], bell: ["bell", 0.4, 0, 0.7], tk: ["taiko", 0.4, 0, 0.6] },
    parts: { A: { chords: "Dm A7 | Dm", pno: "4a4 4f4 4e4 4c#4 | 12d4 4r", vc: "8f3 8e3 | 12d3 4r", str: { pad: 1, lo: 50 }, bell: "16r | 16d4", tk: { hits: "X...............|X..............." } } }, form: ["A"] };
  J.inn = { label: "Good night's rest", bpm: 104, bar: 12, gain: 4.1,
    mix: { box: ["musicbox", 0.7, 0.15, 0.5], harp: ["harp", 0.5, -0.25, 0.4], str: ["strings", 0.28, 0, 0.6] },
    parts: { A: { chords: "F | Bb/F | C7 | F", box: "4c5 4f5 4a5 | 4bb5 4a5 4f5 | 4g5 4e5 4c5 | 12f5", harp: { arp: "0 1 2 3 2 1|0 1 2 3 2 1|0 1 2 3 2 1|0 1 2 3 4 5", lo: 53 }, str: { pad: 1, lo: 53 } } }, form: ["A"] };
  J.quest = { label: "Quest complete", bpm: 132, bar: 16, gain: 3.1,
    mix: { fl: ["flute", 0.6, 0.15, 0.35], hn: ["horn", 0.6, -0.2, 0.4], harp: ["harp", 0.5, 0.3, 0.35], str: ["strings", 0.4, 0, 0.5], cr: ["triangle", 0.7, 0.2, 0.4] },
    parts: { A: { chords: "D | G A | D", fl: "2a4 2d5 2f#5 2a5 4b5 4c#6 | 6d6 2b5 4c#6 4e6 | 16d6", hn: "8f#4 8a4 | 8b4 8c#5 | 16a4", harp: { arp: "0 1 2 3 4 3 2 1|0 1 2 3 4 5 6 7|0 2 4 6 . . . .", lo: 50 }, str: { pad: 1, lo: 57 }, cr: { hits: "................|................|x..............." } } }, form: ["A"] };
  J.keyitem = { label: "Special item", bpm: 126, bar: 16, gain: 3.0,
    mix: { cel: ["celesta", 0.7, 0.1, 0.45], harp: ["harp", 0.55, -0.25, 0.4], str: ["strings", 0.42, 0, 0.5], hn: ["horn", 0.45, 0.2, 0.4], cr: ["triangle", 0.7, 0.3, 0.4] },
    parts: { A: { chords: "F G | C", cel: "2c5 2f5 2a5 2c6 2d6 2b5 2d6 2g6 | 16e6", harp: { arp: "0 1 2 3 4 5 6 7|0 2 4 6 . . . .", lo: 53 }, str: { pad: 1, lo: 57 }, hn: "8a4 8b4 | 16c5", cr: { hits: "................|x..............." } } }, form: ["A"] };
  J.fanfare = { label: "Royal fanfare", bpm: 112, bar: 16, gain: 0.5,
    mix: { tr: ["brass", 0.8, -0.1, 0.45], tr2: ["brass", 0.6, 0.25, 0.45], hn: ["horn", 0.6, 0, 0.45], sn: ["march", 0.6, 0.1, 0.25], timp: ["timpani", 0.6, 0, 0.4], cr: ["crash", 0.6, 0.2, 0.3] },
    parts: { A: { chords: "Bb | Eb F | Bb", tr: "4f4 2f4, 2f4, 4bb4 4d5 | 6eb5 2d5 4c5 4a4 | 16bb4", tr2: "4d4 2d4, 2d4, 4f4 4bb4 | 6g4 2g4 4a4 4f4 | 16f4", hn: "8bb3 8bb3 | 8eb4 8c4 | 16d4", sn: { hits: "x.xxx.xxx.xxxxxx|x.xxx.xxxxxxxxxx|x..............." }, timp: { bass: "R . . . R . R R|R . . . R . R R|R . . . . . . ." }, cr: { hits: "................|................|x..............." } } }, form: ["A"] };
  J.discovery = { label: "Something hidden", bpm: 96, bar: 16, gain: 2.7,
    mix: { cel: ["celesta", 0.65, 0.2, 0.6], harp: ["harp", 0.5, -0.3, 0.5], hum: ["hum", 0.5, 0, 0.6], bell: ["bell", 0.35, 0, 0.7] },
    parts: { A: { chords: "Caug | E", cel: "1c5 1e5 1g#5 1c6 1e6 1g#6 2r 1d5 1f#5 1a#5 1d6 1f#6 1a#6 2r | 16g#6", harp: { arp: "0 1 2 3 4 5 6 7|0 2 4 6 . . . .", lo: 52 }, hum: { pad: 1, lo: 52 }, bell: "16r | 16e5" } }, form: ["A"] };
  J.danger = { label: "Danger!", bpm: 138, bar: 16, gain: 1.0,
    mix: { br: ["brass", 0.75, -0.1, 0.35], lo: ["lowstr", 0.8, 0, 0.2], tk: ["taiko", 0.55, 0, 0.35], str: ["strings", 0.5, 0.1, 0.4], cr: ["crash", 0.5, 0.2, 0.3] },
    parts: { A: { chords: "Cm F#dim | F#dim", br: "2c4^, 2c4, 2eb4^, 2r 8f#4^ | 12f#4 4r", lo: "2c3, 2c3, 2eb3, 2r 8f#2 | 12f#2 4r", tk: { hits: "X.x.X...X.......|X..............." }, str: "8r 8c6 | 12c6 4r", cr: { hits: "........x.......|................" } } }, form: ["A"] };

  // ======================= turning text into notes =======================
  const STEP = { c: 0, d: 2, e: 4, f: 5, g: 7, a: 9, b: 11 };
  const QUALITY = {
    "": [0, 4, 7], m: [0, 3, 7], 7: [0, 4, 7, 10], maj7: [0, 4, 7, 11], m7: [0, 3, 7, 10], m9: [0, 3, 7, 10, 14], add9: [0, 4, 7, 14],
    m6: [0, 3, 7, 9], 6: [0, 4, 7, 9], sus4: [0, 5, 7], sus2: [0, 2, 7], "7sus4": [0, 5, 7, 10], dim: [0, 3, 6], aug: [0, 4, 8], m7b5: [0, 3, 6, 10], 5: [0, 7],
  };
  const midiOf = (name) => {
    const m = /^([a-g])([#b]?)(-?\d)$/.exec(name);
    if (!m) throw new Error("Not a note: " + name);
    return 12 * (Number(m[3]) + 1) + STEP[m[1]] + (m[2] === "#" ? 1 : m[2] === "b" ? -1 : 0);
  };
  const pitchClass = (s) => (STEP[s[0].toLowerCase()] + (s[1] === "#" ? 1 : s[1] === "b" ? 11 : 0)) % 12;
  function chordOf(name) {
    const m = /^([A-G][#b]?)([^/]*)(?:\/([A-G][#b]?))?$/.exec(name);
    if (!m || !QUALITY[m[2]]) throw new Error("Not a chord: " + name);
    const root = pitchClass(m[1]);
    return { name, root, tones: QUALITY[m[2]].map((t) => (root + t) % 12), ivs: QUALITY[m[2]], bass: m[3] ? pitchClass(m[3]) : root };
  }
  const barsOf = (text) => text.split("|").map((b) => b.trim());

  /** Chords as a list of { at, dur, chord } in sixteenths. */
  function chordList(text, bar) {
    const out = [];
    barsOf(text).forEach((b, i) => {
      const names = b.split(/\s+/);
      names.forEach((n, k) => out.push({ at: i * bar + k * bar / names.length, dur: bar / names.length, chord: chordOf(n) }));
    });
    return out;
  }
  /** Chord tones upward from `lo`, continuing through the octaves. */
  function ladder(chord, lo, count) {
    const out = [];
    for (let m = lo; out.length < count && m < 110; m++) if (chord.tones.includes(((m % 12) + 12) % 12)) out.push(m);
    return out;
  }
  /** The voicing nearest the previous one, so held chords move smoothly. */
  function voicing(chord, lo, before) {
    const size = Math.min(4, chord.tones.length), all = ladder(chord, lo, size + 5);
    let best = null, cost = Infinity;
    for (let i = 0; i + size <= all.length; i++) {
      const v = all.slice(i, i + size);
      const c = before ? v.reduce((s, m, k) => s + Math.abs(m - (before[k] == null ? before[before.length - 1] : before[k])), 0) + i * 0.6 : i * 4 + 1;
      if (c < cost) { cost = c; best = v; }
    }
    return best;
  }

  function melody(text, bar, where) {
    const notes = [];
    let len = 4, last = null;
    barsOf(text).forEach((b, i) => {
      let at = i * bar;
      for (const tok of b.split(/\s+/)) {
        const m = /^(\d+)?([a-g][#b]?-?\d|r|_)([,^]*)$/.exec(tok);
        if (!m) throw new Error(where + ": cannot read “" + tok + "”");
        if (m[1]) len = Number(m[1]);
        if (m[2] === "_") { if (last) last.dur += len; }
        else if (m[2] === "r") last = null;
        else { last = { at, dur: len * (m[3].includes(",") ? 0.5 : 0.97), midi: midiOf(m[2]), v: m[3].includes("^") ? 1.2 : 1 }; notes.push(last); }
        at += len;
      }
      if (at !== (i + 1) * bar) throw new Error(where + ": bar " + (i + 1) + " has " + (at - i * bar) + " sixteenths, not " + bar);
    });
    return notes;
  }

  /** One player's line in one section → notes in sixteenths. */
  function line(part, chords, bars, bar, where) {
    if (typeof part === "string") {
      if (barsOf(part).length !== bars) throw new Error(where + ": " + barsOf(part).length + " bars, the chords have " + bars);
      return melody(part, bar, where);
    }
    const out = [], v = part.v == null ? 1 : part.v;
    const chordAt = (t) => { let c = chords[0]; for (const x of chords) if (x.at <= t + 0.001) c = x; return c; };
    const plays = (i) => !part.bars || part.bars[i % part.bars.length] === "x";
    if (part.pad) {
      let before = null, held = null;
      for (const c of chords) {
        if (held && held.name === c.chord.name) { held.notes.forEach((n) => { n.dur += c.dur; }); continue; }
        before = voicing(c.chord, part.lo || 55, before);
        held = { name: c.chord.name, notes: before.map((midi) => ({ at: c.at, dur: c.dur, midi, v: v / Math.sqrt(before.length / 2) })) };
        out.push(...held.notes);
      }
      return out;
    }
    const pattern = barsOf(part.arp || part.bass || part.stab || part.hits).map((b) => (part.hits || part.stab ? b.split("") : b.split(/\s+/)));
    for (let i = 0; i < bars; i++) {
      if (!plays(i)) continue;
      const steps = pattern[i % pattern.length], unit = bar / steps.length;
      steps.forEach((s, k) => {
        if (s === ".") return;
        let gap = 1; while (k + gap < steps.length && steps[k + gap] === ".") gap++;
        const at = i * bar + k * unit, dur = gap * unit, c = chordAt(at).chord, beat = at % bar === 0 ? 1.1 : at % 4 === 0 ? 1 : 0.86;
        if (part.hits) out.push({ at, dur: 1, midi: 60, v: v * ({ X: 1.25, x: 1, o: 0.5 }[s] || 1) });
        else if (part.stab) voicing(c, part.lo || 58, null).forEach((midi, n) => out.push({ at: at + n * 0.06, dur: Math.min(dur, 1.6), midi, v: v * 0.62 * beat }));
        else if (part.bass) {
          const iv = s === "R" ? null : s === "5" ? (c.ivs.includes(6) && !c.ivs.includes(7) ? 6 : c.ivs.includes(8) && !c.ivs.includes(7) ? 8 : 7) : s === "3" ? c.ivs[1] : 12;
          let m = 36 + (iv == null ? c.bass : (c.root + iv) % 12); if (m < 40) m += 12;
          out.push({ at, dur: dur * 0.94, midi: m + (part.oct || 0), v: v * beat });
        } else {
          const rung = ladder(c, part.lo || 55, 9);
          for (const n of s.split("+")) if (rung[n] != null) out.push({ at, dur: dur * (part.st || 1), midi: rung[n], v: v * beat });
        }
      });
    }
    return out;
  }

  const compiled = {};
  /** A theme (or, with `jingle`, a jingle; the two share the name gameover) as { notes: [{ t, d, inst, midi, v, track }], mix, length, loopAt, loops }, times in seconds. */
  function compile(name, jingle) {
    const id = (jingle ? "jingle " : "theme ") + name, song = (jingle ? J : S)[name];
    if (compiled[id] || !song) return compiled[id] || null;
    const unit = 60 / song.bpm / 4, bar = song.bar, notes = [], tracks = Object.keys(song.mix), rand = SoundCore.rng(name.length * 977 + song.bpm);
    let cursor = 0, loopAt = 0;
    song.form.forEach((entry, i) => {
      const [section, change] = Array.isArray(entry) ? entry : [entry, {}], part = song.parts[section];
      if (i === (song.loop || 0)) loopAt = cursor;
      const chords = chordList(part.chords, bar), bars = barsOf(part.chords).length;
      for (const track of tracks) {
        if (!part[track] || change[track] === 0) continue;
        const swap = change[track] ? [].concat(change[track]) : null, inst = swap ? swap[0] : song.mix[track][0], shift = swap ? swap[1] || 0 : 0;
        const drum = SoundInstruments.isDrum(inst);
        for (const n of line(part[track], chords, bars, bar, name + "/" + section + "/" + track)) {
          // Swing leans the off-beats back; a few ms of drift keeps it human.
          const off = song.swing && Math.round(n.at) % 4 === 2 ? song.swing * 2 : 0;
          const drift = n.at % bar === 0 ? 0 : (rand() - 0.5) * 0.009;
          notes.push({ t: Math.max(0, (cursor + n.at + off) * unit + drift), d: n.dur * unit, inst, midi: drum ? 60 : n.midi + shift, v: n.v * (0.92 + rand() * 0.16), track });
        }
      }
      cursor += bars * bar;
    });
    notes.sort((a, b) => a.t - b.t);
    return (compiled[id] = { name, notes, mix: song.mix, gain: song.gain || 0, barSeconds: bar * unit, length: cursor * unit, loopAt: loopAt * unit, loops: !jingle });
  }

  // Recorded songs: real audio files in audio/music, streamed by src/shared/audio-deck.ts.
  // The file is named after the key. `loop` is where the song starts over, in seconds: on
  // the beat after the last chord, which rings on under the new beginning.
  const RECORDINGS = [
    ["ost:where-the-map-ends", "Title: Where the Map Ends", 145.27],
    ["ost:morning-at-millbrook", "Town: Morning at Millbrook", 149.23],
    ["ost:lanterns-on-market-street", "Festival: Lanterns on Market Street", 130.63],
    ["ost:above-the-weather", "Airship: Above the Weather", 146.3],
    ["ost:torches-down", "Dungeon: Torches Down", 147.87],
    ["ost:crossed-blades", "Battle: Crossed Blades", 118.78],
    ["ost:the-iron-regent", "Villain: The Iron Regent", 134.36],
    ["ost:crown-of-the-last-hour", "Final boss: Crown of the Last Hour", 238.67],
    ["ost:the-promise-we-kept", "Friendship: The Promise We Kept", 163.39],
    ["ost:the-long-way-home", "Ending: The Long Way Home", 163.92],
  ].map(([key, label, loop]) => ({ key, label, loop, file: "audio/music/" + key.slice(4) + ".ogg" }));
  const recording = (key) => RECORDINGS.find((r) => r.key === key) || null;

  const info = (o) => Object.keys(o).map((key) => ({ key, label: o[key].label }));
  return { SONGS: S, JINGLE_SONGS: J, THEMES: info(S), JINGLES: info(J), isTheme: (n) => n in S, isJingle: (n) => n in J, RECORDINGS, recording, compile, chordList };
})();
if (typeof window !== "undefined") window.SoundSongs = SoundSongs;
