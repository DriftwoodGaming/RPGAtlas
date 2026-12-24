/* RPGAtlas — src/shared/moods.ts
   One-click moods for a map (Atlas Studio ▸ Light): light, fog, weather, colour
   and time of day set together, as a starting point to fine-tune.

   A mood only fills in the map's ordinary HD-2D settings, so nothing here is
   special to the engine: apply one and then change any part of it by hand.
   Pure data. Copyright (C) 2026 RPGAtlas contributors — GPL-3.0-or-later. */

import type { GameMap, Hd2dConfig } from "./schema";

export interface Mood {
  id: string;
  /** Plain name, also the translation key. */
  name: string;
  /** Two colours for its button: sky and ground. */
  swatch: [string, string];
  look: Hd2dConfig;
}

/** The settings a mood owns. Anything it does not mention goes back to off, so
 *  moods never pile up on top of each other. Camera tilt is the author's. */
const OWNED: (keyof Hd2dConfig)[] = [
  "ambient", "shadows", "sun", "pointShadows", "bloom", "dof", "fog", "vignette", "lut", "weather",
  "dayNight", "timeOfDay", "aces", "ssao",
];

export const MOODS: Mood[] = [
  { id: "morning", name: "Sunny Morning", swatch: ["#ffe2a8", "#7fc06a"],
    look: { ambient: 0.95, shadows: 0.4, sun: { azimuth: 70, elevation: 32 }, bloom: 0.25, lut: "warm", timeOfDay: 8 } },
  { id: "noon", name: "Bright Day", swatch: ["#9fd4ff", "#74b85c"],
    look: { ambient: 1, shadows: 0.45, sun: { azimuth: 35, elevation: 65 }, bloom: 0.15, timeOfDay: 12 } },
  { id: "sunset", name: "Golden Sunset", swatch: ["#ff9a5a", "#8a6a4a"],
    look: { ambient: 0.86, shadows: 0.5, sun: { azimuth: 285, elevation: 22 }, bloom: 0.4, fog: { color: "#e8935a", near: 640, far: 2400 }, lut: "warm", vignette: 0.3, timeOfDay: 17.5 } },
  { id: "night", name: "Moonlit Night", swatch: ["#22305e", "#2c4a44"],
    look: { ambient: 0.44, shadows: 0.35, sun: { azimuth: 330, elevation: 55 }, pointShadows: true, bloom: 0.45, fog: { color: "#1c2a55", near: 640, far: 2600 }, lut: "night", vignette: 0.3, timeOfDay: 22 } },
  { id: "forest", name: "Foggy Forest", swatch: ["#b9c9bd", "#3f5f47"],
    look: { ambient: 0.62, shadows: 0.25, bloom: 0.2, fog: { color: "#a9bcae", near: 560, far: 1500 }, lut: "cool", vignette: 0.3, weather: "motes", timeOfDay: 9 } },
  { id: "rain", name: "Rainy Day", swatch: ["#7d8da3", "#4c6858"],
    look: { ambient: 0.62, shadows: 0.15, fog: { color: "#7f8d9e", near: 640, far: 1900 }, lut: "cool", vignette: 0.25, weather: "rain", timeOfDay: 14 } },
  { id: "snow", name: "Snowy Quiet", swatch: ["#e6f0fa", "#b5c8da"],
    look: { ambient: 0.9, shadows: 0.25, bloom: 0.3, fog: { color: "#dbe6f2", near: 640, far: 2000 }, lut: "cool", weather: "snow", timeOfDay: 11 } },
  { id: "cave", name: "Deep Cave", swatch: ["#241f33", "#4a3f55"],
    look: { ambient: 0.32, pointShadows: true, bloom: 0.55, fog: { color: "#0d0b16", near: 640, far: 1500 }, lut: "night", vignette: 0.5, ssao: 0.5, timeOfDay: 0 } },
  { id: "spooky", name: "Spooky Hollow", swatch: ["#5a4a78", "#33443a"],
    look: { ambient: 0.44, shadows: 0.4, pointShadows: true, bloom: 0.4, fog: { color: "#4b4066", near: 560, far: 1450 }, lut: "night", vignette: 0.5, weather: "motes", timeOfDay: 23 } },
  { id: "dream", name: "Dreamland", swatch: ["#ffc7ec", "#a9b8ff"],
    look: { ambient: 0.95, shadows: 0.2, bloom: 0.8, dof: 0.4, fog: { color: "#f3cdf0", near: 660, far: 2100 }, weather: "motes", timeOfDay: 10 } },
  { id: "story", name: "Old Storybook", swatch: ["#e3c997", "#8d7a55"],
    look: { ambient: 0.85, shadows: 0.35, bloom: 0.15, lut: "sepia", vignette: 0.45, timeOfDay: 15 } },
  { id: "cosy", name: "Cosy Indoors", swatch: ["#ffbe78", "#6b4630"],
    look: { ambient: 0.55, pointShadows: true, bloom: 0.4, lut: "warm", vignette: 0.3, timeOfDay: 19 } },
];

/** The map's look settings with a mood laid over them. */
export function withMood(hd2d: Hd2dConfig | undefined, mood: Mood): Hd2dConfig {
  const out: Partial<Hd2dConfig> = { ...(hd2d || {}) };
  for (const k of OWNED) delete out[k];
  return { ...out, ...JSON.parse(JSON.stringify(mood.look)), enabled: true, lights: true };
}

/** The mood a map is wearing right now, if none of its settings were changed. */
export function currentMood(map: GameMap): string {
  const look: Partial<Hd2dConfig> = map.hd2d || {};
  const same = (a: unknown, b: unknown) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);
  const hit = MOODS.find((m) => OWNED.every((k) => same(look[k] || null, m.look[k] || null)));
  return hit ? hit.id : "";
}
