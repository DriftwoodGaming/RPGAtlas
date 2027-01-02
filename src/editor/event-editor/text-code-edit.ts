/* RPGAtlas — src/editor/event-editor/text-code-edit.ts
   What the text-code buttons do to a message, worked out on plain strings so it
   can be tested without a page. Each function answers with one replacement: put
   `insert` over from…to, then select selStart…selEnd.
   GPL-3.0-or-later (see LICENSE). */

export interface TextEdit { from: number; to: number; insert: string; selStart: number; selEnd: number }

/** Double-clicking a word also picks up the space after it; keep that outside. */
function trimmed(text: string, start: number, end: number): [number, number] {
  if (!/\S/.test(text.slice(start, end))) return [start, end];
  while (/\s/.test(text[start])) start++;
  while (/\s/.test(text[end - 1])) end--;
  return [start, end];
}

export function insertCode(start: number, end: number, code: string): TextEdit {
  return { from: start, to: end, insert: code, selStart: start + code.length, selEnd: start + code.length };
}

/** Is start…end wrapped in this pair, either just outside it or inside its ends? */
function unwrap(text: string, start: number, end: number, open: string, close: string): TextEdit | null {
  if (text.slice(0, start).endsWith(open) && text.slice(end).startsWith(close)) {
    const from = start - open.length;
    return { from, to: end + close.length, insert: text.slice(start, end), selStart: from, selEnd: from + end - start };
  }
  const inside = text.slice(start, end);
  if (inside.length >= open.length + close.length && inside.startsWith(open) && inside.endsWith(close)) {
    const bare = inside.slice(open.length, inside.length - close.length);
    return { from: start, to: end, insert: bare, selStart: start, selEnd: start + bare.length };
  }
  return null;
}

function put(text: string, start: number, end: number, open: string, close: string): TextEdit {
  const at = start + open.length;
  return { from: start, to: end, insert: open + text.slice(start, end) + close, selStart: at, selEnd: at + end - start };
}

/** Bold and friends: on, or off again when it is already on. */
export function toggleWrap(text: string, start: number, end: number, open: string, close: string): TextEdit {
  [start, end] = trimmed(text, start, end);
  return unwrap(text, start, end, open, close) || put(text, start, end, open, close);
}

/** One step bigger or smaller; a step the other way first takes back the last one. */
export function resize(text: string, start: number, end: number, bigger: boolean): TextEdit {
  [start, end] = trimmed(text, start, end);
  const [open, close] = bigger ? ["\\{", "\\}"] : ["\\}", "\\{"];
  return unwrap(text, start, end, close, open) || put(text, start, end, open, close);
}

/** Colour the selection ("0" = back to normal). Colouring it again swaps the
 *  colour, and whatever follows goes back to the colour it had. */
export function recolor(text: string, start: number, end: number, code: string): TextEdit {
  [start, end] = trimmed(text, start, end);
  const inner = /^\\c\[[^\]]*\]([^]*)\\c\[([^\]]*)\]$/i.exec(text.slice(start, end));
  const before = /\\c\[[^\]]*\]$/i.exec(text.slice(0, start));
  const after = /^\\c\[([^\]]*)\]/i.exec(text.slice(end));
  let from = start, to = end, words = text.slice(start, end);
  if (inner && !/\\c\[/i.test(inner[1])) words = inner[1];
  else if (before && after) { from -= before[0].length; to += after[0].length; }
  const last = [...text.slice(0, from).matchAll(/\\c\[([^\]]*)\]/gi)].pop();
  const around = (last && last[1]) || "0";
  const open = code === around ? "" : "\\c[" + code + "]";
  const close = open ? "\\c[" + around + "]" : "";
  const at = from + open.length;
  return { from, to, insert: open + words + close, selStart: at, selEnd: at + words.length };
}

// An escaped backslash or bracket comes first so the code after it is left alone.
const LOOKS = /\\[\\[]|\\c\[[^\]]*\]|\\fs\[\d+\]|\\[{}.|!><^]|\[\/?(?:b|i|u|s|color|size)(?:=[^\]]*)?\]/gi;
const LOOK_BEFORE = /(?:\\c\[[^\]]*\]|\\fs\[\d+\]|\\[{}]|\[(?:b|i|u|s|color|size)(?:=[^\]]*)?\])$/i;
const LOOK_AFTER = /^(?:\\c\[[^\]]*\]|\\[{}]|\[\/(?:b|i|u|s|color|size)\])/i;
/** "Press [S]" names a key: these two are codes only with their other half. */
const KEEPS = (m: string, text: string): boolean =>
  /^\\[\\[]$/.test(m) || (/^\[[us]\]$/i.test(m) && !text.toLowerCase().includes("[/" + m[1].toLowerCase() + "]"));

/** Take colours, sizes, bold, lines and pauses out of the selection, or out of
 *  the whole message when nothing is selected. Names, numbers and icons stay. */
export function clearLooks(text: string, start: number, end: number): TextEdit {
  const picked = end > start;
  if (!picked) { start = 0; end = text.length; }
  for (let m; (m = LOOK_BEFORE.exec(text.slice(0, start))) && LOOK_AFTER.test(text.slice(end)); ) {
    start -= m[0].length;
    end += LOOK_AFTER.exec(text.slice(end))![0].length;
  }
  const insert = text.slice(start, end).replace(LOOKS, (m) => (KEEPS(m, text) ? m : ""));
  return { from: start, to: end, insert, selStart: start, selEnd: picked ? start + insert.length : start };
}
