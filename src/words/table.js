/* RPGAtlas — src/words/table.js
   The translations, and how they are read. Every text the editor and the games
   show is written in English in the code; game.js and the editor-*.js files
   beside this one hold the other languages, one line for each text:

     English|español|français|Deutsch|日本語|繁體中文|简体中文|português|한국어|italiano|русский

   A {name} in the English is filled in when the text is shown and has to be in
   every language. ⏎ stands for a line break and ¦ for a real |. Spaces at the
   start or the end of a text are not written here: lookup() puts them back.
   tests-unit/words.test.ts finds texts without a line and lines without a text.
   Copyright (C) 2026 RPGAtlas contributors — GPL-3.0-or-later (see LICENSE). */

export const LANGUAGES = { es: "Español", fr: "Français", de: "Deutsch", ja: "日本語", "zh-tw": "繁體中文", "zh-cn": "简体中文", pt: "Português", ko: "한국어", it: "Italiano", ru: "Русский" };
const IDS = Object.keys(LANGUAGES);
const real = (text) => text.replace(/⏎/g, "\n").replace(/¦/g, "|");

/** One language out of the tables: English text → translation. */
export function wordsIn(language, tables) {
  const at = IDS.indexOf(language) + 1, out = new Map();
  if (at) for (const table of tables) for (const line of table.split("\n")) {
    if (!line) continue;
    const row = line.split("|");
    if (row[at]) out.set(real(row[0]), real(row[at]));
  }
  return out;
}

/** The translation of `english`, or the text itself when there is none. */
export function lookup(words, english) {
  const found = words.get(english);
  if (found !== undefined || !words.size) return found === undefined ? english : found;
  const inner = english.trim();
  if (inner === english) return english;
  const other = words.get(inner);
  return other === undefined ? english : english.replace(inner, () => other);
}

/** Put the values where the {placeholders} are. */
export const fill = (text, values) =>
  values ? text.replace(/\{(\w+)\}/g, (whole, name) => (Object.prototype.hasOwnProperty.call(values, name) ? String(values[name]) : whole)) : text;

/** "de-AT" → "de". Chinese has two scripts, so its region or script decides;
 *  anything there are no words for is English. */
export function languageOf(tag) {
  const parts = String(tag || "").trim().toLowerCase().replace(/_/g, "-").split("-");
  if (parts[0] === "zh") return parts.some((p) => p === "hant" || p === "tw" || p === "hk" || p === "mo") ? "zh-tw" : "zh-cn";
  return IDS.includes(parts[0]) ? parts[0] : "en";
}
