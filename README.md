<p align="center">
  <img src="img/system/rpgatlas-logo.svg" width="96" alt="RPGAtlas logo">
</p>

<h1 align="center">RPGAtlas</h1>

<p align="center"><i>Chart your world. Tell your story.</i></p>

<p align="center">
  <img alt="Version 2.16.2" src="https://img.shields.io/badge/version-2.16.2-ffd86a.svg">
  <a href="LICENSE"><img alt="License: GPL v3" src="https://img.shields.io/badge/License-GPLv3-blue.svg"></a>
  <img alt="Zero-install runtime" src="https://img.shields.io/badge/runtime-zero--install-brightgreen.svg">
  <img alt="Self-contained exports" src="https://img.shields.io/badge/exports-self--contained-brightgreen.svg">
</p>

**RPGAtlas 2.0** is a complete, original, **free and open source** RPG making engine in the spirit of
classic 2D RPG makers — with a modern **HD-2D renderer** (tilted perspective, dynamic lights and
shadows, animated water, day/night, weather, full post-processing) layered on top. No copyrighted
assets, nothing to install for creators or players — everything (code, tiles, sprites, monsters,
sound effects, even the music) is generated procedurally, imports are welcome when you want them,
and exported games are single self-contained files. (Only changing the engine's own source code needs
extra tools.)

![Meridian Village, from the sample game Atlas Quest](docs/images/atlas-quest-village.jpg)

