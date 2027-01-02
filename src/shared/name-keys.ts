/* RPGAtlas — src/shared/name-keys.ts
   The letters on the keys of the Name Input window, page by page, and the small
   text edits behind it. No DOM in here, so it can be tested on its own. People
   with a keyboard just type; the pages are for a gamepad, the mouse and touch.
   GPL-3.0-or-later (see LICENSE). */

export interface KeyPage { id: string; label: string; rows: string[][] }

const page = (id: string, label: string, ...rows: string[]): KeyPage => ({ id, label, rows: rows.map((r) => [...r]) });

const LATIN = page("latin", "ABC", "ABCDEFGHIJKLM", "NOPQRSTUVWXYZ", "abcdefghijklm", "nopqrstuvwxyz", "0123456789-'.");
const ACCENTS = page("accents", "ÀÉÑ", "ÀÁÂÃÄÅÆÇÈÉÊËÌ", "ÍÎÏÑÒÓÔÕÖØŒÙÚ", "àáâãäåæçèéêëì", "íîïñòóôõöøœùú", "ÛÜÝŸÞÐßûüýÿþð");
const SIGNS = page("signs", "&!★", "'’\"-–_~.,:;…·", "!?¡¿&+*/=#%@^", "()[]{}<>«»|\\§", "★☆♥♡♦♣♠♪♫†‡∞°", "$€£¥©®™←→↑↓✦✿");
const CYRILLIC = page("cyrillic", "АБВ", "АБВГДЕЁЖЗИЙКЛ", "МНОПРСТУФХЦЧШ", "ЩЫЬЭЮЯщъыьэюя", "абвгдеёжзийкл", "мнопрстуфхцчш");
const KANA = ["あいうえおなにぬねのざじずぜぞ", "かきくけこはひふへほだぢづでど", "さしすせそまみむめもばびぶべぼ", "たちつてとらりるれろぱぴぷぺぽ", "がぎぐげごやゆよわんっゃゅょー", "ぁぃぅぇぉをゔ・"];
/** Katakana sit 96 places after their hiragana. */
const toKatakana = (row: string): string => row.replace(/[ぁ-ゖ]/g, (c) => String.fromCharCode(c.charCodeAt(0) + 96));
const HIRAGANA = page("hiragana", "あ", ...KANA);
const KATAKANA = page("katakana", "ア", ...KANA.map(toKatakana));

/** The pages for a game in this language, the most useful one first. */
export function keyPages(language: string): KeyPage[] {
  if (language === "ja") return [HIRAGANA, KATAKANA, LATIN, ACCENTS, SIGNS];
  if (language === "ru") return [CYRILLIC, LATIN, ACCENTS, SIGNS];
  return [LATIN, ACCENTS, SIGNS];
}

/** The page to open with: the one that has the name's own letters. */
export function pageFor(pages: KeyPage[], name: string): number {
  const first = [...name][0];
  return Math.max(0, pages.findIndex((p) => !first || p.rows.some((r) => r.includes(first))));
}

/** One line, without the control characters a paste can bring. */
export function oneLine(text: string): string {
  // eslint-disable-next-line no-control-regex
  return text.normalize("NFC").replace(/[\u0000-\u001f\u007f-\u009f\u2028\u2029\u202a-\u202e\u2066-\u2069]+/g, " ");
}

/** At most `max` long, and never half of a character that takes two places. */
export function fitName(text: string, max: number): string {
  let out = "";
  for (const c of text) {
    if (out.length + c.length > max) break;
    out += c;
  }
  return out;
}

/** What is stored: no spaces around it. */
export const finalName = (text: string, max: number): string => fitName(oneLine(text).trim(), max).trim();

export interface Typed { text: string; at: number }

/** `c` in place of start…end, or null when there is no room for it. */
export function putIn(text: string, start: number, end: number, c: string, max: number): Typed | null {
  const next = text.slice(0, start) + c + text.slice(end);
  return next.length > max ? null : { text: next, at: start + c.length };
}

/** Takes out what is selected, or the character before the cursor. */
export function takeOut(text: string, start: number, end: number): Typed {
  if (start === end) start -= ([...text.slice(0, start)].pop() || "").length;
  return { text: text.slice(0, start) + text.slice(end), at: start };
}

/** The place above or below in rows of different lengths: the key nearest in a
 *  straight line. Rows are centred, so a short row is measured from its middle. */
export function nearestKey(col: number, fromLength: number, toLength: number): number {
  const at = toLength / 2 + (col + 0.5 - fromLength / 2);
  return Math.max(0, Math.min(toLength - 1, Math.floor(at)));
}
