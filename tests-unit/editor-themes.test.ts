/* RPGAtlas — tests-unit/editor-themes.test.ts
   Every editor theme must be readable, whatever its colors, and must set every
   color the stylesheet's own look sets. GPL-3.0-or-later (see LICENSE). */

import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { colorsOf, contrast, CUSTOM_THEME, DEFAULT_THEME, EDITOR_THEMES, isLight, readChoice, themeTokens } from "../src/shared/editor-themes";

const css = readFileSync(join(__dirname, "..", "css/editor.css"), "utf8");
const SURFACES = ["bar", "panel", "panel-2", "panel-3", "modal-bg", "raise", "raise-2", "hover", "bg-deep"];
const TEXTS = ["text", "text-bright", "text-mid", "text-dim", "text-dim-big", "accent-text", "gold", "heading", "ok", "bad", "warn"];
/** The hardest text to read, and how hard. */
function worst(vars: Record<string, string>): [string, number] {
  let least: [string, number] = ["", 99];
  const look = (a: string, b: string) => { const c = contrast(vars["--" + a], vars["--" + b]); if (c < least[1]) least = [a + " on " + b, c]; };
  for (const text of TEXTS) for (const under of SURFACES) look(text, under);
  look("on-accent", "accent"); look("on-accent-dim", "accent");
  return least;
}

describe("editor themes", () => {
  it("are named once each, with the usual look first and both dark and light ones", () => {
    expect(EDITOR_THEMES[0].id).toBe(DEFAULT_THEME);
    expect(new Set(EDITOR_THEMES.flatMap((q) => [q.id, q.name])).size).toBe(EDITOR_THEMES.length * 2);
    expect(EDITOR_THEMES.filter((q) => isLight(q.base)).length).toBeGreaterThanOrEqual(3);
  });

  for (const theme of EDITOR_THEMES) it(`${theme.name} is easy to read`, () => {
    const [where, least] = worst(themeTokens(theme));
    expect(least, where).toBeGreaterThanOrEqual(4.5);
  });

  it("stay readable with any colors a person picks", () => {
    const picks = ["#000000", "#ffffff", "#808080", "#ff0000", "#00ff00", "#0000ff", "#ffff00", "#7a7a30", "#c08040"];
    for (const base of picks) for (const text of picks) for (const accent of picks) {
      const [where, least] = worst(themeTokens({ base, text, accent, mark: accent }));
      // On a middling background neither black nor white reaches 4.5 on every shade around it.
      expect(least, `${base} ${text} ${accent}: ${where}`).toBeGreaterThanOrEqual(3.9);
    }
  });

  it("set every color the stylesheet's own look has", () => {
    const root = css.slice(css.indexOf(":root {"), css.indexOf("\n}", css.indexOf(":root {")));
    const colors = [...root.matchAll(/(--[a-z0-9-]+):\s*(#|rgba)/g)].map((m) => m[1]);
    expect(colors.length).toBeGreaterThan(30);
    const vars = themeTokens(EDITOR_THEMES[1]);
    expect(colors.filter((name) => !(name in vars))).toEqual([]);
  });

  it("come out of storage safely", () => {
    for (const raw of [null, "", "{", "5", '{"id":"gone"}', '{"id":"custom"}']) expect(readChoice(raw)).toEqual({ id: DEFAULT_THEME });
    expect(colorsOf({ id: DEFAULT_THEME })).toBeNull();
    const own = readChoice(JSON.stringify({ id: CUSTOM_THEME, colors: { base: "#fafafa", accent: "red" } }));
    expect(own.id).toBe(CUSTOM_THEME);
    expect(Object.values(themeTokens(colorsOf(own)!)).every((v) => /^#[0-9a-f]{6,8}$/.test(v))).toBe(true);
  });
});
