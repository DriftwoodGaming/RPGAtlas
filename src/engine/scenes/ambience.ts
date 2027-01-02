/* RPGAtlas — src/engine/scenes/ambience.ts
   Background sound for the current map: its own layers and the event-owned one, or, on a
   map with neither, the sound of its weather. Weather can change at any moment (a script,
   a zone, a plugin), so the map loop checks it each step; that costs one comparison.
   GPL-3.0-or-later (see LICENSE). */

/* eslint-disable @typescript-eslint/no-explicit-any */

import { setAmbience } from "../../shared/audio-deck.js";
import { mergeCommandBgs, type AmbienceLayer } from "../../shared/audio-math.js";
import { weatherLayer } from "../../shared/sound-picks.js";
import { ctx } from "../state/engine-context.js";
import { G } from "../state/game-state.js";
import { mapHasSoundZoneActive } from "./zone-runtime.js";

let heard = ""; // the weather the current background was chosen for

function weatherNow(): string {
  const state = (window as any).Atlas && (window as any).Atlas.state;
  if (!state || !state.weather || state.weather === "none") return "";
  if (ctx.proj && ctx.proj.system && ctx.proj.system.weatherSound === false) return "";
  return state.weather + "|" + (state.weatherPower == null ? 5 : state.weatherPower);
}
/** A background someone chose always wins; only a silent map gets its weather. */
export function withWeather(layers: AmbienceLayer[]): AmbienceLayer[] {
  heard = weatherNow();
  if (layers.length || !heard) return layers;
  const [kind, power] = heard.split("|");
  const layer = weatherLayer(kind, Number(power));
  return layer ? [layer] : layers;
}
export function applyMapAmbience(fadeMs?: number): void {
  const layers = withWeather(mergeCommandBgs((ctx.map && ctx.map.ambience) || [], G.bgs));
  void setAmbience(layers, fadeMs != null ? { fadeMs } : {});
}
/** Fade Out Sound: nothing in the background until the next map, the next Play
 *  Background Sound, or other weather. */
export function hushAmbience(fadeMs: number): void {
  heard = weatherNow();
  void setAmbience([], { fadeMs });
}
/** Called every map step: follow the weather. */
export function watchWeather(): void {
  if (weatherNow() !== heard && !mapHasSoundZoneActive()) applyMapAmbience(1500);
}
