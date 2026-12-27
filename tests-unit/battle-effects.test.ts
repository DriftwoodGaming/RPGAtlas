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
import { EFFECTS, EFFECT_GROUPS, MADE_OF, MOTIONS, drawEffect, effectForSkill, effectForWeapon, fxColor, hitMs } from "../src/shared/battle-effects";
import { ART, artOptions, hasPicture, paintArt } from "../src/shared/effect-art";
import { bestMoment, drawAnimationAt } from "../src/shared/anim-snapshot";
import { NO_GROUP, addBuiltIn, groupOf, groupOrder, missingBuiltIns, offerNewBuiltIns } from "../src/editor/animation-library";
import { loadSound } from "./load-sound";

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
// The pen the pictures are painted with, with a canvas that takes whatever it is given.
const AtlasArt: any = new Function("document", "window", readFileSync(join(__dirname, "../js/art-core.js"), "utf8") + "\nreturn AtlasArt;")(
  { createElement: () => ({ width: 0, height: 0, getContext: () => ({ createImageData: (w: number, h: number) => ({ data: new Uint8ClampedArray(w * h * 4) }), putImageData() {} }) }) }, {});
(globalThis as any).AtlasArt = AtlasArt;
const at = { x: 400, y: 260, foot: 300, w: 80, h: 90 };
const to = { x: 120, y: 200, foot: 250, w: 60, h: 60 };

describe("painted battle effects", () => {
  for (const key of Object.keys(EFFECTS)) {
    for (const calm of [false, true]) {
      it(`${key} paints from start to end${calm ? " with Reduced Motion" : ""}`, () => {
        const { g, seen } = fakeCanvas();
        for (let p = 0; p < 1; p += 0.02) drawEffect(g, { key, at, to, of: key === "pictures" ? "star" : "fire", seed: 3, calm, sky: 0 }, p);
        expect(seen.bad.slice(0, 3)).toEqual([]);
        expect(seen.painted).toBeGreaterThan(10);
        expect(seen.depth).toBe(0);
      });
    }
  }
  const paints = (shot: any) => {
    const { g, seen } = fakeCanvas();
    for (let p = 0.02; p < 1; p += 0.04) drawEffect(g, { at, to, seed: 3, ...shot }, p);
    expect(seen.bad.slice(0, 3)).toEqual([]);
    expect(seen.depth).toBe(0);
    return seen.painted;
  };
  it.each(MADE_OF.map(([v]) => v).concat("dagger", "heart"))("a flying %s", (of) => { expect(paints({ key: "bolt", of })).toBeGreaterThan(10); });
  it.each(MOTIONS.map(([v]) => v))("pictures that %s", (motion) => { expect(paints({ key: "pictures", of: "leaf", motion, count: 4 })).toBeGreaterThan(10); });
  it("have a name of their own and a heading the lists know", () => {
    const all = Object.values(EFFECTS);
    expect(new Set(all.map((e) => e.name)).size).toBe(all.length);
    expect(all.filter((e) => !EFFECT_GROUPS.includes(e.group)).map((e) => e.name)).toEqual([]);
    for (const e of all) for (const key of e.art || []) expect(hasPicture(key), e.name + ": " + key).toBe(true);
  });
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

describe("effect pictures", () => {
  it.each(Object.keys(ART))("%s fills a good part of its square and leaves the corners clear", (key) => {
    const P = paintArt(ART[key], AtlasArt, 48);
    let solid = 0;
    for (let i = 3; i < P.d.length; i += 4) if (P.d[i] > 128) solid++;
    expect(solid).toBeGreaterThan(48 * 48 * 0.04);
    expect([0, 47, 48 * 47, 48 * 48 - 1].filter((n) => P.d[n * 4 + 3] > 128)).toEqual([]);
  });
  it("are listed once each, sorted by heading", () => {
    const o = artOptions();
    expect(o.length).toBe(Object.keys(ART).length);
    expect(new Set(o.map((x) => x.l)).size).toBe(o.length);
    expect(o.filter((x, i) => i && x.group !== o[i - 1].group).length).toBe(new Set(o.map((x) => x.group)).size - 1);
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
  it("have different names, a heading, and sounds and pictures that exist", () => {
    const { SoundEffects, SoundSongs } = loadSound();
    expect(stock.length).toBeGreaterThan(150);
    expect(new Set(stock.map((a: any) => a.name)).size).toBe(stock.length);
    expect(stock.map((a: any) => a.id)).toEqual(stock.map((_: any, i: number) => i + 1));
    const wrong: string[] = [];
    for (const a of stock) {
      if (!EFFECT_GROUPS.includes(a.group)) wrong.push(a.name + " heading " + a.group);
      for (const it of a.items) {
        if (it.type === "sound" && !SoundEffects.has(it.se) && !SoundSongs.isJingle(it.se)) wrong.push(a.name + " sound " + it.se);
        if (it.of && !hasPicture(it.of) && !MADE_OF.some(([v]) => v === it.of)) wrong.push(a.name + " picture " + it.of);
        if (it.motion && !MOTIONS.some(([v]) => v === it.motion)) wrong.push(a.name + " motion " + it.motion);
      }
    }
    expect(wrong).toEqual([]);
  });
  it("each has a picture for the gallery", () => {
    for (const a of stock) {
      const { g, seen } = fakeCanvas();
      drawAnimationAt(g, a, bestMoment(a), { target: at, source: to, w: 640, h: 400 });
      expect(seen.bad, a.name).toEqual([]);
      expect(seen.painted, a.name).toBeGreaterThan(0);
    }
  });
  it("an older project is given the ones it lacks, once", () => {
    const own = { id: 7, name: "Mine", items: [{ at: 0, type: "shake" }] };
    const p: any = { meta: {}, animations: [{ ...plain(stock[0]), id: 1, group: undefined }, own] };
    expect(offerNewBuiltIns(p, stock)).toBe(stock.length - 1);
    expect(p.animations.length).toBe(stock.length + 1);
    expect(new Set(p.animations.map((a: any) => a.id)).size).toBe(p.animations.length);
    expect(p.animations[0].group).toBe(stock[0].group);
    expect(p.animations[1]).toEqual(own); // and its number is still its own
    p.animations.splice(5, 20); // deleted ones stay deleted
    expect(offerNewBuiltIns(p, stock)).toBe(0);
    expect(p.animations.length).toBe(stock.length - 19);
    expect(missingBuiltIns(p, stock).length).toBe(20);
    expect(offerNewBuiltIns(plain(sandbox.newProject()), stock)).toBe(0);
  });
  it("a later version only adds what is new since then", () => {
    const p: any = { meta: { animLibrary: stock.length - 2 }, animations: [] };
    expect(offerNewBuiltIns(p, stock)).toBe(2);
    expect(p.animations.map((a: any) => a.name)).toEqual(stock.slice(-2).map((a: any) => a.name));
  });
  it("adding one makes a copy, and headings sort own ones first", () => {
    const p: any = {}, id = addBuiltIn(p, stock[3]);
    p.animations[0].items[0].at = 99;
    expect(id).toBe(1);
    expect(stock[3].items[0].at).not.toBe(99);
    expect(groupOf({})).toBe(NO_GROUP);
    expect(groupOrder(["Fire", "Boss moves", "Blows and weapons", NO_GROUP, "Fire"])).toEqual([NO_GROUP, "Boss moves", "Blows and weapons", "Fire"]);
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
