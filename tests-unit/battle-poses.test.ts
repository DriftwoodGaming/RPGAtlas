/* RPGAtlas — tests-unit/battle-poses.test.ts
   Battle poses: when a hero takes which one (src/engine/scenes/battle-poses.ts),
   and that js/art-people.js can paint them all. GPL-3.0-or-later (see LICENSE). */
/* eslint-disable @typescript-eslint/no-explicit-any */

import { readFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createHeroPoses, MOVES, restingPose } from "../src/engine/scenes/battle-poses";

const source = ["art-core", "art-people"].map((file) => readFileSync(join(__dirname, "../js", file + ".js"), "utf8")).join("\n");
const Folk: any = new Function("document", "window", source + "\nreturn AtlasArt.people;")({}, {});

describe("how a hero stands", () => {
  it("follows from their condition", () => {
    expect(restingPose({ hp: 30, mhp: 40 })).toBe("ready");
    expect(restingPose({ hp: 10, mhp: 40 })).toBe("weary");
    expect(restingPose({ hp: 10, mhp: 40, guarding: true })).toBe("guard");
    expect(restingPose({ hp: 40, mhp: 40, guarding: true, helpless: true })).toBe("weary");
    expect(restingPose({ hp: 1, mhp: 40, won: true })).toBe("cheer");
    expect(restingPose({ hp: 0, mhp: 40, won: true })).toBe("fallen");
  });
});

describe("poses in a battle", () => {
  beforeEach(() => { vi.useFakeTimers(); });
  afterEach(() => { vi.useRealTimers(); });
  const battle = (pace = 1) => {
    const hero = { hp: 40, mhp: 40 }, seen: string[] = [];
    const poses = createHeroPoses({ heroes: () => [hero], condition: (h) => h, show: (_i, pose) => seen.push(pose), pace: () => pace });
    poses.settle();
    return { hero, seen, poses };
  };

  it("come one after another, and the hero stands ready again", () => {
    const { hero, seen, poses } = battle();
    poses.play(hero, MOVES.blow);
    poses.settle(); // the party strip is redrawn all the time; that must not cut a blow short
    vi.runAllTimers();
    expect(seen).toEqual(["ready", "run", "windup", "strike", "ready"]);
  });
  it("go faster with Battle Speed", () => {
    const { hero, seen, poses } = battle(2);
    poses.play(hero, [["cast", 400]]);
    vi.advanceTimersByTime(201);
    expect(seen).toEqual(["ready", "cast", "ready"]);
  });
  it("end at once when the hero falls, and stay that way until they are revived", () => {
    const { hero, seen, poses } = battle();
    poses.play(hero, MOVES.blow);
    hero.hp = 0;
    poses.settle();
    poses.play(hero, [["hurt", 400]]);
    vi.runAllTimers();
    expect(seen).toEqual(["ready", "run", "fallen"]);
    hero.hp = 20;
    poses.settle();
    expect(seen.at(-1)).toBe("ready");
  });
  it("leave enemies and friends' heroes alone", () => {
    const { seen, poses } = battle();
    poses.play({ hp: 5, mhp: 5 }, MOVES.shot);
    vi.runAllTimers();
    expect(seen).toEqual(["ready"]);
  });
});

describe("the pictures", () => {
  const LOOK = { hair: "#803030", skin: "#f0c8a0", shirt: "#3040b0", pants: "#303050", hat: "#a03060", accent: "#c04040", eyes: "#303048", style: "short", outfit: "tunic", bodyType: "balanced", artStyle: "classic" };
  it("are all different, with the feet on the same ground", () => {
    const feet = (d: Uint8ClampedArray) => { let y = 47; while (y && ![...Array(48).keys()].some((x) => d[(y * 48 + x) * 4 + 3] === 255)) y--; return y; };
    const all = Folk.POSES.map((name: string) => Folk.posed(LOOK, name));
    expect(new Set(all.map((P: any) => P.d.join())).size).toBe(Folk.POSES.length);
    const ground = feet(Folk.sprite(LOOK, 1, 1).d);
    for (const [i, P] of all.entries()) expect(Math.abs(feet(P.d) - ground), Folk.POSES[i]).toBeLessThanOrEqual(1);
  });
  it("exist for every pose the battle asks for", () => {
    const asked = new Set([...Object.values(MOVES).flat().map(([pose]) => pose), "ready", "guard", "hurt", "weary", "fallen", "cheer"]);
    expect([...asked].filter((pose) => !Folk.POSES.includes(pose))).toEqual([]);
  });
  it("fit their square and say where the hand is, in every build, style and outfit", () => {
    const wrong: string[] = [];
    for (const artStyle of ["classic", "chibi", "heroic", "storybook"]) for (const bodyType of ["balanced", "slim", "broad", "compact"]) for (const outfit of ["tunic", "robe", "armor"]) for (const pose of Folk.POSES) {
      const { d, hand } = Folk.posed({ ...LOOK, artStyle, bodyType, outfit }, pose);
      let cut = false;
      for (let y = 0; y < 48; y++) if (d[y * 192 + 3] > 200 || d[y * 192 + 191] > 200) cut = true;
      if (cut || !(hand.x > 0 && hand.x < 48 && hand.y > 0 && hand.y < 48)) wrong.push([artStyle, bodyType, outfit, pose].join(" "));
    }
    expect(wrong).toEqual([]);
  });
});
