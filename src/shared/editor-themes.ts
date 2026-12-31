/* RPGAtlas — src/shared/editor-themes.ts
   The editor's color themes. A theme is five colors; every shade in
   css/editor.css is worked out from them here, and text is pushed away from its
   background until it is easy to read. "night" is the look the stylesheets have
   by themselves. No page access, so tests-unit/editor-themes.test.ts can check
   every theme. GPL-3.0-or-later (see LICENSE). */

export interface ThemeColors {
  /** Bars and the space between panels. Bright = a light theme. */
  base: string;
  text: string;
  /** Selected things and main buttons. */
  accent: string;
  /** Highlights: the active tool, marks and titles. */
  mark: string;
}
export interface EditorTheme extends ThemeColors { id: string; name: string; hint: string }

export const DEFAULT_THEME = "night";
export const CUSTOM_THEME = "custom";
export const EDITOR_THEMES: EditorTheme[] = [
  { id: "night", name: "Atlas Night", hint: "The usual look: ink blue with compass gold", base: "#181b27", text: "#d8dae4", accent: "#34608c", mark: "#ffd86a" },
  { id: "midnight", name: "Midnight", hint: "Almost black, easy on the eyes late at night", base: "#0c0d12", text: "#d4d8e4", accent: "#3f5fc4", mark: "#9db8ff" },
  { id: "steel", name: "Steel", hint: "Neutral gray that leaves the color to your map", base: "#26282c", text: "#dfe1e5", accent: "#4c6c96", mark: "#f0c26a" },
  { id: "ocean", name: "Deep Ocean", hint: "Dark teal with sea foam", base: "#0e2029", text: "#d3e6ea", accent: "#1c7288", mark: "#7fe0d2" },
  { id: "forest", name: "Forest", hint: "Moss green with a little sunlight", base: "#16211a", text: "#dbe6d8", accent: "#3a7444", mark: "#e6cf6a" },
  { id: "ember", name: "Ember", hint: "Warm brown lit by a campfire", base: "#241a17", text: "#efe0d6", accent: "#a8481f", mark: "#ffb45e" },
  { id: "grape", name: "Grape", hint: "Violet, like a mage's robe", base: "#1f1830", text: "#e4dcf2", accent: "#6f4bbd", mark: "#f0b0ff" },
  { id: "cherry", name: "Cherry", hint: "Dark red with peach", base: "#26151d", text: "#f2dde4", accent: "#b03058", mark: "#ffc2a1" },
  { id: "terminal", name: "Retro Terminal", hint: "Green on black, like an old computer", base: "#0a140c", text: "#b6f0bd", accent: "#1f6e34", mark: "#d8ff7a" },
  { id: "contrast", name: "High Contrast", hint: "Black, white and yellow, the easiest to read", base: "#000000", text: "#ffffff", accent: "#0b57d0", mark: "#ffe600" },
  { id: "daylight", name: "Daylight", hint: "Bright and clean", base: "#e4e9f1", text: "#1f2636", accent: "#2f68b0", mark: "#8a5a00" },
  { id: "parchment", name: "Parchment", hint: "Old paper and brown ink", base: "#e9dec6", text: "#3a2d1c", accent: "#80501f", mark: "#a03c10" },
  { id: "mint", name: "Mint", hint: "Light and fresh green", base: "#dbece3", text: "#1b3328", accent: "#1f7a56", mark: "#8a5a00" },
  { id: "blossom", name: "Cherry Blossom", hint: "Soft pink", base: "#f4dfe7", text: "#40202f", accent: "#b03a6a", mark: "#8a3a9a" },
];

