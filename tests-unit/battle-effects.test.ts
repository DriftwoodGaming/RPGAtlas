/* RPGAtlas — tests-unit/battle-effects.test.ts
   The painted battle effects (src/shared/battle-effects.ts): each one draws, puts
   back what it changed on the canvas, and is picked for the right skill; and the
   built-in animations made from them. GPL-3.0-or-later (see LICENSE). */
/* eslint-disable @typescript-eslint/no-explicit-any */

import { readFileSync } from "node:fs";
import { join } from "node:path";
import vm from "node:vm";
import { describe, expect, it } from "vitest";
import { animHitMs, animDurationTicks } from "../src/shared/anim-player";
import { EFFECTS, drawEffect, effectForSkill, effectForWeapon, fxColor, hitMs } from "../src/shared/battle-effects";

/** A canvas that counts what is painted and notices numbers that make no sense. */
function fakeCanvas() {
  const seen = { painted: 0, depth: 0, bad: [] as string[] };
  const g: any = new Proxy({} as any, {
    get(t, key: string) {
      if (key in t) return t[key];
      return (...args: any[]) => {
        if (key === "save") seen.depth++;
        if (key === "restore") seen.depth--;
        if (key === "fill" || key === "stroke" || key === "fillRect" || key === "drawImage") seen.painted++;
        if (args.some((a) => typeof a === "number" && !Number.isFinite(a))) seen.bad.push(key + "(" + args + ")");
        if ((key === "arc" || key === "ellipse") && (args[2] < 0 || (key === "ellipse" && args[3] < 0))) seen.bad.push(key + " radius " + args);
        if (/Gradient$/.test(key)) {
          if (key === "createRadialGradient" && (args[2] < 0 || args[5] < 0)) seen.bad.push(key + "(" + args + ")");
          return { addColorStop(at: number) { if (!(at >= 0 && at <= 1)) seen.bad.push("stop " + at); } };
        }
        return undefined;
      };
    },
    set(t, key: string, v) {
      if (typeof v === "number" && !Number.isFinite(v)) seen.bad.push(key + "=" + v);
      if (key === "lineWidth" && v < 0) seen.bad.push("lineWidth=" + v);
      t[key] = v;
      return true;
    },
  });
  return { g, seen };
}
// The soft glows are painted once on a small canvas of their own.
(globalThis as any).document ??= { createElement: () => ({ width: 0, height: 0, getContext: () => fakeCanvas().g }) };
const at = { x: 400, y: 260, foot: 300, w: 80, h: 90 };
const to = { x: 120, y: 200, foot: 250, w: 60, h: 60 };

describe("painted battle effects", () => {
  for (const key of Object.keys(EFFECTS)) {
    for (const calm of [false, true]) {
      it(`${key} paints from start to end${calm ? " with Reduced Motion" : ""}`, () => {
        const { g, seen } = fakeCanvas();
        for (let p = 0; p < 1; p += 0.02) drawEffect(g, { key, at, to, of: "fire", seed: 3, calm, sky: 0 }, p);
        expect(seen.bad.slice(0, 3)).toEqual([]);
        expect(seen.painted).toBeGreaterThan(10);
        expect(seen.depth).toBe(0);
      });
    }
  }
  it("last long enough to be seen, and land before they end", () => {
    for (const [key, e] of Object.entries(EFFECTS)) {
      expect(e.hit, key).toBeLessThan(1);
      if (key !== "bolt") expect(e.ms, key).toBeGreaterThanOrEqual(600);
      expect(hitMs(key), key).toBeCloseTo(e.ms * e.hit);
    }
    expect(hitMs("nothing")).toBe(0);
  });
  it("draw nothing before, after, or for an unknown name", () => {
    const { g, seen } = fakeCanvas();
    drawEffect(g, { key: "fire", at, seed: 1 }, -0.1);
    drawEffect(g, { key: "fire", at, seed: 1 }, 1);
    drawEffect(g, { key: "nope", at, seed: 1 }, 0.5);
    expect(seen.painted).toBe(0);
  });
  it("are picked by what a skill is", () => {
    const of = (name: string, more: any = {}) => effectForSkill({ name, type: "magic", ...more });
    expect(of("Fireball")).toBe("fire");
    expect(of("Ice Shard")).toBe("ice");
    expect(of("Thunder")).toBe("thunder");
    expect(of("Meteor")).toBe("meteor");
    expect(of("Heal", { type: "heal" })).toBe("heal");
    expect(EFFECTS[of("Zzyzx")]).toBeTruthy();
    expect(EFFECTS[effectForWeapon(null)]).toBeTruthy();
    expect(EFFECTS[effectForWeapon({ name: "Hunting Bow" })]).toBe(EFFECTS.arrow);
  });
  it("take only colours that are safe to draw with", () => {
    expect(fxColor("#ABC", "x")).toBe("#aabbcc");
    expect(fxColor("#A1b2C3", "x")).toBe("#a1b2c3");
    expect(fxColor("red", "x")).toBe("x");
    expect(fxColor(null, "x")).toBe("x");
  });
});

const sandbox: any = { console, Assets: { T: {}, TILE: 48 } };
sandbox.window = sandbox;
vm.createContext(sandbox);
vm.runInContext(readFileSync(join(__dirname, "../js/data.js"), "utf8") + "\n;globalThis.RA_ = RA; globalThis.newProject = () => RA.migrateProject(DataDefaults.newProject());", sandbox);
const RA = sandbox.RA_;
const plain = (v: any) => JSON.parse(JSON.stringify(v));

describe("built-in animations", () => {
  const stock = plain(RA.stockAnimations());
  it("only use effects that exist, and show the blow before the end", () => {
    expect(new Set(stock.map((a: any) => a.id)).size).toBe(stock.length);
    for (const a of stock) {
      for (const item of a.items) if (item.type === "effect") expect(EFFECTS[item.effect], a.name + ": " + item.effect).toBeTruthy();
      expect(animHitMs(a), a.name).toBeGreaterThan(0);
      expect(animHitMs(a), a.name).toBeLessThan((animDurationTicks(a) / 60) * 1000);
    }
  });
  it("every starter skill finds its animation", () => {
    const p = plain(sandbox.newProject());
    const ids = new Set(p.animations.map((a: any) => a.id));
    expect(p.skills.filter((s: any) => s.animationId && !ids.has(s.animationId)).map((s: any) => s.name)).toEqual([]);
  });
  it("older projects get the new versions, but not of what was changed by hand", () => {
    const old = plain(RA._oldStockAnimations);
    const edited = plain(old["Slash"]);
    edited[0].se = "hit";
    const p: any = { animations: [{ id: 1, name: "Fire Burst", items: old["Fire Burst"] }, { id: 2, name: "Slash", items: edited }, { id: 3, name: "Mine", items: [] }] };
    RA.upgradeStockAnimations(p);
    expect(plain(p.animations[0].items)).toEqual(stock.find((a: any) => a.name === "Fire Burst").items);
    expect(plain(p.animations[1].items)).toEqual(edited);
    expect(p.animations[2].items).toEqual([]);
    const once = plain(p);
    RA.upgradeStockAnimations(p);
    expect(plain(p)).toEqual(once);
  });
});
