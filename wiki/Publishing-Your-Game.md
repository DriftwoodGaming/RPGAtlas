# Publishing Your Game

When your game is ready for other people, you **export** it into a single self-contained file.
Players don't need RPGAtlas, the editor, a local server, or your project file — just the export.

---

## Export from the editor

Choose **File ▸ Export Standalone Game** and pick a format:

| Format | What it is | Best for |
|---|---|---|
| **Windows game** (`.exe`) | One file that opens your game in its own window, with its own icon and its own saves. You choose where to put it; there is nothing else to install. | Windows players, itch.io downloads |
| **Web page** (`.html`) | One cross-platform file that opens directly in any modern browser. | Direct sharing — Mac, Linux, Chromebooks, Discord, game jams |
| **Web zip** (`.zip`) | The game plus a web-app manifest, icons, and an offline service worker, zipped with `index.html` at the root — exactly the layout itch.io's HTML5 uploader expects. Hosted anywhere, players can **install it like an app** and **replay offline**. | itch.io, your own website, any static host |

Each one holds the engine and **only the custom assets your project actually uses**. A Windows game is
about 10 MB bigger than the web page, because it brings its own window program along.

---

## What players experience

- They **don't install anything**. The Windows game opens in its own window; the web versions need a
  modern browser.
- **F11** or **Alt+Enter** fills the screen, and the game remembers it for next time. To start every
  player that way, tick **Start in full screen** in Database ▸ System ▸ Screen.
- **Save slots** (the game has three) stay on the **player's own computer**. The Windows game has its own
  place for them; the web versions use the player's browser.
- **Keep your game's title** once people are playing. Saves are found by title, so a renamed game starts
  without them. Replacing the `.exe` with a newer version of the same title keeps them.
- Nothing phones home; the game runs entirely on their machine.

---

## Multiplayer games

If you turned on **Play Together** (Database ▸ Multiplayer), every export — the web/itch PWA zip,
the web page, and the Windows game — **carries it automatically**. Players get the **Play
Together** button on the title screen; a single-player game (the default) never shows it and is
byte-for-byte the same as before.

Two things to double-check before you ship a multiplayer game:

- **Play server address.** A play server hosts **one game**, so your game needs a server
  running *your* project. Fill in the `wss://` address of a Beacon server you run — starting
  one is a single command (see **[Hosting a World](Hosting-a-World)**). Left blank, the game
  points at Driftwood's free relay — but that hosts Driftwood's own demo game, not yours, so
  a shipped game should always have its own address here.
- **Chat mode.** It's off by default (emotes + preset phrases). Turn on free-text only if you're
  comfortable with players typing — it's filtered, with mute/report/kick built in. For a page to
  show a parent or teacher, see **[Online Safety](Online-Safety)**.

---

## The unsigned-EXE warning

The exported Windows game is **unsigned** (code-signing certificates cost money). Windows
SmartScreen may show a security warning for downloaded copies — players click **More info ▸ Run
anyway**. If that worries your audience, the **web page** sidesteps it entirely.

---

## Distribution ideas

- **itch.io** — upload the **Web (.zip)** build as an HTML5 game ("This file will be played in the
  browser" → done), or offer the EXE/HTML as downloads. The most popular home for indie RPG-maker
  games.
- **Your own site / any static host** — unzip the Web build onto GitHub Pages, Netlify, or any
  web server. Visitors on Chrome/Edge/Android get an "install app" option, and the game keeps
  working offline after the first visit.
- **A direct file** — share the single HTML (or EXE) via Discord or cloud storage.
- **Game jams** — the single-file HTML build is ideal for quick judging.

### Linux and Mac

Share the **web page** or the **web zip**: they play the same game in a browser. If you know your way
around a terminal and have the Rust toolchain, `node scripts/package-game-exe.mjs MyGame.json`, run from
the RPGAtlas source on that system, builds a program for it.

---

## Before you ship: a quick checklist

- [ ] **Game Title** set in [Database ▸ System](The-Database#system) (it names the file).
- [ ] **Language of the game's menus** in [Database ▸ System](The-Database#system) fits the language you wrote in.
- [ ] **Start position** set, on a walkable tile.
- [ ] Playtested from a **fresh start** to the end.
- [ ] Every **Transfer** has a matching way back (no soft-locks).
- [ ] **Autorun cutscenes** end by flipping a switch (so they don't loop or freeze the game).
- [ ] Saved a **`.json` backup** of the project (your master copy — keep it safe).
- [ ] Tested the **actual export**, not just the in-editor playtest.

---

## Licensing, briefly

The engine is GPL-3.0, but **your content is yours** — sell your games, no credit required. Because
exports are plain, readable HTML/JS, the engine's source-availability requirement is satisfied by the
export itself. More in [Resources & Glossary](Resources-and-Glossary#licensing-in-plain-language).

**Next:** [Troubleshooting & FAQ →](Troubleshooting-and-FAQ)