type RGB = [number, number, number];
const rgb = (hex: string): RGB => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)) as RGB;
const hex = (c: RGB) => "#" + c.map((v) => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, "0")).join("");
/** `t` of the way from one color to another. */
export const blend = (a: string, b: string, t: number): string => {
  const x = rgb(a), y = rgb(b);
  return hex(x.map((v, i) => v + (y[i] - v) * t) as RGB);
};
const light = (c: string) => {
  const [r, g, b] = rgb(c).map((v) => { const s = v / 255; return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
/** How far apart two colors are to the eye, 1 to 21. Text needs 4.5. */
export function contrast(a: string, b: string): number {
  const x = light(a), y = light(b);
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}
/** The color, moved towards white or black until it can be read on all of `on`. */
function readable(color: string, on: string[], least = 4.5): string {
  const worst = (c: string) => Math.min(...on.map((b) => contrast(c, b)));
  const end = worst("#ffffff") > worst("#000000") ? "#ffffff" : "#000000";
  for (let t = 0; t < 1; t += 0.04) if (worst(blend(color, end, t)) >= least) return blend(color, end, t);
  return end;
}
const isHex = (c: unknown): c is string => typeof c === "string" && /^#[0-9a-f]{6}$/i.test(c);
export const isLight = (base: string): boolean => contrast(base, "#000000") > contrast(base, "#ffffff");

/** Fills gaps and mends anything odd, for colors that come out of storage. */
export function cleanColors(c: Partial<ThemeColors> | null | undefined): ThemeColors {
  const usual = EDITOR_THEMES[0], base = isHex(c?.base) ? c.base : usual.base;
  return {
    base,
    text: isHex(c?.text) ? c.text : isLight(base) ? "#20242e" : usual.text,
    accent: isHex(c?.accent) ? c.accent : usual.accent,
    mark: isHex(c?.mark) ? c.mark : usual.mark,
  };
}

/** Every shade the editor's stylesheets ask for. */
export function themeTokens(colors: ThemeColors): Record<string, string> {
  const { base, accent, mark } = colors, bright = isLight(base);
  const up = (t: number) => blend(base, "#ffffff", t);
  const toText = (t: number) => blend(base, colors.text, t), toBlack = (t: number) => blend(base, "#000000", t);
  // Light themes stack white paper on a gray desk; dark ones get lighter towards you.
  const s: Record<string, string> = bright ? {
    "bg": toText(0.05), "bg-deep": toText(0.09), "panel": up(0.45), "panel-2": up(0.72), "panel-3": up(0.28), "modal-bg": up(0.8),
    "bar": base, "bar-2": base, "raise": up(0.5), "raise-2": up(0.86), "hover": blend(up(0.5), colors.text, 0.07), "hover-2": blend(up(0.4), colors.text, 0.12),
    "line": toText(0.13), "line-2": toText(0.18), "line-3": toText(0.34),
  } : {
    "bg": toBlack(0.26), "bg-deep": toBlack(0.42), "panel": base, "panel-2": toText(0.035), "panel-3": toText(0.062), "modal-bg": toText(0.045),
    "bar": base, "bar-2": base, "raise": toText(0.08), "raise-2": toText(0.065), "hover": toText(0.1), "hover-2": toText(0.145),
    "line": toText(0.085), "line-2": toText(0.11), "line-3": toText(0.2),
  };
  const under = ["bar", "panel", "panel-2", "panel-3", "modal-bg", "raise", "raise-2", "hover", "bg-deep"].map((k) => s[k]);
  const text = readable(colors.text, under, 7);
  const on = contrast("#ffffff", accent) >= 4.5 || contrast("#ffffff", accent) > contrast("#10121a", accent) ? "#ffffff" : "#10121a";
  const solid = readable(accent, [on]); // a chosen accent that is too pale for its own text gets a little stronger
  const dim = readable(blend(text, base, 0.36), under);
  const tone = (dark: string, pale: string) => readable(bright ? pale : dark, under);
  /** A quiet surface in a color, for boxes and buttons that say yes, no or careful. */
  const wash = (c: string, t: number) => blend(s["panel-2"], c, t);
  const k = bright ? 0.6 : 1;
  const out: Record<string, string> = {
    ...s,
    "text": text, "text-bright": blend(text, bright ? "#000000" : "#ffffff", 0.5), "text-mid": readable(blend(text, base, 0.2), under), "text-dim": dim, "text-dim-big": blend(dim, text, 0.3),
    "accent": solid, "accent-edge": readable(blend(solid, bright ? "#000000" : "#ffffff", bright ? 0.12 : 0.3), under, 3), "accent-text": readable(blend(solid, text, 0.4), under),
    "on-accent": on, "on-accent-dim": readable(blend(on, solid, 0.16), [solid]),
    "gold": readable(mark, under), "gold-edge": readable(blend(mark, base, 0.25), under, 3), "heading": readable(blend(mark, text, 0.45), under), "parchment": text,
    "ok": tone("#8fe0a8", "#1c6b39"), "bad": tone("#f2a0a0", "#a82c2c"), "warn": tone("#f0c088", "#845200"),
    "ok-bg": wash("#2f9150", 0.55 * k), "ok-edge": wash("#48a060", 0.85), "bad-bg": wash("#a83a3a", 0.4 * k), "bad-hover": wash("#c04848", 0.55 * k), "bad-edge": wash("#b85050", 0.65),
    "warn-edge": wash("#b98630", 0.85), "special": wash("#6a4fc0", 0.55 * k), "special-edge": wash("#7a66c4", 0.8),
    "chip-bg": wash(solid, bright ? 0.16 : 0.4), "chip-edge": wash(solid, 0.75),
    "glass": s["panel"] + "f0",
  };
  return Object.fromEntries(Object.entries(out).map(([name, value]) => ["--" + name, value]));
}

/** What this device remembers. `colors` are the person's own, kept while another theme is on. */
export interface ThemeChoice { id: string; colors?: ThemeColors }
export function readChoice(raw: string | null): ThemeChoice {
  let v: Partial<ThemeChoice> | null = null;
  try { v = JSON.parse(raw || "null"); } catch { /* start over with the usual look */ }
  const colors = v && v.colors ? cleanColors(v.colors) : undefined;
  const id = v?.id, known = EDITOR_THEMES.some((q) => q.id === id) || (id === CUSTOM_THEME && colors);
  return { id: id && known ? id : DEFAULT_THEME, ...(colors ? { colors } : {}) };
}
/** The colors of a choice, or null for the look the stylesheets have by themselves. */
export function colorsOf(choice: ThemeChoice): ThemeColors | null {
  if (choice.id === DEFAULT_THEME) return null;
  if (choice.id === CUSTOM_THEME) return cleanColors(choice.colors);
  return EDITOR_THEMES.find((q) => q.id === choice.id) || null;
}
