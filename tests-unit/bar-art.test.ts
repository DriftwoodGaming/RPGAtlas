/* RPGAtlas — tests-unit/bar-art.test.ts
   The bars' pictures and the colors of HP, MP, TP and EXP. GPL-3.0-or-later. */
/* eslint-disable @typescript-eslint/no-explicit-any */
import { describe, expect, it } from "vitest";
import { BAR_STYLES, DEFAULT_BAR_STYLE, barFill, barStyle, setBarArt } from "../src/shared/bar-art";
import { DEFAULT_UI_COLORS, setUiColors, uiPalette } from "../src/shared/ui-colors";

function stage() {
  const vars: Record<string, string> = {}, classes = new Set<string>();
  return {
    vars, classes,
    el: { style: { setProperty: (k: string, v: string) => { vars[k] = v; } }, classList: { toggle: (c: string, on: boolean) => (on ? classes.add(c) : classes.delete(c)) } } as any,
  };
}

describe("bar pictures", () => {
  it("every style is a small picture that closes its own tags", () => {
    for (const s of BAR_STYLES) {
      const open = (s.fill.match(/<[a-zA-Z][^>]*[^/]>/g) || []).length, shut = (s.fill.match(/<\//g) || []).length;
      expect(open, s.key).toBe(shut);
      if (s.key !== "plain") expect(barFill(s.key)).toMatch(/^url\("data:image\/svg\+xml,%3Csvg/);
    }
    expect(new Set(BAR_STYLES.map((s) => s.key)).size).toBe(BAR_STYLES.length);
    expect(barFill("plain")).toBe("none");
  });
  it("an unknown style is the built-in one", () => {
    expect(barStyle("no such thing").key).toBe(DEFAULT_BAR_STYLE);
    expect(barStyle(undefined).key).toBe(DEFAULT_BAR_STYLE);
  });
  it("the author's own picture takes the style's place, whatever is in its address", () => {
    const s = stage();
    setBarArt(s.el, "plain", 'img/a"b.png');
    expect(s.vars["--bar-fill"]).toBe('url("img/a%22b.png")');
    expect([...s.classes]).toEqual(["own-bars"]);
    setBarArt(s.el, "plain", null);
    expect([...s.classes]).toEqual(["plain-bars"]);
  });
});

describe("HP, MP, TP and EXP colors", () => {
  it("uses the author's, and the built-in ones for the rest", () => {
    expect(uiPalette({ hpText: "#FF0000", mpBar: "red" })).toEqual({ ...DEFAULT_UI_COLORS, hpText: "#ff0000" });
    expect(uiPalette(null)).toEqual(DEFAULT_UI_COLORS);
  });
  it("Colorblind Assist wins for HP and MP and leaves EXP alone", () => {
    const p = uiPalette({ hpBar: "#ff0000", expText: "#123456" }, true);
    expect([p.hpBar, p.mpBar, p.expText]).toEqual(["#e69f00", "#56b4e9", "#123456"]);
  });
  it("reaches the stylesheet by name", () => {
    const s = stage();
    setUiColors(s.el, { tpText: "#010203" });
    expect(s.vars["--tp-text"]).toBe("#010203");
    expect(Object.keys(s.vars)).toHaveLength(8);
  });
});
