/* RPGAtlas — tests-unit/sound-songs.test.ts
   Every built-in song must compile (a bar that does not add up throws), stay in the range
   of its instruments and loop cleanly. GPL-3.0-or-later. */
import { describe, it, expect } from "vitest";
import { loadSound } from "./load-sound";

const { SoundSongs, SoundInstruments, SoundCore } = loadSound();
interface Note { t: number; d: number; inst: string; midi: number; v: number; track: string }

function check(name: string, jingle: boolean) {
  const song = SoundSongs.compile(name, jingle);
  expect(song.length).toBeGreaterThan(jingle ? 0.8 : 25);
  expect(song.notes.length).toBeGreaterThan(jingle ? 3 : 100);
  expect(song.loops).toBe(!jingle);
  const bad = (song.notes as Note[]).filter((n) =>
    !(n.t >= -0.05 && n.t < song.length + 0.05 && n.d > 0 && n.v > 0 && n.v < 3) ||
    !(SoundInstruments.isDrum(n.inst) || (n.inst in SoundInstruments.BAND && n.midi >= 21 && n.midi <= 108)));
  expect(bad).toEqual([]);
  if (!jingle) {
    expect(song.loopAt).toBeGreaterThanOrEqual(0);
    expect(song.length - song.loopAt).toBeGreaterThan(20); // what repeats is a real piece
  }
}

describe("built-in music", () => {
  it.each(SoundSongs.THEMES.map((t: { key: string }) => t.key))("theme %s", (name) => check(name as string, false));
  it.each(SoundSongs.JINGLES.map((t: { key: string }) => t.key))("jingle %s", (name) => check(name as string, true));
  it("keeps every theme an older game may name", () => {
    for (const name of ["title", "town", "field", "cave", "battle", "gameover"]) expect(SoundSongs.isTheme(name)).toBe(true);
    expect(SoundSongs.compile("no such song")).toBeFalsy();
  });
});

describe("built-in instruments", () => {
  it.each(Object.keys(SoundInstruments.BAND))("%s renders a clean note", (name) => {
    const s = SoundInstruments.render(name, SoundInstruments.rootOf(name, 60));
    let peak = 0;
    for (const v of s.l) { if (!Number.isFinite(v)) throw new Error("not a number"); peak = Math.max(peak, Math.abs(v)); }
    expect(peak).toBeGreaterThan(0.02);
    expect(s.l.length / SoundCore.SR).toBeLessThan(12);
  });
});
