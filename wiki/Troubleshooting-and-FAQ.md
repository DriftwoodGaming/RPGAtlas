# Troubleshooting & FAQ

Quick fixes for the snags people hit most. If your problem isn't here, check the
[Resources & Glossary](Resources-and-Glossary) or the project's `README.md`.

---

## Starting up

### Nothing happens when I start RPGAtlas
RPGAtlas needs Microsoft's **WebView2**, which Windows 10 and 11 normally have already. If the window stays
empty or never appears, install it from Microsoft (search for "WebView2 Runtime") and start RPGAtlas again.

### "Windows protected your PC" / unknown publisher
Expected: the app is **unsigned**. Click **More info ▸ Run anyway**. See
[Installation & Setup](Installation-and-Setup#windows-protected-your-pc--unknown-publisher).

---

## My work

### Where is my project saved? Will I lose it?
In the folder you picked when you made it, in a file called `game.rpgatlas`. RPGAtlas saves there as you
work. Copy the whole folder somewhere safe now and then, such as a USB stick or a cloud drive. See
[Your Game Is a Folder](Your-Game-Is-a-Folder).

### I moved to another computer
Copy your game's folder across, then choose **Open Project** in the Project Manager.

### Undo only goes back so far
Undo/redo is generous (full-map history for tiles, shadows, heights, passability, and events) but not
infinite. Copy your game's folder at milestones.

---

## Maps & assets

### My custom art doesn't appear in the editor
- Choose **Tools ▸ Open import-assets Folder…** and check that your files are in the **folder that
  fits**: `tilesets`, `actors`, `faces`, `enemies` and so on.
- Pictures must be PNG, WebP or JPG. Sounds must be OGG, MP3, WAV, M4A or FLAC.
- **Switch back to RPGAtlas** after pasting. It brings new files in when its window comes to the front.
- **Tools ▸ Resource Manager ▸ Your Art** lists files that need help, with the reason. **Look Again** there
  tries once more, and puts back anything your game uses but lost.
- The whole guide is in [Adding Your Own Art and Music](Adding-Your-Own-Art-and-Music).

### The player can walk through a wall (or can't cross a bridge)
Passability comes from the topmost tile, but you can fix any cell directly: switch to
**Passability mode** and click the tile to cycle auto → block → pass. For custom tiles, filename
suffixes like `.pass` and `.terrain` set defaults. See
[Maps & Tiles](Maps-and-Tiles#passability--where-the-player-can-walk).

### Trees and people look squashed on my 3D map

Open **Database ▸ System ▸ Screen** and set **Characters** and **Props** to **Face the screen**. See
[Building in 3D](Building-in-3D#trees-and-people-look-squashed) for all four choices.

### There is a big sky around my map when I play
The map is in 3D, and the camera sees past its edge. In the **Light** tab, set **Past the edge of the map**
to **Never show it** for a view like RPG Maker's, or choose **Turn 3D off for this map** for the flat look.
See [Maps & Tiles](Maps-and-Tiles#no-sky-around-the-map).

### My HD-2D map looks flat / like normal 2D
HD-2D is **opt-in per map** (enable it in Map Properties) and **falls back to flat 2D** on devices
that can't run WebGL2. Heights only extrude in HD-2D maps. See
[Maps & Tiles](Maps-and-Tiles#hd-2d-heights).

---

## Events

### My event does nothing / the wrong page runs
- Check the **trigger** — Action Button needs the player to face it and press Z/Enter; Player Touch
  needs them to step on it.
- Remember pages resolve **last-match-wins**. If a later page's conditions are met, it overrides
  earlier ones. See [Events](Events#pages-and-conditions).

### The game froze during a cutscene
An **Autorun** page with no end condition runs forever. Make the page flip a **switch/self-switch** at
its end, and add an empty page whose condition is that flag, so the event stops. See
[Events](Events#triggers--what-starts-an-event).

### A chest gives its item every time
You're missing the **self-switch**. Set Self-Switch A = ON after the reward, and add a second page
conditioned on Self-Switch A being ON. See
[Events](Events#recipes).

---

## Battles

### Battles are too hard / too easy
Tune enemy **stats and rewards** and your **class growth** in the [Database](The-Database). Playtest a
fresh party through the area. See [Battles & States](Battles-and-States#tips-for-fun-fair-combat).

### Random encounters never happen (or happen constantly)
Encounters and their **rate** live in **Map Properties**, and the map needs **troops** assigned. A
lower rate means *more* frequent battles. See [Maps & Tiles](Maps-and-Tiles#random-encounters).

---

## Accessibility

Every game made with RPGAtlas ships with these player-side options (in-game **Options** menu, saved
per player, no authoring needed):

- **Reduced Motion** (Auto / On / Off) — stills screen shake, battle sprite bobbing and lunges,
  HUD flash effects, halves full-screen flashes, and thins weather particles. *Auto* follows the
  player's operating-system "reduce motion" setting.
- **Text Size** (Small / Normal / Large / Huge) — scales dialogue and menu text over the game's
  authored base font size.
- **Colorblind Assist** — switches HP/MP gauges to a colorblind-safe orange/sky-blue palette,
  and the better/worse colors in the Equip and Status menus to blue and orange (damage and healing popups always carry explicit −/+ signs, so color is never the only signal).
- **Picture Size** (Automatic / Fill Screen / Sharp Pixels / Original) — how big the game is in its
  window. *Automatic* is what the author chose in Database ▸ System ▸ Screen.
- **3D Detail** (Automatic / High / Low) — how finely 3D maps are drawn in a big window. *Automatic*
  follows the screen and lowers itself on a computer that can't keep up. After a short slowdown it gets
  sharp again by itself, in less than a minute.
- **Window Color** and **Window Transparency** — the player's own look for message boxes and menus.
  *Back to the Game's Own Look* undoes both.
- **Remember Last Choice** (Off / On) — battle lists open on the last command, skill, item and target.
- **Battle Speed** (Normal / Fast / Fastest) — how long battle messages and moves stay on screen.
- Screen Shake (Off / Reduced / Full) and per-channel volume sliders have been there since earlier
  releases.

Editor side: **Help ▸ Interface Language…** also sets a **UI Font Size** (90–125%) for the
editor chrome on this device.

---

## Performance

### How do I see what my game's frame rate is?
Press **F3** during play (playtest or an exported game), or add `?perf=1` to the player URL. The
performance overlay shows fps, frame time (average and 95th percentile), the engine's per-frame work
time, HD-2D draw calls and triangles, live GPU resource counts, and JS heap use (Chromium browsers).
Press F3 again to hide it.

### My HD-2D map is slow on an older machine
Every HD-2D feature is a per-map toggle in **Map Properties** — shadows, water reflections, SSAO,
depth of field, and bloom are the heaviest. Turn them off map-by-map, or lower the game's screen
size in the **Database ▸ System** tab. The engine is tuned to hold 60 fps at 1080p on integrated
GPUs with everything on, but very old GPUs (or browsers with hardware acceleration disabled —
check the overlay's frame time) may need trimming.

### Does a huge map hurt performance?
Big maps are fine: terrain renders in view-culled chunks, so a 160×160 map with hundreds of events
holds the same frame budget as a small one (this is enforced by an automated stress test). What
*does* add up is hundreds of **parallel-trigger events running long command loops** — prefer
touch/action triggers where possible.

---

## Publishing

### My exported EXE triggers a virus/security warning
Exported games are unsigned, so SmartScreen/antivirus may flag downloaded copies. Players use **More
info ▸ Run anyway**, or you can share the **web page** instead. See
[Publishing Your Game](Publishing-Your-Game#the-unsigned-exe-warning).

### Players say their saves disappeared
- **Windows game:** saves belong to the game's **title** on that computer. If you rename your game, the
  new version starts without the old saves.
- **Web page or website:** saves are **per browser**. If a player switches browsers or clears data, their
  saves go with it.
- A player who moves from the web version to the Windows game starts fresh.

### An exported Windows game doesn't open
Games need Microsoft's **WebView2**, which Windows 10 and 11 normally have already. If it is missing, the
game says so. Install "WebView2 Runtime" from Microsoft and start the game again.

---

## Frequently asked

**Do I need to know how to code?** No. Maps, events, and the database cover full games. Code (via
[Plugins](Plugins) or the Script command) is optional.

**Does it cost anything?** No. RPGAtlas is free and open-source (GPL-3.0).

**Can I sell games I make?** Yes — your content is yours, no credit required.

**Does it work offline?** Yes. Once you have the folder, nothing needs the internet. When there is a
connection, RPGAtlas looks for a new version of itself as you open a game; you can
[turn that off](Installation-and-Setup).

**Can I use my own music or art?** Yes, both. Paste your files into your game's `import-assets` folder
and pick them anywhere you would pick a built-in one. See
[Adding Your Own Art and Music](Adding-Your-Own-Art-and-Music).

**Where do old Driftwood Engine projects go?** They open and migrate automatically — autosaves, save
slots, and bundled plugins all carry forward.

**Next:** [Resources & Glossary →](Resources-and-Glossary)
