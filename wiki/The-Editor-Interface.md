# The Editor Interface

The editor (`index.html`) opens in **Atlas Studio**: one big map you edit in 3D or flat, with task tabs
along the top, a picture Library along the bottom, and an Outline and Settings on the right.
**[Building in 3D](Building-in-3D)** is its guide.

**View ▸ Classic Editor Layout** switches to the classic RPG-maker layout, and back again: a **menu
bar** along the top, an **icon toolbar** with one-click actions, and a **dockable workspace** of panels
(Maps, Tiles, Map) below. Both layouts edit the same project. The rest of this page describes the classic
layout; the panels, tools, layers and big managers work the same in Studio.

| In the classic layout | In Atlas Studio |
|---|---|
| Toolbar ▸ **Save** | **Save**, beside Undo and Redo |
| Toolbar ▸ **Open import-assets Folder**, **Resource Manager**, **Plugin Manager**, **Database** | **Import**, **Resources**, **Plugins** and **Database**, at the top right |
| Map mode, the Tiles panel | **Ground** tab, Library ▸ **Tiles** |
| Height mode | **Ground** tab ▸ **Height** |
| Event mode | **Events** tab |
| Passability and Regions modes | **Rules** tab |
| HD-2D Viewport (`F2`) | The map itself: choose **3D** |
| Lights and HD-2D settings | **Light** tab |
| Advanced Map Editor: layers | **Outline**, while the Ground tab is open |
| Advanced Map Editor: stamps | Library ▸ **Mine** |
| Advanced Map Editor: zones | **Rules** tab ▸ **Zones** |
| Automap rules, Terrain Studio | **Ground** settings, or the **Map** menu |

---

## The dockable workspace

The Maps, Tiles, and Map views are **panels** you can rearrange freely:

- **Drag a panel by its tab** to move it. Drop it on the **center** of another region to add it there
  as a tab; drop it near a region's **edge** to split that region; drag it **out** (e.g. onto the
  menu bar) to pop it into a **floating window** you can move and resize.
- **Drag the dividers** between panels to resize them.
- Your arrangement is **saved automatically** and restored next time you open the editor.
- The **View** menu shows/hides the Maps and Tiles panels, focuses the Map, cycles focus with `F6`,
  **Resets** the layout to default, and **saves/loads named layouts**. Every one of these is also in
  the Command Palette (`Ctrl+P`).

---

## Themes

**View ▸ Theme** changes the colors of the whole editor, in both layouts. Click a theme to try it on, then
choose **OK** to keep it or **Cancel** to go back.

- **Dark:** Atlas Night (the usual look), Midnight, Steel, Deep Ocean, Forest, Ember, Grape, Cherry, Retro
  Terminal, and High Contrast, which is the easiest to read.
- **Light:** Daylight, Parchment, Mint and Cherry Blossom.
- **My Theme:** pick your own background, text, button and highlight colors. Text that would be hard to
  read on them is made clearer by itself.

The theme belongs to this computer, not to the project, and it never changes your game. For how the menus
and windows *inside* your game look, see [The Database](The-Database).

---

## Languages

**Help ▸ Interface Language…** changes the language of the editor: English, Spanish, French, German,
Japanese, Traditional and Simplified Chinese, Portuguese, Korean, Italian or Russian. RPGAtlas saves your
game and opens it again in the new language.

A few things stay in English: the tutorials, the patch notes, the Console, and the names of the built-in
art, sounds, skills, gear and monsters. Everything you write yourself stays exactly as you wrote it.

