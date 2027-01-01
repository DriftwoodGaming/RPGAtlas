/* RPGAtlas — tests-unit/words.test.ts
   Keeps the translations whole: every text the editor and the games show has a
   line in src/words/ with all ten languages, and no line is left over from a
   text that is gone. A new text in the code makes this fail until it has its
   line; the message shows which texts. How a line is written: src/words/table.js.
   Copyright (C) 2026 RPGAtlas contributors — GPL-3.0-or-later (see LICENSE). */

import { writeFileSync } from "node:fs";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { collectWords, type Found } from "./helpers/collect-words";
import { dataScript } from "./stock-project";
import { EDITOR_TABLES } from "../src/words/editor.js";
import { GAME_TABLES } from "../src/words/game.js";
import { LANGUAGES, fill, languageOf, lookup, wordsIn } from "../src/words/table.js";

let found: Found;
const real = (s: string) => s.replace(/⏎/g, "\n").replace(/¦/g, "|");
const rowsOf = (tables: string[]) => tables.flatMap((t) => t.split("\n").filter(Boolean).map((line) => line.split("|")));
const ALL = [...new Set([...EDITOR_TABLES, ...GAME_TABLES])] as string[];
const holders = (s: string) => [...new Set(s.match(/\{\w+\}/g) || [])].sort();

beforeAll(async () => {
  found = collectWords();
  const add = (text: string, file: unknown = 0) => { const key = text.trim(); if (/[A-Za-z]{2}/.test(key)) (found.get(key) || found.set(key, new Set()).get(key)!).add(typeof file === "string" ? file : "src/editor/built-in-lists.ts"); };
  // The Controls menu of a game lists the actions by name.
  for (const a of dataScript().RA.INPUT_ACTIONS) add(a.label, "src/engine/scenes/menus.ts");
  vi.stubGlobal("window", { RPGAtlasDeps: { RA: dataScript().RA }, localStorage: undefined });
  const lists = await import("../src/editor/built-in-lists");
  lists.wordLists((text: string) => { add(text); return text; });
  lists.STORED_HEADINGS.forEach(add);
  vi.unstubAllGlobals();
  if (process.env.WORDS_OUT) writeFileSync(process.env.WORDS_OUT, JSON.stringify([...found].map(([k, v]) => [k, [...v]])));
});

describe("the translations", () => {
  it("find the texts in the code", () => {
    expect(found.size).toBeGreaterThan(4000);
  });
  it("have a line for every text of the editor", () => {
    const words = wordsIn("de", EDITOR_TABLES);
    expect([...found].filter(([k, files]) => !words.has(k) && [...files].some((f) => !/^(src\/engine|js\/quests|js\/journal)/.test(f))).map(([k]) => k)).toEqual([]);
  });
  it("have a line for every text of the games", () => {
    const words = wordsIn("de", GAME_TABLES);
    expect([...found].filter(([k, files]) => !words.has(k) && [...files].some((f) => /^(src\/engine|src\/shared|js\/quests|js\/journal)/.test(f))).map(([k]) => k)).toEqual([]);
  });
  it("have no line for a text that is gone", () => {
    expect(rowsOf(ALL).map((r) => real(r[0])).filter((k) => !found.has(k))).toEqual([]);
  });
  it("have each text once", () => {
    for (const tables of [EDITOR_TABLES, GAME_TABLES]) {
      const keys = rowsOf(tables).map((r) => r[0]);
      expect(keys.filter((k, i) => keys.indexOf(k) !== i)).toEqual([]);
    }
  });
  it("have every language in every line, with the {placeholders} of the English", () => {
    const count = Object.keys(LANGUAGES).length + 1, wrong: string[] = [];
    for (const row of rowsOf(ALL)) {
      if (row.length !== count || row.some((x) => !x || x !== x.trim())) wrong.push(row[0] + " — columns");
      else for (const x of row.slice(1)) if (holders(x).join() !== holders(row[0]).join()) wrong.push(row[0] + " — " + x);
    }
    expect(wrong).toEqual([]);
  });
});

describe("looking a text up", () => {
  const words = wordsIn("de", ["Save|Guardar|Enregistrer|Speichern|保存|儲存|保存|Salvar|저장|Salva|Сохранить\nA¦B⏎C|x|x|D¦E⏎F|x|x|x|x|x|x|x"]);
  it("finds the words of the language", () => expect(lookup(words, "Save")).toBe("Speichern"));
  it("keeps the spaces around a text", () => expect(lookup(words, " Save ")).toBe(" Speichern "));
  it("knows line breaks and bars", () => expect(lookup(words, "A|B\nC")).toBe("D|E\nF"));
  it("shows the English of a text without words, even one named like a part of JavaScript", () => {
    for (const text of ["Nothing", "constructor", "toString", "__proto__"]) expect(lookup(words, text)).toBe(text);
  });
  it("fills in values, and leaves a placeholder without one", () => expect(fill("{a} of {b}", { a: 0 })).toBe("0 of {b}"));
  it("reads the language of a computer", () => {
    expect(["de-AT", "pt-BR", "zh-Hant-HK", "zh_CN", "zh", "nl", ""].map(languageOf)).toEqual(["de", "pt", "zh-tw", "zh-cn", "zh-cn", "en", "en"]);
  });
});
