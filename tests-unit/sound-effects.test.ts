/* RPGAtlas — tests-unit/sound-effects.test.ts
   Every built-in effect and background sound renders clean samples at a sensible level and
   length, and the names older games use still exist. GPL-3.0-or-later. */
import { describe, it, expect } from "vitest";
import { loadSound } from "./load-sound";
import { skillSound, weaponSound, weatherLayer, soundsUsedBy } from "../src/shared/sound-picks";

const { SoundCore, SoundEffects, SoundAmbience, SoundSongs } = loadSound();
interface Named { key: string; label: string; group?: string }

function measure(s: { l: Float32Array; r?: Float32Array }) {
  let peak = 0, sum = 0;
  for (const side of [s.l, s.r]) if (side) for (const v of side) {
    if (!Number.isFinite(v)) throw new Error("not a number");
    peak = Math.max(peak, Math.abs(v)); sum += v;
  }
  return { peak, offset: Math.abs(sum / s.l.length), seconds: s.l.length / SoundCore.SR };
}

describe("built-in sound effects", () => {
  it.each(SoundEffects.CATALOG.map((s: Named) => s.key))("%s", (key) => {
    const m = measure(SoundEffects.render(key, 0));
    expect(m.peak).toBeGreaterThan(0.02);
    expect(m.peak).toBeLessThanOrEqual(1);
    expect(m.offset).toBeLessThan(0.01);
    expect(m.seconds).toBeLessThan(5);
  });
  it("has a label and a heading for each, and no name twice", () => {
    const names = [...SoundEffects.CATALOG, ...SoundSongs.JINGLES].map((s: Named) => s.key);
    expect(new Set(names).size).toBe(names.length);
    expect(SoundEffects.CATALOG.filter((s: Named) => !s.label || !s.group)).toEqual([]);
  });
  it("still knows every name an older game may use", () => {
    for (const n of ["cursor", "ok", "cancel", "buzzer", "hit", "crit", "magic", "heal", "item", "chest", "door", "levelup", "save", "escape", "miss", "encounter", "gameover"])
      expect(SoundEffects.has(n) || SoundSongs.isJingle(n), n).toBe(true);
  });
  it("a sound renders the same every time", () => {
    expect(SoundEffects.render("hit", 1).l).toEqual(SoundEffects.render("hit", 1).l);
  });
});

describe("built-in background sounds", () => {
  it.each(SoundAmbience.CATALOG.map((s: Named) => s.key))("%s loops without a click", (key) => {
    const s = SoundAmbience.render(key), m = measure(s);
    expect(m.peak).toBeGreaterThan(0.02);
    expect(m.peak).toBeLessThanOrEqual(1);
    expect(m.seconds).toBeGreaterThan(5);
    let step = 0;
    for (let i = 1; i < s.l.length; i++) step = Math.max(step, Math.abs(s.l[i] - s.l[i - 1]));
    expect(Math.abs(s.l[0] - s.l[s.l.length - 1])).toBeLessThanOrEqual(step);
  });
});

describe("choosing a sound", () => {
  const real = (n: string) => SoundEffects.has(n) || SoundSongs.isJingle(n);
  it("matches a skill to its element, name or kind", () => {
    expect(skillSound({ type: "magic", element: "fire", name: "Ember" })).toBe("fire");
    expect(skillSound({ type: "magic", element: "none", name: "Frost Lance" })).toBe("ice");
    expect(skillSound({ type: "magic", name: "Mystery" })).toBe("magic");
    expect(skillSound({ type: "phys", name: "Power Slash" })).toBe("slash");
    expect(skillSound({ type: "phys", name: "Power Slash" }, true)).toBe("crit");
    expect(skillSound({ type: "heal", revive: true })).toBe("revive");
    expect(skillSound(null)).toBe("hit");
  });
  it("matches a weapon to its name", () => {
    expect(weaponSound({ name: "Oak Bow" })).toBe("arrow");
    expect(weaponSound({ name: "Iron Sword" })).toBe("slash");
    expect(weaponSound(undefined)).toBe("hit");
    expect(weaponSound({ name: "Iron Sword" }, true)).toBe("crit");
  });
  it("only ever picks sounds that exist", () => {
    for (const e of ["fire", "ice", "thunder", "water", "wind", "earth", "light", "dark", "poison", "x"]) expect(real(skillSound({ type: "magic", element: e })), e).toBe(true);
    for (const w of ["bow", "claw", "spear", "axe", "hammer", "x"]) expect(real(weaponSound({ name: w })), w).toBe(true);
    for (const k of ["rain", "storm", "snow"]) for (const p of [1, 5, 9]) {
      const layer = weatherLayer(k, p)!;
      expect(SoundAmbience.has(layer.key)).toBe(true);
      expect(layer.vol).toBeGreaterThan(0);
      expect(layer.vol).toBeLessThanOrEqual(1);
    }
    expect(weatherLayer("fog", 5)).toBeNull();
  });
  it("lists the sounds a project will need", () => {
    const list = soundsUsedBy({
      system: { sounds: { ok: "ok" }, music: { battle: "battle" }, startMapId: 1 },
      maps: [{ id: 1, music: "town", ambience: [{ key: "builtin:rain" }], layers: { ground: [1, 2] }, events: [{ pages: [{ commands: [{ t: "se", name: "chest" }, { t: "choices", branches: [[{ t: "me", key: "inn" }]] }] }] }] }, { id: 2, music: "snow" }],
      animations: [{ items: [{ type: "sound", se: "slash" }, { type: "sound", se: "asset:audio/mine" }] }],
    });
    expect(list.sort()).toEqual(["battle", "builtin:rain", "chest", "inn", "ok", "slash", "town"]);
    expect(soundsUsedBy(null)).toEqual([]);
  });
});
