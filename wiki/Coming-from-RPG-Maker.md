# Coming from RPG Maker MZ / MV

Already made a game in **RPG Maker MV** or **MZ**? You can bring it straight into RPGAtlas. The
importer reads your own project, converts the maps, database, and events into RPGAtlas's own format,
and hands you a plain-language **report** of what came along and what to do next. Nothing is ever
thrown away silently, and your original project isn't touched.

This page is the friendly guide to that move: what to expect, how to do it, and where the two
engines line up.

> **Only your *own* project works.** RPGAtlas unlocks encrypted artwork with the key stored in your
> own project, exactly as RPG Maker does. There's no way to import a game you don't have the project
> for — and that's on purpose.

---

## How to import

1. In RPGAtlas, choose **File ▸ Import from RPG Maker…**.
2. Point it at your game. Two ways:
   - **Choose Folder…** — pick the game's project folder (the one with a **`data`** folder inside).
   - **Choose .zip File…** — pick a `.zip` of that folder. Handy for moving a project between computers.
3. Watch the little progress bar — reading, converting, building, done.
4. Read the **import report** when it pops up, then press **▶ Playtest (F5)** to try your game.

Your current RPGAtlas project is **replaced** by the import, so if you have unsaved work, use
**File ▸ Export Project As File…** to back it up first.

---

## The import report

When the import finishes you get a report — and you can reopen it any time from
**File ▸ Import Report**. It's written in plain words, not error codes, and it's organized as:

- **🎉 Everything that came along** — a quick count of maps, heroes, skills, items, enemies,
  battle groups, common events, switches, variables, pictures, and music and sound files.
- **✏️ Came in a little differently** — things that converted but aren't a perfect 1:1 match.
- **⏳ Saved for a later update** — things RPGAtlas can't convert *yet*. They're kept, not deleted.
- **📦 Left out on purpose** — things RPGAtlas deliberately does differently.
- **🔌 Add-ons (plugins)** — every plugin from your game, with honest guidance (see below).

**Save it or copy it.** The report has **💾 Save as Text…** and **📋 Copy** buttons, so you can
keep a checklist of anything you want to touch up by hand, or paste it into a question if you get
stuck.

---

## What comes across

| In RPG Maker | Becomes in RPGAtlas |
|---|---|
| Maps, layers, and their events | Maps with their layout, passability, and events |
| Tilesets (passability, terrain tags, bush/ladder/counter/damage flags) | RPGAtlas tilesets with the same tile behaviors |
| Actors, Classes, Skills, Items, Weapons, Armors | The matching **Database** entries |
| Enemies and Troops | Enemies and battle groups |
| States (poison, stun, buffs…) | **States** |
| Common Events | Common Events |
| Tilesets, characters, faces, enemies, icons, pictures and audio files | Pictures and sounds in your game, already in use |
| Switches and Variables (with their names) | Switches and Variables |
| System settings (title, party, starting position, sounds) | **Database ▸ System** |
| Animations (MV sheet animations) | Real flipbook battle animations |
| Sounds & music (BGM, BGS, ME, SE, volume/pitch/pan) | The RPGAtlas audio system |
| The Luck stat (LUK) | The eighth battle stat — nudges ailment/debuff odds, just like RM |
| Dual wield (two-weapon fighting) | A second weapon slot on dual-wield heroes |
| Autosave | The dedicated Autosave slot (written after map moves and won battles) |
| Menu commands & item categories | The pause menu shows your picks; the item menu gets Items / Weapons / Armor / **Key Items** tabs |
| Key items | Real key items — their own tab, and they can't be used up by accident |

A **terminology cheat-sheet**, if the words are new:

