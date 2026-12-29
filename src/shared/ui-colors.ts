/* RPGAtlas — src/shared/ui-colors.ts
   The colors of HP, MP, TP and EXP: one for the words and numbers, one for the
   bar. The game's author picks them in Database ▸ System ▸ Windows & fonts
   (`system.uiColors`, where a missing one means the built-in color), and
   css/play.css reads them as --hp-text, --hp-bar and so on. Colorblind Assist
   replaces HP and MP with colors everyone can tell apart. GPL-3.0-or-later. */

import { gaugePalette } from "./a11y.js";

export type Vital = "hp" | "mp" | "tp" | "exp";
export type UiColorKey = `${Vital}Text` | `${Vital}Bar`;
export type UiPalette = Record<UiColorKey, string>;

const classic = gaugePalette(false), assisted = gaugePalette(true);

export const VITALS: { key: Vital; name: string; about: string }[] = [
  { key: "hp", name: "HP", about: "health" },
  { key: "mp", name: "MP", about: "magic" },
  { key: "tp", name: "TP", about: "battle energy" },
  { key: "exp", name: "EXP", about: "experience" },
];
export const DEFAULT_UI_COLORS: UiPalette = {
  hpText: "#7ee68c", hpBar: classic.hp,
  mpText: "#8fbcff", mpBar: classic.mp,
  tpText: "#f3c765", tpBar: "#d9a941",
  expText: "#d6b8ff", expBar: "#a87be0",
};
const ASSIST: Partial<UiPalette> = { hpText: "#ffbf47", hpBar: assisted.hp, mpText: "#86ccf5", mpBar: assisted.mp };

const isColor = (v: unknown): v is string => typeof v === "string" && /^#[0-9a-f]{6}$/i.test(v);

/** The eight colors a game uses, with Colorblind Assist on or off. */
export function uiPalette(chosen: unknown, assist = false): UiPalette {
  const own = (chosen && typeof chosen === "object" ? chosen : {}) as Partial<Record<UiColorKey, unknown>>;
  const out = { ...DEFAULT_UI_COLORS };
  for (const key of Object.keys(out) as UiColorKey[]) if (isColor(own[key])) out[key] = (own[key] as string).toLowerCase();
  return assist ? { ...out, ...ASSIST } : out;
}

/** Put them on a stage for css/play.css. */
export function setUiColors(stage: HTMLElement, chosen: unknown, assist = false): void {
  const colors = uiPalette(chosen, assist);
  for (const { key } of VITALS) {
    stage.style.setProperty("--" + key + "-text", colors[`${key}Text`]);
    stage.style.setProperty("--" + key + "-bar", colors[`${key}Bar`]);
  }
}
