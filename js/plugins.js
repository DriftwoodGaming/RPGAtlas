/* RPGAtlas — plugins.js
   The example plugin, and the conversion of projects that still carry our old ones.
   Copyright (C) 2026 RPGAtlas contributors — GPL-3.0-or-later (see LICENSE).

   Text codes, transfer effects, weather and the window.Atlas helpers used to be four
   plugins in every project (Atlas_TextCodes, Atlas_Transitions, Atlas_Weather and
   Atlas_Core). They are part of the engine now: src/engine/atlas-library.ts and
   js/runtime/messages.js.

   The example is authored below as a normal JavaScript function. Its BODY is put into
   the project as a plain `code` string, exactly what a hand-written plugin looks like
   in the Plugin Manager. The engine runs it via `new Function("atlas","game", code)`.
   What `atlas` and `game` can do: wiki/Plugins.md.
*/
"use strict";

const AtlasBuiltins = (() => {

  function Example_Fireflies(atlas, game) {
    /* Example: Fireflies. Small lights that drift over your maps.
     *
     * This plugin is here to be read, changed and copied. Tick it in the list on the
     * left, press Playtest, then come back and change something.
     *
     * A plugin runs once, when the game starts. So it does not do things right away:
     * it tells the game what to do LATER, with atlas.onMapLoad, atlas.onRender and so on.
     *
     * In your events (Add Command, Script) you can then write:
     *     Fireflies.show = false      // all of them go out
     *     Fireflies.show = true       // and they are back
     */

    // 1. Settings. Keep them together at the top, so they are easy to find.
    const COUNT = 30;              // how many fireflies
    const COLOR = "255,236,140";   // red, green, blue: each from 0 to 255
    const ONLY_ON_MAPS = [];       // map numbers, like [2, 5]. Empty means every map

    // 2. What the plugin remembers while the game runs.
    let flies = [];
    let hereToo = true;

    // 3. What events and other plugins may use. "window" makes it visible to them.
    window.Fireflies = { show: true };

    // 4. Every time the player enters a map: put the fireflies in new places.
    atlas.onMapLoad((map) => {
      hereToo = ONLY_ON_MAPS.length === 0 || ONLY_ON_MAPS.includes(map.id);
      flies = [];
      for (let i = 0; i < COUNT; i++) {
        flies.push({
          x: Math.random() * atlas.SCREEN_W,
          y: Math.random() * atlas.SCREEN_H,
          phase: Math.random() * 6.28, // so they don't all glow at the same moment
        });
      }
    });

    // 5. Every time the picture is drawn: draw them on top of the map.
    //    "ctx" is the pencil (a normal canvas context), "info.t" counts up all the time.
    atlas.onRender((ctx, info) => {
      if (!window.Fireflies.show || !hereToo) return;
      ctx.save();
      for (const fly of flies) {
        const x = fly.x + Math.sin(info.t * 0.01 + fly.phase) * 40;
        const y = fly.y + Math.cos(info.t * 0.013 + fly.phase * 2) * 25;
        const glow = 0.5 + 0.5 * Math.sin(info.t * 0.05 + fly.phase); // from 0 to 1
        ctx.fillStyle = "rgba(" + COLOR + "," + glow * 0.25 + ")";
        ctx.beginPath(); ctx.arc(x, y, 7, 0, 6.2832); ctx.fill();
        ctx.fillStyle = "rgba(" + COLOR + "," + glow + ")";
        ctx.beginPath(); ctx.arc(x, y, 2, 0, 6.2832); ctx.fill();
      }
      ctx.restore();
    });

    // Ideas: a second color, more fireflies near the player (atlas.player.x), or only
    // at night: game.getTimeOfDay() tells you the hour.
  }

  // ---- registry ----
  const LIST = [
    { key: "Example_Fireflies", pluginId: "example.fireflies", name: "Example: Fireflies", version: "1.0.0", author: "RPGAtlas", dependencies: [], fn: Example_Fireflies, on: false,
      desc: "Small lights that drift over your maps. Made to be read, changed and copied: every step is explained in the code." },
  ];

  function bodyOf(fn) {
    const s = fn.toString();
    return s.slice(s.indexOf("{") + 1, s.lastIndexOf("}")).replace(/^\r?\n/, "").replace(/^ {4}/gm, "").replace(/\s+$/, "") + "\n";
  }
  function specByKey(key) { return LIST.find((s) => s.key === key); }
  function make(key, id) {
    const s = specByKey(key);
    if (!s) return null;
    return {
      id: id,
      key: s.key,
      pluginId: s.pluginId,
      name: s.name,
      version: s.version,
      author: s.author,
      description: s.desc || "",
      dependencies: (s.dependencies || []).slice(),
      on: s.on !== false,
      builtin: true,
      code: bodyOf(s.fn),
    };
  }
  function seed(startId) {
    return LIST.map((s, i) => make(s.key, (startId || 1) + i));
  }
  function missingFor(plugins) {
    return LIST.filter((s) => !(plugins || []).some((p) => p.key === s.key));
  }

  // ---- older projects ----
  // The plugins that became part of the engine, and the fingerprint of every version
  // we shipped. People may have changed their copy, and a changed copy is theirs: it
  // stays in the list and runs in place of the engine's own.
  const MOVED = {
    Atlas_Core: ["1ff3bfe", "c5ig9n"],
    Atlas_TextCodes: ["158x6xf", "1em42a4", "169g1d9"],
    Atlas_Transitions: ["1aes3zd"],
    Atlas_Weather: ["1stzdwm"],
  };
  const FEATURES = { textCodes: "Atlas_TextCodes", transitions: "Atlas_Transitions", weather: "Atlas_Weather" };
  // What the old Atlas_Weather did by itself on entering these maps.
  const OLD_MAP_WEATHER = { 1: "none", 2: "fog", 3: "none" };

  function fingerprint(code) {
    let h = 5381;
    for (const c of String(code).replace(/\s+/g, " ").trim()) h = ((h * 33) ^ c.charCodeAt(0)) >>> 0;
    return h.toString(36);
  }
  /** Takes our old plugins out of a project, once. What did not work in the game
   *  before (switched off, deleted, or listed above Atlas_Core) stays off.
   *  `ancient`: a file from before format 2, where built-in code was always replaced. */
  function convert(project, ancient) {
    if (project.meta.builtinsInEngine) return;
    project.meta.builtinsInEngine = true;
    const list = project.plugins = Array.isArray(project.plugins) ? project.plugins : [];
    const system = project.system = project.system || {};
    const first = !project.meta.builtinsSeeded; // never had them: they would have been added now
    project.meta.builtinsSeeded = true;
    for (const pl of list) if (pl && typeof pl.key === "string" && MOVED[pl.key.replace("Drift_", "Atlas_")]) pl.key = pl.key.replace("Drift_", "Atlas_");

    const at = (key) => list.findIndex((pl) => pl && pl.key === key);
    const runs = (key) => (at(key) < 0 ? first : !!list[at(key)].on);
    const core = at("Atlas_Core");
    const worked = (key) => runs("Atlas_Core") && runs(key) && (at(key) < 0 || core < at(key));
    const ours = (pl) => !!(pl && MOVED[pl.key]) && ((ancient && pl.builtin) || MOVED[pl.key].includes(fingerprint(pl.code)));

    const off = Object.keys(FEATURES).filter((feature) => !worked(FEATURES[feature]));
    if (off.length) system.builtinsOff = off;
    const weather = list[at("Atlas_Weather")];
    if (!off.includes("weather") && (!weather || ours(weather)))
      for (const map of Array.isArray(project.maps) ? project.maps : []) if (map && !map.weather && OLD_MAP_WEATHER[map.id]) map.weather = { kind: OLD_MAP_WEATHER[map.id], power: 5 };
    project.plugins = list.filter((pl) => !ours(pl));
    // In their place: the example, switched off.
    if (project.plugins.length < list.length && !project.plugins.some((pl) => pl && pl.key === LIST[0].key))
      project.plugins.push(make(LIST[0].key, 1 + list.reduce((most, pl) => Math.max(most, (pl && pl.id) || 0), 0)));
  }

  return { list: LIST, make, seed, missingFor, bodyOf, specByKey, convert, fingerprint };
})();
if (typeof window !== "undefined") window.AtlasBuiltins = AtlasBuiltins;
