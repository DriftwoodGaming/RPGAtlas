/* RPGAtlas — tests-unit/people-art.test.ts
   The built-in people (js/art-people.js): hands show in every outfit, faces stay
   on the front of the head, hats sit on top of the hair, and nobody is cut off.
   GPL-3.0-or-later (see LICENSE). */
/* eslint-disable @typescript-eslint/no-explicit-any */

import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const source = ["art-core", "art-people"].map((file) => readFileSync(join(__dirname, "../js", file + ".js"), "utf8")).join("\n");
const Folk: any = new Function("document", "window", source + "\nreturn AtlasArt.people;")({}, {});
const [DOWN, LEFT, UP] = [0, 1, 3];
const SIDES = [0, 1, 2, 3, 4, 5, 6, 7], STEPS = [0, 1, 2];
// Everything is red, blue or grey except the skin, so green pixels are skin.
const LOOK = {
  artStyle: "classic", bodyType: "balanced", style: "short", outfit: "tunic", accessory: "none", accessory2: "none",
  skin: "#30d860", hair: "#803030", shirt: "#3040b0", pants: "#303050", hat: "#a03060", accent: "#c04040", eyes: "#303048", boots: "#503038",
};
const draw = (look: any, dir: number, step = 1) => Folk.sprite({ ...LOOK, ...look }, dir, step).d as Uint8ClampedArray;

describe("built-in people", () => {
  it("show a hand in every outfit, from every side and in every step", () => {
    const hidden: string[] = [];
    for (const outfit of Folk.OUTFITS) {
      if (outfit === "armor") continue; // gloves
      for (const dir of SIDES) for (const step of STEPS) {
        const d = draw({ outfit }, dir, step);
        let skin = 0;
        for (let y = 30; y < 38; y++) for (let x = 0; x < 48; x++) {
          const i = (y * 48 + x) * 4;
          if (d[i + 3] === 255 && d[i + 1] > d[i] * 1.5 && d[i + 1] > d[i + 2] * 1.2) skin++;
        }
        if (skin < 4) hidden.push(`${outfit} side ${dir} step ${step}: ${skin}`);
      }
    }
    expect(hidden).toEqual([]);
  });

  it("have no beard, moustache or teeth on the back of the head", () => {
    for (const gear of ["beard", "moustache", "skull"]) {
      expect(draw({ style: "bald", gear: [gear] }, UP), gear).toEqual(draw({ style: "bald" }, UP));
      expect(draw({ style: "bald", gear: [gear] }, DOWN), gear).not.toEqual(draw({ style: "bald" }, DOWN));
    }
  });

  it("wear the hat over their long hair, also from behind", () => {
    const rows = (under: string) => draw({ style: "wizard", under }, UP).slice(0, 13 * 48 * 4);
    expect(rows("long")).toEqual(rows("short"));
  });

  it("move their arms and legs in both steps", () => {
    for (const dir of [DOWN, LEFT, UP]) {
      expect(draw({}, dir, 0)).not.toEqual(draw({}, dir, 1));
      expect(draw({}, dir, 0)).not.toEqual(draw({}, dir, 2));
    }
  });

  it("fit into their square", () => {
    const cut: string[] = [];
    for (const [key, , look] of Folk.PEOPLE) for (const dir of SIDES) for (const step of STEPS) {
      const d = draw(look, dir, step);
      for (let y = 0; y < 48; y++) if (d[y * 192 + 3] > 200 || d[y * 192 + 191] > 200) { cut.push(`${key} side ${dir} step ${step}`); break; }
    }
    expect(cut).toEqual([]);
  }, 30_000); // over a thousand sprites: slow on a busy machine
});