⚔️ **Want to see what it can do?** Download **Atlas-Quest.exe** from the
[Releases page](https://github.com/DriftwoodGaming/RPGAtlas/releases/latest) and play. It is a short adventure
made with RPGAtlas, using only the art, music and 3D pieces that come with it.

🕹️ **New in 2.0 — Play Together (online multiplayer).** Tick one checkbox and friends join your game
online with a short **room code**: they walk the same maps, wave and chat, party up, and fight
battles side by side. It's kid-safe by construction — **no accounts, no email, no personal
information**, players connect only to a server (never to each other, so no one's location is ever
exposed), and free-text chat is **off by default** with instant mute + report + owner kick/ban.
Single-player stays byte-for-byte identical until you opt in. Ambitious creators can self-host the
open-source **Beacon** server (plain Node or Cloudflare's free tier) for a persistent world of
hundreds. See [Making Your Game Multiplayer](wiki/Making-Your-Game-Multiplayer.md),
[Hosting a World](wiki/Hosting-a-World.md), and the plain-language
[Online Safety](wiki/Online-Safety.md) page for parents and teachers.

📖 **Documentation:** read the [guides online](https://driftwoodgaming.github.io/RPGAtlas/) or in
[`wiki/`](wiki/Home.md), including the
[Plugin & Script API reference](wiki/Plugin-and-Script-API.md) and the
[Migration Guide](wiki/Migration-Guide.md). Make a new game from the *Atlas Quest* sample to
play a complete short adventure in 3D, or from the *Thornwood* sample for an action game that is fought
right on the map, then open the maps to see how they were made.

🌍 **Your language.** The editor and the menus of your games speak English, Spanish, French, German,
Japanese, Traditional and Simplified Chinese, Portuguese, Korean, Italian and Russian: **Help ▸ Interface
Language…** for the editor, **Database ▸ System** for a game.

🎮 **Coming from RPG Maker MV / MZ?** **File ▸ Import from RPG Maker…** brings your own MV or MZ
project in — maps, database, events, switches/variables, and common events — with a plain-language
report of what came along and what to touch up. See
[Coming from RPG Maker](wiki/Coming-from-RPG-Maker.md).

## Quick start

RPGAtlas is a desktop app for Windows. Get it from the
[Releases page](https://github.com/DriftwoodGaming/RPGAtlas/releases):

- **The installer** (`-setup.exe`) adds RPGAtlas to your Start menu and opens `game.rpgatlas` files with a
  double-click.
- **`RPGAtlas-Desktop.exe`** is the same app as one file that runs without installing. A copy that matches
  the source is also kept in this repository. Double-click **`Create Desktop Shortcut.cmd`** once to put an
  icon for it on your Desktop.

The app is unsigned, so Windows may show an "unknown publisher" warning the first time: choose
*More info → Run anyway*.

It opens to the **Project Manager**, where you make a new game or open one you have. Hit **▶ Playtest** to
play it. Changed the source? Double-click **`Rebuild-Desktop-App.bat`** (or run `npm run package:exe`) to
build a fresh `RPGAtlas-Desktop.exe`.

## Your game is a folder

RPGAtlas works the way RPG Maker and Godot do: **every game is a real folder on your
computer**. It opens to a **Project Manager** (New Project / Open Project / recent games) instead of
the editor; creating a game scaffolds a folder, opening one boots the editor on it. A game folder
looks like:

```text
My Game/
  game.rpgatlas   the game itself (double-click to open it)
  import-assets/  paste your own art & audio here: tilesets, actors, faces, enemies, music, ...
  assets/         the game's own copy of its art and audio
  .atlas/         RPGAtlas's helper files (asset index, sliced-tile cache, rolling backups)
```

Your work **autosaves straight into the folder** (`game.rpgatlas`, written atomically with a rolling
backup) — no "save to a file" step. Paste a picture or sound into the matching `import-assets/` subfolder and
it is brought in and ready to pick when you switch back to the editor. Because everything a game needs is in its folder, you can **zip it, move it, or back
it up** and it just works. **File ▸ Export Project As File…** still makes a shareable single-file copy
with its assets baked in. Opening a game made in an older desktop build offers a one-click
**"put your game in a folder"** migration. Full guide:
[Your Game Is a Folder](wiki/Your-Game-Is-a-Folder.md) ·
[Adding Your Own Art and Music](wiki/Adding-Your-Own-Art-and-Music.md).

### Opening a game by double-clicking it

The file inside a game folder named **`game.rpgatlas`** is that game's project file. Hand the desktop
app one and it opens straight into that game, skipping the Project Manager:

- **Double-click a `game.rpgatlas` file** (once the association is set up — see below).
- **From a shortcut or terminal:** `RPGAtlas-Desktop.exe "C:\Games\My Game"` — pass either the game's
  **folder** or its `game.rpgatlas` file. A path that isn't a game just opens the Project Manager with
  a friendly note.
- **Already running?** RPGAtlas won't start a second copy. Double-clicking another game brings the
  open window to the front and switches to that game — saving the one you were working on first.

### Windows: making `.rpgatlas` open with RPGAtlas

The **installer** on the [Releases page](https://github.com/DriftwoodGaming/RPGAtlas/releases) registers `.rpgatlas` for you (icon and all). With the **portable
`RPGAtlas-Desktop.exe`** (no installer), tell Windows once which app to use:

1. Right-click any **`game.rpgatlas`** file → **Open with** → **Choose another app**.
2. Pick **RPGAtlas** if it's listed, or **Choose an app on your PC** / **More apps ▸ Look for another
   app on this PC** and browse to your **`RPGAtlas-Desktop.exe`**.
3. Tick **Always use this app to open .rpgatlas files**, then **OK**.

From then on, double-clicking any game's `game.rpgatlas` opens it in RPGAtlas.

## The editor (`index.html`)

A classic RPG-maker layout: menu bar (File / Edit / Mode / Draw / Layer / Advanced / Scale / View / Tools / Generators / Game / Help)
plus an icon toolbar with everything one click away.

| Area | What it does |
|---|---|
| **Map mode** | Paint tiles on 4 layers (Ground / Decor / Decor 2 / Overhead) with Pen, Eraser, Rectangle, Circle, Fill and Shadow Pen tools — or use the **Auto layer**, which sorts terrain vs. decorations for you |
| **Event mode** | Double-click a cell to create/edit an event; drag events to move them |
| **Passability mode** | See ○/✕ for every tile and click to override (auto → force block → force pass) |
| **Height mode (HD-2D)** | Paint per-tile elevation with the same Pen/Rectangle/Circle/Fill tools (keys 0–9 set the value); raised tiles extrude into 3D blocks in HD-2D rendering |
| **HD-2D rendering** | Per-map opt-in WebGL2 mode: tilted perspective camera, extruded terrain, billboard sprites, bloom, depth of field, distance fog and point lights (events named `light #rrggbb radius`); live preview panel in the editor; falls back to the classic 2D renderer automatically |
| **Cut / Copy / Paste** | Shift+drag selects a tile region (all layers + shadows + heights); events copy/paste too |
| **Undo / Redo** | Full-map history for tiles, shadows, heights, passability and events |
| **Database** | Actors, Classes, Skills, Items, Weapons, Armors, Enemies, Troops, Common Events, States, Switches, Variables, System |
| **Dialogue & Cutscenes** | Build reusable conversation trees with speakers, portraits, voice cues, conditions, player choices, localization keys, embedded event commands, and preview |
| **System tab** | Game screen width/height, UI area size, screen scale, message & menu fonts, font size, window color and opacity, remappable system sounds & music themes, side-view or front-view battles, start-transparent player |
| **States** | 128 ready-made battle effects under headings, with a gallery: damage or healing each turn, losing control, barriers, looks, own messages and more; skills and items give or cure them |
| **Plugin Manager** | Project-embedded JavaScript with boot, map-load and per-frame hooks |
| **Audio Manager** | Listen to every built-in song, sound effect and background sound |
| **Edit Game Text** | Read, search and change every word of your game in one window, and add or remove lines of dialogue: dialogue, choices, quests, names, descriptions, and the words inside scripts and plugins |
| **Event Searcher** | Find message text or event names, or see everywhere a switch, variable, item, map… is used |
| **Check My Project** | Find deleted maps, stuck events, and other mistakes, with a click to go and fix each one |
| **Playtest Inspector** | Watch and change switches and variables while your game is running |
| **Resource Manager** | Browse every generated tile/character/battler; export PNGs (incl. full sprite sheets) |
| **Themes** | 14 editor color themes, dark and light, plus My Theme with your own colors |
| **Updates** | Offers a new version when you open a game, and updates itself if you say yes. One tick turns the checking off |
| **Character Generator** | Build, preview, save, and export 4- or 8-direction walking sprites with distinct Classic, Chibi, Heroic, and Storybook bodies, outfits, hair, and accessories |
| **Generator Hub** | Create batches of names and story hooks with 20 generators for weapons, armor, spells, currencies, items, enemies, characters, factions, settlements, kingdoms, dungeons, taverns, potions, artifacts, quests, deities, ships, books, plants, and festivals |
| **Map Properties** | Rename/resize maps, set music, configure random encounters, enable HD-2D (camera tilt, bloom, depth of field, fog color, lights, ambient) |
| **Open / Export** | Back up the project as `.json` or export a self-contained Windows `.exe` / playable `.html` |

## Custom assets

Paste your files into the matching folder in **`import-assets/`** (**Tools ▸ Open import-assets
Folder…**) and go back to the editor. Tile sheets are cut up, character sheets are recognised, and
everything shows up in the pickers. See [Adding Your Own Art and Music](wiki/Adding-Your-Own-Art-and-Music.md).

| Folder | What goes there |
| --- | --- |
| `tilesets`, `autotiles` | Map tiles, whole tile sheets, RPG Maker A2 ground |
| `actors`, `faces`, `enemies` | Walking sheets, portraits, battle monsters |
| `battlebacks`, `pictures`, `icons`, `animations` | Battle backgrounds, titles and story pictures, item icons, effect sheets |
| `music`, `ambience`, `sounds` | Audio |

The shared `img/` folders below are the engine's own library, for working from a source checkout:

```text
img/characters   walking sprite sheets (3 columns x 4 directions; generator exports can also use 8 rows)
img/facesets     actor portraits matched by filename
img/enemies      enemy battle images
img/tilesets     individual map tiles
img/system       shared UI graphics, including the 8x8 database icon sheet
```

Copy files into the appropriate folder and reload the editor. They automatically appear in the relevant
database picker or map palette. Custom tile filenames control passability:

- `stone.png` is blocked.
- `bridge.pass.png` is passable.
- `meadow.terrain.png` is passable and selected as terrain by Auto Layer.

See [`img/README.md`](img/README.md) for formats. Rebuild the desktop app afterwards: the build lists
these folders for it.
Projects save references rather than image copies, and standalone exports embed only referenced files.

Classes, skills, items, weapons, armors, enemies, and states each have a selectable icon. Click
**Add Icons…** in any icon picker to append 32x32 images or sheets to the current project. Replace
`img/system/icon_set.png` with another transparent 256x512, 8x16 sheet to reskin the 128 built-ins.

Shortcuts: `B/E/R/O/F/S` tools · `0` auto layer, `1–4` layers · `+/-` & `Ctrl`+wheel zoom, `Ctrl+0` 1:1 ·
right-click = pick tile · `Ctrl+Z/Y` undo/redo · `Ctrl+X/C/V` clipboard · `Del` delete selected event.

During an editor-launched Playtest, hold `Ctrl` for developer-only Through movement; deployed games
never enable this control.

Passability is per-tile: the topmost decoration tile decides, otherwise the Ground tile —
and Passability mode can override any cell. Overhead tiles draw above the player (treetops, roof edges…).
The Shadow Pen paints half-tile shadow quadrants, just like the classics.

### Events

Events have **pages** with conditions (switch, variable, self-switch); the last matching page is active.
Triggers: Action button, Player touch, Autorun, Parallel. Commands include:

Show Text · Show Choices · Play Dialogue · Conditional Branch · Control Switch / Self-Switch / Variable ·
Transfer Player · Change Gold / Items / Party · Heal · Start Battle · Open Shop · Set Move Route ·
Camera Zoom · Change Transparency · Wait · Play Sound · Change Music · Erase Event · Save Screen · Game Over ·
Return to Title · Script (JS)

## The player (`play.html`)

- Grid movement with smooth scrolling camera (Arrows/WASD, **Shift** to dash), with optional
  eight-direction diagonal steps enabled from Database > System > Map systems
- **Z/Enter** confirm/interact · **X/Esc** menu/cancel — mouse works everywhere too
- Message windows with typewriter text, optional speaker faces, inline `\i[n]` icons, and choices
- Full pause menu: Items, Skills, Equip, Status, Save/Load (3 slots), Return to Title. Equip previews
  every stat change, Status compares heroes on a stat chart, **Q/E** go from hero to hero
- Turn-based battles in **side view** (animated party sprites) or classic front view:
  Attack / Skills / Items / Guard / Escape, agility turn order, multi-target spells,
  **states** (poison, stun, regen…), EXP/levels/skill learning, gold drops, random encounters
- Health bars over enemies, a wide one for bosses, combo counts, and WEAK! / RESISTED over hits
- 17 screen effects between map and battle (shattering glass, sword slash, burning away…) that run backwards
  on the way out, and a victory screen that counts up EXP, level-ups, money and items
- 735 map tiles, more than 300 ready-made 3D blocks and buildings, 48 people, 64 walking creatures and monsters, 60 battle monsters in 74 ready enemies and 62 troops and 19 painted battle/title scenes built in
- Pooled combat particles for movement, impacts, skills, magic, healing, guarding, states, and defeats
- Configurable class traits for stats, resistances, skill bonuses, equipment, and combat rules
- Shops with buy/sell, a soundtrack of 10 recorded songs, plus 17 songs, 8 jingles, over 80 sound effects and 12 background sounds made by the engine itself
- Presentation is project-driven: screen size, UI area, scale, fonts, font size, window color and opacity
  all come from the Database System tab

## Plugins

Projects embed plain-JavaScript plugins that run at game boot. Each plugin receives the `atlas`
engine bridge (`atlas.onMapLoad`, `atlas.onRender`, `atlas.onMessageText`, `atlas.setTransition`,
`atlas.registerCommand`, `atlas.startBattle`, …) and the `game` script API. Four built-ins ship with
every new project:

- **Atlas_Core** — shared plugin registry and helpers (colors, easing, tweens, RNG)
- **Atlas_TextCodes** — inline icons with `\i[n]`, `\c[n]` color codes, and BBCode (`[b]`, `[i]`, `[color]`, `[size]`) in messages
- **Atlas_Transitions** — transfer effects: fade, iris, curtain, slide (`Atlas.transition = 'iris'`)
- **Atlas_Weather** — rain, storm, snow and fog overlays, per-map or scripted (`Atlas.weather('rain', 6)`)

## Developing the engine

Want to help? Start with [CONTRIBUTING.md](CONTRIBUTING.md). You don't need to be a programmer.

Using RPGAtlas needs no tooling at all. Contributing to the engine uses a modern toolchain (Node 20+, and
Rust for the desktop app). The desktop app is the only supported way to run the editor; the pages also
load in a plain browser only so that the automated tests can drive them.

```
npm install
npm run package:exe # rebuild RPGAtlas-Desktop.exe (do this after every change)
npm test           # engine test suites (node --test)
npm run test:unit  # vitest unit tests
npm run test:e2e   # Playwright smoke + golden-image render tests
npm run build      # production build in dist/ (verbatim runtime passthrough)
npm run typecheck  # TypeScript (new code is TS; legacy JS migrates per phase)
npm run lint
```

The eight-phase "Atlas HD" overhaul that produced 1.0 is documented in
[`docs/PRODUCTION_ROADMAP.md`](docs/PRODUCTION_ROADMAP.md) (with per-phase specs beside it) —
see [`docs/architectural_overview.md`](docs/architectural_overview.md) for how the codebase
fits together.

## Code structure

TypeScript modules under `src/` hold the engine (`src/engine/` — scenes, interpreter, state),
the editor (`src/editor/` — map editor, database, dock workspace, tools, importers), the
three.js HD-2D renderer (`src/renderer/`), shared services (`src/shared/`), and the storage
platform adapters (`src/platform/` — browser and Tauri). The procedural asset/audio/data
generators remain classic scripts under `js/` (`assets.js`, `sfx.js`, `data.js`) alongside
`js/editor/project-io.js` (persistence/export) and `js/standalone-template.mjs` +
`js/build-manifest.mjs` (the shared export/packaging pipeline). Shared engine services such
as `Assets`, `RA`, and the plugin bridge remain stable globals for plugin compatibility.

## Publishing a game

Choose **File > Export Standalone Game** to build the current project as:

- **Windows game** — one `.exe` that opens in its own window, with its own icon and saves. Nothing to
  install, and you need no extra tools to make it.
- **Web page** — one cross-platform `.html` file that opens directly in a modern browser.
- **Web zip** — for itch.io or your own website: `index.html` at the zip root (itch.io's HTML5 layout) plus a web-app
  manifest, icons, and an offline service worker: host it anywhere static and players can install
  it like an app and replay offline.

Players do not need RPGAtlas, the editor, a local web server, or a separate project file.
A Windows game keeps its save slots on the player's computer; a web game keeps them in the player's
browser. Windows games are unsigned, so Windows may show a security warning for downloaded copies. Full guide: [Publishing Your Game](wiki/Publishing-Your-Game.md).

## Project format

Everything lives in one JSON document, written into your game folder as `game.rpgatlas` (see
[Your game is a folder](#your-game-is-a-folder)):

```
system      – title, start position/transparency, party, gold, currency, switch/variable names,
              screen & UI size, scale, fonts, window opacity, system sounds/music, battle view
states      – battle states: per-turn HP %, act restriction, duration, colors & icons
assets      – stable references for shared custom assets
actors      – name, class, level, sprite, starting equipment
classes     – base stats, per-level growth, traits, equipment permissions + skill learnings
skills      – icon, physical / magical / heal, power, MP cost, scope
items / weapons / armors – icon, effects, prices and parameters
enemies     – stats, rewards, weighted action list, procedural sprite + tint
troops      – enemy groups for battles
maps        – 4 tile layers, shadow + passability-override grids, events
plugins     – name + JS code + enabled flag, run in order at game boot
customChars – sprites built in the Character Generator
```

Projects created with the engine's pre-rebrand release (Driftwood Engine) open and migrate
automatically — autosaves, save slots, and bundled plugins are all carried forward.

## Files

```
index.html        editor shell          js/assets.js       procedural tiles/sprites/battlers
play.html         player shell          js/sfx.js          sound player (sounds and songs: js/sound-*.js)
css/editor.css    editor theme          js/data.js         schema, defaults, sample game
css/play.css      game windows          src/engine/        player runtime (TS modules)
docs-site/        rendered docs         src/editor/        editor (TS modules)
wiki/             documentation source  src/renderer/      three.js HD-2D renderer
scripts/          build & packaging     src/shared/        services shared by both
```

## License

RPGAtlas is free software, licensed under the **GNU General Public License v3.0 (or later)** —
see [`LICENSE`](LICENSE). You can use, study, share, and modify it; if you distribute a modified
engine, share your changes under the same license.

**Your games are yours.** The content you create — maps, story, database entries, characters,
custom art — is not covered by the engine's license. Exported games bundle the engine runtime,
which remains GPL-licensed; since exports are plain, readable HTML/JS, the source-availability
requirement is satisfied by the export itself. Sell your games, no credit required.