| RPG Maker word | RPGAtlas word |
|---|---|
| Actor | Hero / character in the Database |
| Troop | Battle group |
| Tileset A/B/C… | Tileset (one sheet per set) |
| Region ID | Zone / region (used for encounters) |
| Plugin | Add-on |
| Note tag | [Custom Values](The-Database#custom-values) (fields of your own, nothing to spell) |

---

## Add-ons (plugins)

RPG Maker plugins are little JavaScript programs written for RPG Maker's own insides — RPGAtlas
**can't run their code**, but the import now **converts every one into an Atlas plugin**. Each
add-on from your `js/plugins.js` becomes an entry in **Tools ▸ Plugin Manager** (with a
*from RPG Maker* badge) that keeps:

- the add-on's **name and its original author's credit** (read from the plugin's own `@author`
  tag — converting never takes a name off someone's work),
- **every setting** you had chosen, readable in the plugin and at `atlas.rm.plugins` for plugin
  writers,
- the **original code as clearly-marked reference text** (when the `.js` file was in your project
  folder and isn't huge) — carried along so it's never lost, but **never executed**.

The report still gives honest guidance about the add-on's *behavior*, one of four things:

- **✅ Atlas already does this** — e.g. a quest journal → the built-in **Quests** panel.
- **🔷 Atlas has something close** — e.g. a message or battle add-on.
- **▫️ Atlas doesn't do this — your game still plays** — e.g. pixel movement, lighting, custom HUDs.
- **❔ Settings kept, but it won't run** — an add-on RPGAtlas doesn't recognize.

RPGAtlas **never runs RPG Maker plugin code** — it reads it as text only. The converted Atlas
plugin is a faithful shell of credits + settings; if the add-on was doing something important to
your game, the report points you at the closest built-in feature (or a plugin writer can rebuild
its behavior with the Atlas plugin API, with everything they need already inside the shell).

---

## Script snippets

Some RPG Maker events use tiny bits of JavaScript — a **Script** command, or a **Conditional
Branch** that asks its question in code. RPGAtlas understands the most common, **read-only** ones:

- `$gameSwitches.value(n)` — is a switch on?
- `$gameVariables.value(n)` — a variable's value.
- `$gameParty.size()` / `.gold()` / `.members()` / `.hasItem(id)` — party facts.

Those convert and **run for real**, so a branch like *"is switch 3 on and variable 1 above 5?"*
picks the right path in your game. For your safety, imported scripts only ever **read** game data —
a snippet that *changes* data (like `setValue` or `gainGold`), or reads something RPGAtlas doesn't
have yet, is listed honestly in the report and left out. Your game keeps playing either way.

---

## Your artwork and music

The pictures and sounds your game uses come along by themselves:

- **Map tiles**, with water that moves, waterfalls, roofs and walls that join up.
- **Characters** and their **faces**, **monsters**, and **item icons**.
- **Pictures**, battle backgrounds, scrolling backgrounds, battle animations and the **title picture**.
- **Music, background sounds and sound effects.**

They are listed in **Tools ▸ Resource Manager ▸ Your Art**, tagged **rpg-maker**. Files your game never uses
are left where they are. If a file is missing, the report says so, and you can add it by hand.

An RPG Maker map starts out flat, the way you made it. Press **Play it in 3D** under the map to give it
depth and light, then build on it with [3D pieces](Building-in-3D).

---

## Re-importing later

RPGAtlas keeps getting better at converting RPG Maker projects. If you imported a game a while ago
and something was **"saved for a later update"**, just run **File ▸ Import from RPG Maker…** on the
same folder again. The new report has a **🔁 banner** that tells you how many of those waiting
things now come across — a re-import is a safe way to pick up whatever RPGAtlas has newly learned.

(Re-importing replaces the project, so export a backup first if you've done hand-editing you want to
keep.)

---

## If something looks off

- **Some tiles are missing?** Their image wasn't in the project folder. Check the report for
  "some map tiles", put the file back into `img/tilesets`, and import again.
- **An event does nothing at a certain step?** Check the report's **⏳ Saved for a later update**
  list — that command may be waiting on a future update. It's kept, so it'll light up when support
  lands and you re-import.
- **The import didn't work at all?** RPGAtlas says so plainly and changes nothing on your computer.
  Make sure you picked the folder with a **`data`** folder inside (or a `.zip` of it). More help in
  [Troubleshooting & FAQ](Troubleshooting-and-FAQ).

---

**See also:** [Migration Guide](Migration-Guide) (how RPGAtlas upgrades its *own* project files) ·
[The Database](The-Database) · [Events](Events) · [Plugins](Plugins)

**Next:** [Make Your First Game →](Your-First-Game)
