/* RPGAtlas — tests-unit/load-sound.ts
   The built-in sound scripts (js/sound-*.js) for tests: plain sample maths, no Web Audio,
   so they run in Node exactly as in the browser. GPL-3.0-or-later. */
/* eslint-disable @typescript-eslint/no-explicit-any */
import { readFileSync } from "node:fs";
import { join } from "node:path";

export interface Sample { l: Float32Array; r?: Float32Array; start?: number; end?: number }
export interface SoundScripts { SoundCore: any; SoundEffects: any; SoundAmbience: any; SoundInstruments: any; SoundSongs: any }

let loaded: SoundScripts | null = null;
export function loadSound(): SoundScripts {
  if (loaded) return loaded;
  const source = ["core", "effects", "ambience", "instruments", "songs"]
    .map((n) => readFileSync(join(__dirname, "..", "js", `sound-${n}.js`), "utf8")).join("\n");
  loaded = new Function(source + "\nreturn { SoundCore, SoundEffects, SoundAmbience, SoundInstruments, SoundSongs };")() as SoundScripts;
  return loaded;
}
