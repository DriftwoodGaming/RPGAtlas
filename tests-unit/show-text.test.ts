/* RPGAtlas — tests-unit/show-text.test.ts
   The text-code buttons of Show Text, worked out on plain strings, and the
   version the editor's preview loads of the game's stylesheet.
   GPL-3.0-or-later (see LICENSE). */

import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  clearLooks, insertCode, recolor, resize, toggleWrap, type TextEdit,
} from "../src/editor/event-editor/text-code-edit";

/** "a |bc| d" → what the box holds afterwards, with the selection marked again. */
function press(marked: string, make: (text: string, start: number, end: number) => TextEdit): string {
  const [a, b, c] = marked.split("|");
  const text = a + b + (c ?? ""), start = a.length, end = start + (c === undefined ? 0 : b.length);
  const e = make(text, start, end);
  const out = text.slice(0, e.from) + e.insert + text.slice(e.to);
  return out.slice(0, e.selStart) + "|" + out.slice(e.selStart, e.selEnd) + "|" + out.slice(e.selEnd);
}
const bold = (t: string, s: number, e: number) => toggleWrap(t, s, e, "[b]", "[/b]");
const color = (code: string) => (t: string, s: number, e: number) => recolor(t, s, e, code);

describe("text-code buttons", () => {
  it("bold goes on around the selection, and off again", () => {
    expect(press("a |word| here", bold)).toBe("a [b]|word|[/b] here");
    expect(press("a [b]|word|[/b] here", bold)).toBe("a |word| here");
    expect(press("a |[b]word[/b]| here", bold)).toBe("a |word| here");
  });

  it("leaves the space a double-click picks up outside the code", () => {
    expect(press("a |word |here", bold)).toBe("a [b]|word|[/b] here");
  });

  it("with nothing selected, the cursor ends up between the codes", () => {
    expect(press("a |", bold)).toBe("a [b]||[/b]");
  });

  it("bigger stacks, and smaller first takes a bigger back", () => {
    const big = (t: string, s: number, e: number) => resize(t, s, e, true);
    const small = (t: string, s: number, e: number) => resize(t, s, e, false);
    expect(press("|hi|", big)).toBe("\\{|hi|\\}");
    expect(press("\\{|hi|\\}", big)).toBe("\\{\\{|hi|\\}\\}");
    expect(press("\\{|hi|\\}", small)).toBe("|hi|");
    expect(press("|hi|", small)).toBe("\\}|hi|\\{");
  });

  it("a second color replaces the first, and color 0 takes it off", () => {
    expect(press("the |cave| ahead", color("2"))).toBe("the \\c[2]|cave|\\c[0] ahead");
    expect(press("the \\c[2]|cave|\\c[0] ahead", color("#ff0000"))).toBe("the \\c[#ff0000]|cave|\\c[0] ahead");
    expect(press("the |\\c[2]cave\\c[0]| ahead", color("3"))).toBe("the \\c[3]|cave|\\c[0] ahead");
    expect(press("the \\c[2]|cave|\\c[0] ahead", color("0"))).toBe("the |cave| ahead");
  });

  it("a word colored inside a colored line gives the line its color back", () => {
    expect(press("\\c[2]one |two| three\\c[0]", color("3"))).toBe("\\c[2]one \\c[3]|two|\\c[2] three\\c[0]");
  });

  it("clear takes the looks and pauses out but keeps names, numbers and icons", () => {
    expect(press("|\\c[2]Hi\\c[0] \\n[1]\\. [b]\\i[4]\\{!\\}[/b]\\^", clearLooks)).toBe("||Hi \\n[1] \\i[4]!");
    expect(press("a \\c[2][b]|word|[/b]\\c[0] b", clearLooks)).toBe("a |word| b");
  });

  it("clear takes lines under and through words out, but leaves key names and real brackets", () => {
    expect(press("|[u]a[/u] [s]b[/s] \\[b]", clearLooks)).toBe("||a b \\[b]");
    expect(press("|Press [S], [b]now[/b]", clearLooks)).toBe("||Press [S], now");
  });

  it("clear leaves a code behind a doubled backslash alone", () => {
    expect(press("|type \\\\c[2] to color", clearLooks)).toBe("||type \\\\c[2] to color");
  });

  it("insert puts the code at the cursor", () => {
    expect(press("have |", (_t, _s, e) => insertCode(e, e, "\\$"))).toBe("have \\$||");
  });
});

it("the preview loads the same stylesheet version as the game", () => {
  const wanted = /css\/play\.css\?v=\d+/;
  const preview = readFileSync("src/editor/event-editor/message-preview.ts", "utf8").match(wanted)![0];
  expect(preview).toBe(readFileSync("play.html", "utf8").match(wanted)![0]);
});
