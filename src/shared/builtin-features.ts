/* RPGAtlas — src/shared/builtin-features.ts
   Text codes, screen changes and weather used to be plugins that every project
   carried around. They are part of the engine now (src/engine/atlas-library.ts and
   js/runtime/messages.js). Older projects are converted once when they are opened
   (AtlasBuiltins.convert in js/plugins.js): what was switched off stays off, and a
   copy somebody changed stays in the Plugin Manager and runs in place of ours.
   GPL-3.0-or-later (see LICENSE). */

import type { BuiltinFeature, PluginEntry, Project } from "./schema";

/** The plugin each feature used to be. */
export const FEATURE_PLUGIN: Record<BuiltinFeature, string> = {
  textCodes: "Atlas_TextCodes",
  transitions: "Atlas_Transitions",
  weather: "Atlas_Weather",
};
/** The shared helpers, window.Atlas. They were a plugin too. */
export const LIBRARY_PLUGIN = "Atlas_Core";

/** What another plugin may ask for under "Needs these plugins", and the plugin it was. */
export const BUILTIN_IDS: Record<string, string> = {
  "atlas.core": LIBRARY_PLUGIN,
  "atlas.text-codes": FEATURE_PLUGIN.textCodes,
  "atlas.transitions": FEATURE_PLUGIN.transitions,
  "atlas.weather": FEATURE_PLUGIN.weather,
};

type Game = Pick<Project, "plugins" | "system">;

/** A changed copy of one of our old plugins, switched on. */
export const ownCopy = (project: Game, key: string): PluginEntry | undefined =>
  (project.plugins || []).find((p) => p && p.on && p.key === key);

export const featureOff = (project: Game, feature: BuiltinFeature): boolean =>
  ((project.system && project.system.builtinsOff) || []).includes(feature);

/** Does the engine do this itself in this game? */
export const engineDoes = (project: Game, feature: BuiltinFeature): boolean =>
  !featureOff(project, feature) && !ownCopy(project, FEATURE_PLUGIN[feature]);

/** The colors of \c[n]; 0 is the normal one. 0 to 9 are Atlas's own, and 10 to 31 give
 *  the codes of RPG Maker games, which have 32 colors, something sensible. */
export const TEXT_PALETTE = [
  "#ffffff", "#7ac8ff", "#ffd86a", "#ff8a8a", "#8fe0a8", "#c8a0ff", "#ff9a4a", "#9a9db4", "#20222e", "#3a5a9a",
  "#ffb0a0", "#a0e0a0", "#a0c8ff", "#d8b0ff", "#ffe08a", "#8890a0", "#66d0e0", "#ff9ecb", "#7ad07a", "#c8b0ff",
  "#ffd0a0", "#b0e8ff", "#ff9a9a", "#9ad8b0", "#ffe0b0", "#b8c0ff", "#ff8ad0", "#8ae0d0", "#ffcf6a", "#6a9ad8",
  "#d0d4e0", "#5c6070",
];
