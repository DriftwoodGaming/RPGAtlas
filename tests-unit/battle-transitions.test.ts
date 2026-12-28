/* RPGAtlas — tests-unit/battle-transitions.test.ts
   Which screen effect a battle uses, and what the victory screen counts.
   GPL-3.0-or-later (see LICENSE). */

import { describe, expect, it } from "vitest";
import { CALM_CUT, CUT_EFFECTS, DEFAULT_CUT, cutEffect, cutSettings, cutsFor, spiralOrder } from "../src/shared/battle-transitions.js";
import { barAt, countMs, levelPoint, settle, tally } from "../src/engine/scenes/victory-sums.js";
import { loadSound } from "./load-sound";

const never = () => { throw new Error("no roll was needed"); };
const ids = (cuts: ReturnType<typeof cutsFor>) => [cuts.start?.id ?? null, cuts.end?.id ?? null];

describe("battle screen effects", () => {
  it("has a name, a few words and a time for every effect, and no id twice", () => {
    expect(new Set(CUT_EFFECTS.map((e) => e.id)).size).toBe(CUT_EFFECTS.length);
    for (const e of CUT_EFFECTS) {
      expect(e.name && e.about && e.group, e.id).toBeTruthy();
      expect(e.ms).toBeGreaterThan(300);
      expect(e.ms).toBeLessThan(2000);
      expect(["none", "random", "same"]).not.toContain(e.id);
    }
    // One heading per group: the list would otherwise show it twice.
    const heads = CUT_EFFECTS.map((e) => e.group).filter((g, i, all) => g !== all[i - 1]);
    expect(new Set(heads).size).toBe(heads.length);
    expect(cutEffect(CALM_CUT)).not.toBeNull();
  });
  it("only names sounds that exist", () => {
    const known = loadSound().SoundEffects.CATALOG.map((s: { key: string }) => s.key);
    for (const e of CUT_EFFECTS) if (e.sound) expect(known, e.id).toContain(e.sound);
  });
  it("fills the gaps of older and broken projects", () => {
    expect(cutSettings(undefined)).toEqual(DEFAULT_CUT);
    expect(cutSettings({ start: "gone", end: 7, speed: "toString" })).toEqual(DEFAULT_CUT);
    expect(cutSettings({ start: "burn", sound: false })).toEqual({ ...DEFAULT_CUT, start: "burn", sound: false });
  });
  it("leaves the way it came, unless told otherwise", () => {
    expect(ids(cutsFor(cutSettings({ start: "burn" }), null, never))).toEqual(["burn", "burn"]);
    expect(ids(cutsFor(cutSettings({ start: "burn", end: "star" }), null, never))).toEqual(["burn", "star"]);
    expect(ids(cutsFor(cutSettings({ start: "none" }), null, never))).toEqual([null, null]);
    expect(ids(cutsFor(cutSettings({ start: "none", end: "fade" }), null, never))).toEqual([null, "fade"]);
  });
  it("lets a troop choose its own", () => {
    const set = cutSettings({ start: "fade" });
    expect(ids(cutsFor(set, "slash", never))).toEqual(["slash", "slash"]);
    expect(ids(cutsFor(set, "none", never))).toEqual([null, null]);
    expect(ids(cutsFor(set, "no such effect", never))).toEqual(["fade", "fade"]);
  });
  it("surprises with any effect, and undoes the same one", () => {
    const set = cutSettings({ start: "random" });
    const seen = CUT_EFFECTS.map((_, i) => ids(cutsFor(set, null, () => (i + 0.5) / CUT_EFFECTS.length)));
    expect(seen).toEqual(CUT_EFFECTS.map((e) => [e.id, e.id]));
    expect(ids(cutsFor(set, null, () => 1))[0]).toBe(CUT_EFFECTS[CUT_EFFECTS.length - 1].id);
  });
  it("goes round a grid to its middle, touching every square once", () => {
    for (const [c, r] of [[1, 1], [5, 1], [1, 4], [4, 3], [7, 6]]) {
      const last = Math.max(1, c * r - 1), order = spiralOrder(c, r).map((v) => Math.round(v * last));
      expect(order[0]).toBe(0);
      expect(order.sort((a, b) => a - b)).toEqual(Array.from({ length: c * r }, (_, i) => i));
    }
  });
});

describe("the victory screen's sums", () => {
  const floor = (level: number) => (level - 1) * 100; // 100 EXP a level

  it("puts the bar where the EXP is", () => {
    expect(levelPoint(3, 225, floor)).toBeCloseTo(3.25);
    expect(barAt(3.25, floor)).toEqual({ level: 3, full: 0.25, left: 75 });
    expect(barAt(levelPoint(3, 200, floor), floor)).toEqual({ level: 3, full: 0, left: 100 });
  });
  it("never shows the next level before it is reached", () => {
    const at = barAt(levelPoint(3, 299, floor), floor);
    expect(at.level).toBe(3);
    expect(at.left).toBe(1);
    expect(Math.floor(levelPoint(3, 300, floor))).toBe(3);
  });
  it("copes with levels that cost nothing", () => {
    expect(levelPoint(2, 10, () => 0)).toBe(2);
  });
  it("takes longer for more levels, but never long", () => {
    expect(countMs(2, 2)).toBe(0);
    expect(countMs(2, 2.5)).toBeLessThan(countMs(2, 4));
    expect(countMs(1, 90)).toBeLessThanOrEqual(2600);
    expect([settle(-1), settle(0), settle(1), settle(5)]).toEqual([0, 0, 1, 1]);
  });
  it("counts the same find once", () => {
    const potion = { kind: "item", id: 1 }, sword = { kind: "weapon", id: 1 };
    expect(tally([potion, sword, potion])).toEqual([{ ...potion, count: 2 }, { ...sword, count: 1 }]);
  });
});
