/* RPGAtlas — tests-unit/name-keys.test.ts
   The keys and the text edits of the Name Input window.
   GPL-3.0-or-later (see LICENSE). */

import { describe, expect, it } from "vitest";
import { finalName, fitName, keyPages, nearestKey, pageFor, putIn, takeOut } from "../src/shared/name-keys";

describe("the pages of keys", () => {
  it("have every key once, and each key is one place long", () => {
    for (const language of ["en", "ja", "ru"]) for (const p of keyPages(language)) {
      const keys = p.rows.flat();
      expect(keys.filter((k, i) => keys.indexOf(k) !== i), p.id).toEqual([]);
      expect(keys.filter((k) => k.length !== 1 || !k.trim()), p.id).toEqual([]);
    }
  });
  it("have rows of the same length, but for the small kana", () => {
    for (const p of [...keyPages("ja"), ...keyPages("ru")]) expect(new Set(p.rows.slice(0, 5).map((r) => r.length)).size, p.id).toBe(1);
  });
  it("start with the letters of the game's language", () => {
    expect(keyPages("fr").map((p) => p.id)).toEqual(["latin", "accents", "signs"]);
    expect(keyPages("ja")[1].rows[0].slice(0, 5)).toEqual(["ア", "イ", "ウ", "エ", "オ"]);
    expect(keyPages("ru")[0].id).toBe("cyrillic");
  });
  it("open where the name's first letter is", () => {
    expect(pageFor(keyPages("en"), "Ardan")).toBe(0);
    expect(pageFor(keyPages("en"), "Élodie")).toBe(1);
    expect(pageFor(keyPages("ja"), "Ardan")).toBe(2);
    expect(pageFor(keyPages("ja"), "")).toBe(0);
    expect(pageFor(keyPages("en"), "名")).toBe(0);
  });
});

describe("the name", () => {
  it("grows at the cursor and stops when it is full", () => {
    expect(putIn("Adan", 1, 1, "r", 8)).toEqual({ text: "Ardan", at: 2 });
    expect(putIn("Ardan", 5, 5, "x", 5)).toBeNull();
    expect(putIn("Ardan", 0, 5, "Z", 5)).toEqual({ text: "Z", at: 1 });
  });
  it("loses the letter before the cursor, or what is selected", () => {
    expect(takeOut("Ardan", 5, 5)).toEqual({ text: "Arda", at: 4 });
    expect(takeOut("Ardan", 0, 0)).toEqual({ text: "Ardan", at: 0 });
    expect(takeOut("Ardan", 1, 4)).toEqual({ text: "An", at: 1 });
    expect(takeOut("A🐉", 3, 3)).toEqual({ text: "A", at: 1 });
  });
  it("is never cut through the middle of a character", () => {
    expect(fitName("AB🐉", 3)).toBe("AB");
    expect(fitName("AB🐉", 4)).toBe("AB🐉");
  });
  it("is stored on one line, without spaces around it", () => {
    expect(finalName("  Mi\nra\u202e ", 8)).toBe("Mi ra");
    expect(finalName("   ", 8)).toBe("");
    expect(finalName("E\u0301lan", 8)).toBe("Élan");
  });
});

it("up and down go to the nearest key, also in a short row", () => {
  expect(nearestKey(4, 13, 13)).toBe(4);
  expect(nearestKey(0, 15, 8)).toBe(0);
  expect(nearestKey(7, 15, 8)).toBe(4);
  expect(nearestKey(14, 15, 8)).toBe(7);
});