The language belongs to this computer. The language of your **game's** menus is a setting of the game, see
[The Database](The-Database#system).

---

## The live HD-2D Viewport

Press **`F2`** (or **View ▸ HD-2D Viewport**) to dock a panel that renders the current map through the
game's real HD-2D (three.js) engine, using that map's own HD-2D settings. It's a full workspace panel —
split it beside the map, tab it, or float it — and it updates **live** as you paint tiles, edit heights,
place events, or change **Map Properties**.

- **Fly the camera** — it's independent of the in-game camera. **Drag** to pan across the map, **scroll**
  the wheel to zoom toward the cursor, and **Shift-drag** (or **right-drag**) to change the camera tilt.
  **Reset view** re-centers it. None of this changes the map's saved HD-2D tilt.
- **Place point lights with drag gizmos** — **double-click** empty space to drop a light where you click,
  **drag** its handle to move it in the scene, and use the inspector at the bottom to set its **colour**
  and **radius** or **Delete** it. (Lights only glow when **Point lights** is enabled in Map Properties;
  you can also still create lights as events named `light #rrggbb radius`.)

The viewport needs WebGL2; on a computer without it the panel shows a short notice instead.

---

## The World View

Press **`F3`** (or **View ▸ World View**) to dock a bird's-eye graph of your whole game. Every map is a
node; every **Transfer Player** command becomes an arrow between maps, parsed live from your events — so
the picture always matches the game.

- **Arrange it** — **drag** a map node to move it; its spot is saved on the map. **Auto-arrange** re-lays
  everything out, and **Ctrl+scroll** zooms.
- **Navigate** — **click** a map to select it (and edit its **Notes** in the inspector), **double-click**
  to open it in the editor.
- **Re-link connections** — **drag** the small **↻** handle on an arrow onto another map to retarget every
  Transfer command behind that link at once. Arrows to a deleted map are flagged as broken.

---

## The Advanced Map Editor

Press **`F4`** (or **Advanced ▸ Advanced Map Editor**) to dock the power-mapping panel: unlimited
layers with groups/opacity/blend, smart terrain brushes, reusable stamps, gameplay zones, and
IF/THEN **Automap rules** — all on the same map the classic panels edit, sharing one undo history.
It has [a whole page of its own](Advanced-Map-Editor).

## The menu bar

| Menu | What lives there |
|---|---|
| **File** | New Project, Open/Save Project (`.json`), Export Standalone Game (`.exe`/`.html`) |
| **Edit** | Undo, Redo, Cut, Copy, Paste |
| **Mode** | Switch between **Map**, **Event**, **Passability**, and **Height** modes |
| **Draw** | Choose a drawing tool (Pen, Eraser, Rectangle, Circle, Fill, Shadow Pen) |
| **Layer** | Choose which layer you're painting (Auto, Ground, Decor, Decor 2, Overhead) |
| **Advanced** | The [Advanced Map Editor](Advanced-Map-Editor): panel, Terrain Studio, Automap rules, brush flip/rotate, stamps |
| **Scale** | Zoom level for the canvas |
| **View** | Show or hide panels, save panel layouts, pick a color **Theme** for the editor, and switch between Atlas Studio and the classic layout |
| **Tools** | The big managers: Database, Plugin Manager, Audio Manager, Event Searcher, Resource Manager — plus the **Command Palette** |
| **Generators** | The Character Generator, quick links and the searchable [Generator Hub](Generators) for names, lore hooks, batch copying, and saved favorites |
| **Game** | Set Start Position, Playtest, and game-wide settings |
| **Help** | Newest-first Patch Notes, Quick Help, **Detailed Tutorials** (step-by-step guides: multiplayer servers, the Advanced Map Editor, map properties, events, exporting), [Check for Updates](Installation-and-Setup), and About RPGAtlas |

The **icon toolbar** duplicates the most common actions so they're always one click away, including
the **▶ Playtest** button.

---

## The four modes

You're always in exactly one mode. Modes decide what clicking the map *does*.

| Mode | What you do | Key idea |
|---|---|---|
| **Map** | Paint tiles to build the world | Most of your time is spent here |
| **Event** | Double-click a cell to create/edit an event; drag events to move them | Where *things happen* — see [Events](Events) |
| **Passability** | See ○/✕ per tile; click to override (auto → block → pass) | Controls where the player can walk |
| **Height (HD-2D)** | Paint per-tile elevation; raised tiles extrude into 3D in HD-2D maps | Optional; see [Maps & Tiles](Maps-and-Tiles#hd-2d-heights) |

---

## Drawing tools (Map & Height modes)

| Tool | Shortcut | What it does |
|---|---|---|
| **Pen** | `Q` | Paint one tile at a time (click and drag) |
| **Eraser** | `W` | Clear tiles |
| **Rectangle** | `E` | Drag a filled rectangle |
| **Circle** | `R` | Drag an ellipse |
| **Fill** | `T` | Flood-fill a connected area |
| **Shadow Pen** | `Y` | Paint half-tile shadow quadrants (Map mode) |

In **Height mode**, keys `0`–`9` set the elevation value the tools paint.

---

## Layers

Maps are built from **four tile layers**, drawn bottom to top:

| Layer | Shortcut | Typical use |
|---|---|---|
| **Auto layer** | `` ` `` | The smart default — sorts terrain vs. decoration automatically |
| **Layer 1 — Ground** | `1` | Grass, dirt, water, floors |
| **Layer 2 — Decor** | `2` | Bushes, rocks, furniture |
| **Layer 3 — Decor 2** | `3` | A second decoration layer for stacking |
| **Layer 4 — Overhead** | `4` | Draws *above* the player — treetops, roof edges, archways |

Beginners can stay on **Auto layer** almost always. Reach for explicit layers when you want fine
control over what stacks on what, or to use the Overhead layer for things the player walks behind.

---

## Keyboard shortcuts at a glance

| Keys | Action |
|---|---|
| `Q` `W` `E` `R` `T` `Y` | Pen · Eraser · Rectangle · Circle · Fill · Shadow Pen |
| `` ` `` | Auto layer · `1`–`4` choose layer |
| `0`–`9` | Set the painted elevation (Height mode only) |
| `Tab` / `Shift+Tab` | Cycle to the next / previous mode |
| `+` / `-` | Zoom in/out · `Ctrl`+wheel zoom · `0` reset to 1:1 |
| **Right-click** | Pick the tile under the cursor. On a 3D piece: [its menu](Building-in-3D#the-right-click-menu) |
| `F1` | Open the **Database** |
| `F2` | Show the live **HD-2D Viewport** panel |
| `F3` | Show the **World View** map-connection graph |
| `F4` | Show the **[Advanced Map Editor](Advanced-Map-Editor)** panel |
| `X` `Y` `R` | Flip/rotate the brush (while the Advanced panel is focused) |
| `F5` | **Playtest** (save and run the game) |
| `F6` | Focus the next workspace panel |
| `Ctrl+P` | **Command Palette** — type a few letters of any editor command and press Enter to run it |
| `Ctrl+Z` / `Ctrl+Y` | Undo / Redo — **one history across everything**: map painting, events, Map Properties, and Database edits. Works inside the Database and Map Properties dialogs too (text boxes keep the browser's native text undo while you type). The Edit menu names the next step, e.g. *Undo — Database edit* |
| `Ctrl+X` / `Ctrl+C` / `Ctrl+V` | Cut / Copy / Paste |
| **Shift+drag** | Select a tile region (all layers + shadows + heights) |
| `Del` | Delete the selected event |

---

## The big managers (Tools menu)

| Manager | What it's for |
|---|---|
| **Database** | The data behind your game — actors, classes, skills, items, enemies, system settings. See [The Database](The-Database) |
| **Plugin Manager** | Add or edit JavaScript plugins. See [Plugins](Plugins) |
| **Audio Manager** | Listen to every built-in song, sound effect and background sound. See [Audio](Audio) |
| **Edit Game Text** | Every word of your game in one window, in story order. Search it, type to change it, or use **Replace All** to rename someone everywhere. Words inside scripts and plugins are listed too. The buttons after a line of dialogue add a line above it, add one below it (or press **Ctrl+Enter**), or remove it, and a click on the name beside it changes who says it. **Open event**, **Open dialogue** and **Open in Database** open on top, and closing them brings you back to the same line. **Undo** and **Redo** cover every step. |
| **Event Searcher** | Find message text or event names, or pick a switch, variable, item, map… and see everywhere it is used. The Database has a **Where used?** button that does the same |
| **Check My Project** (Game menu) | Lists mistakes in your game, such as a door to a deleted map or an Autorun event that never ends. Click one to go and fix it |
| **Playtest Inspector** (Game menu) | Shows your game's switches and variables while it runs, and lets you change them |
| **Resource Manager** | Look after the art you brought in, add an art pack, or save any built-in tile, character or battler as a PNG |
| **Character Generator** (Generators menu) | Compose original walking sprites (skin/hair/outfit/style). See [Characters & Custom Assets](Characters-and-Custom-Assets) |

---

## Selecting, copying, and pasting regions

Hold **Shift** and drag in Map mode to select a rectangular region. The selection grabs **all four
tile layers plus shadows and heights**. Copy it (`Ctrl+C`) and paste (`Ctrl+V`) elsewhere — perfect
for repeating a building, a forest patch, or a room. Events can be copied and pasted too.

**Next:** [Maps & Tiles →](Maps-and-Tiles)
