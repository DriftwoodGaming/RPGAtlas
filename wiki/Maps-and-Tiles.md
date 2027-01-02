# Maps & Tiles

Maps are the stage your whole game plays out on. This page covers building them well: layers,
passability, shadows, map properties, encounters, and the optional HD-2D height system.

> To put blocks, stairs, roofs and fences on a map, see [Building in 3D](Building-in-3D).

---

## Creating and managing maps

- **Add a map** from the map list. A project can have as many maps as you like, connected by
  [Transfer Player](Events#movement--the-world) events.
- **Map Properties** (the **Map** menu, or right-click a map in the list and choose **Edit Map**) lets you:
  - Rename and **resize** the map.
  - Set the map's **music**.
  - Choose the **weather on arrival**: rain, storm, snow, fog, none, or whatever the weather was before.
  - Configure **random encounters** (troops + rate).
  - Set **rules**: **No running here** makes everybody walk, and **No saving here** turns off Save in the menu.
  - Enable **HD-2D** rendering and its options (camera tilt, bloom, depth of field, fog, lights).

> Resizing keeps the tiles you've already painted where possible. It's safe to grow a map as your
> ideas grow.

---

## The four layers

Every map has four tile layers, painted bottom to top:

1. **Ground** — the base terrain (grass, floors, water).
2. **Decor** — objects sitting on the ground (rocks, bushes, furniture).
3. **Decor 2** — a second decoration layer for stacking detail.
4. **Overhead** — drawn *above* the player, so they pass *behind* it (treetops, roofs, arches).

### Auto layer (the easy mode)

With **Auto layer** selected (press `0`), RPGAtlas decides the right layer for each tile you paint —
terrain goes to Ground, decorations go above. For most maps you never need to leave Auto layer.
Switch to an explicit layer (`1`–`4`) only when you want precise control, especially for the
**Overhead** layer.

### Need more than four?

Press **`F4`** for the [Advanced Map Editor](Advanced-Map-Editor): unlimited extra layers with
groups, opacity, blend modes and tints — plus smart terrain brushes, reusable stamps, gameplay
zones you draw as shapes, and Automap rules that detail the map for you. It works on the same map
as the classic editor, and maps that never use it are saved exactly as before.

---

## Passability — where the player can walk

Passability decides which tiles block movement.

- **It's automatic by default.** The engine reads it from the tiles: the **topmost decoration tile**
  decides, and if there's none, the **Ground** tile does.
- **Tile filenames can declare passability** for custom art (see
  [Characters & Custom Assets](Characters-and-Custom-Assets#tile-filenames-control-passability)).
- **Override any cell** in **Passability mode**: click a tile to cycle **auto → force block →
  force pass → ledge**. Tiles show **○** (walkable), **✕** (blocked), or **⌒** (a **ledge**:
  never stood on — walking into it makes the character **jump across** to the tile beyond, when
  that landing tile is clear. Classic one-way cliff edges).

Use overrides for the little exceptions: a walkable bridge over water, a decorative fence the player
shouldn't cross, the impassable edge of the world.

### Playtest collision override

While testing from the editor with **▶ Playtest**, hold **Ctrl** to temporarily give the player
**Through** movement. You can walk across blocked tiles, collision zones, ledges, and solid events
to inspect a map quickly. Map boundaries still apply. This developer control is disabled in every
standalone or deployed game, so players cannot use it in a published build.

---

## Movement upgrades

- **Eight-direction movement** (Database > System > Map systems): optionally combine a held
  horizontal and vertical direction into one diagonal grid step. Keyboard, D-Pad, and analog-stick
  input all work; both neighboring cardinal tiles must be open, so the player cannot cut through
  blocked corners. Existing projects and new games keep four-direction movement until you enable it.
- **Click / tap to move:** players can click anywhere on the map and the engine **pathfinds**
  there, walking around obstacles. Clicking a talkable NPC walks up to it and starts the
  conversation. Any arrow press, or Cancel, stops the walk.
- **Party followers** (Database ▸ System ▸ Map systems): the other party members trail the leader
  around the map and snap along through transfers.
- **Vehicles:** configure a **boat** (shallow water), **ship** (any water), and **airship** (flies
  over everything, lands on open ground) in Database ▸ System — each needs a sprite (three
  built-in vehicle sprites ship with the engine) and a starting map/dock. Face a vehicle and press
  the action key to board; press it again to disembark. Riding music is optional per vehicle.
  An event set to **Same as player** stops a boat or a ship, and one with the **Player touch** trigger starts when you
  sail into it, so a whirlpool can close off part of the sea until a switch is on. (Airships fly over
  events.) The **Whirlpool** picture is made for this; the sample game's Lantern Sea shows how.
- **Jumping:** the `jump` move-route step hops an event or the player 2 tiles forward with an arc.

---

## Regions — numbered zone tags

**Rules ▸ Regions** paints invisible **zone numbers (1–63)** onto tiles —
digits set the id, `-`/`=` step it, right-click picks up the id under the cursor, the Eraser
clears. The buttons above the map paint with the pen, a rectangle, a circle or a fill.
Regions do nothing by themselves; they *drive* other systems:

- **Region encounter pools** (Map Properties): give a region its own troop list — swamp monsters
  in the swamp, bats near the cave — while the rest of the map keeps the default pool.
- **The “Player Region” event condition**: branch events (or graphs) on the zone the player is
  standing in.

---

## Shadows

The **Shadow Pen** (`S`, in Map mode) paints **half-tile shadow quadrants**, exactly like the
classic makers. Drop shadows along the west and south sides of walls, cliffs, and buildings to give
your maps depth and a hand-crafted look.

---

## Random encounters

Instead of (or alongside) fixed [Start Battle](Battles-and-States) events, a map can throw random
battles as the player walks:

1. Open **Map Properties** for the map.
2. Turn on encounters and add one or more **troops**.
3. Set an **encounter rate** (lower = more frequent).

Pair this with safe maps (towns) that have *no* encounters so players get a breather.

---

## HD-2D heights

RPGAtlas has an optional **HD-2D** rendering mode: a tilted perspective camera with extruded terrain,
billboard sprites, bloom, depth of field, distance fog, and point lights — reminiscent of modern
"2D-HD" remakes. It's **per-map and opt-in**, and falls back to the classic flat 2D renderer
automatically if a device can't run it.

### Painting heights

1. Switch to **Height mode** (the **Mode** menu).
2. Press a number key `0`–`9` to choose an elevation value.
3. Paint with the same **Pen / Rectangle / Circle / Fill** tools.

Raised tiles **extrude into 3D blocks** when the map is rendered in HD-2D — instant cliffs, plateaus,
and raised walkways.

Turn on **Cliff auto-texturing** in Map Properties (HD-2D section) to sculpt those exposed block
walls into rock cliffs: the faces darken toward the base, keep a sunlit edge along the crest, and pick
up shaded vertical corners where the wall turns. It's off by default and purely cosmetic — it changes
no map data, so leaving it off keeps the previous flat-shaded walls.

### Turning on HD-2D for a map

Enable HD-2D in **Map Properties**, where you'll also find its look-and-feel controls: camera tilt,
bloom, depth of field, fog color, ambient light, and lights.

Press **`F2`** (or **View ▸ HD-2D Viewport**) to open the live **HD-2D Viewport** — a dockable panel that
renders the map with the same elevation and lighting renderer as the game runtime and follows tile,
height, event, ambient-light, and point-light edits as you make them. Its camera is independent of the
game: drag to pan, wheel to zoom, Shift-drag (or right-drag) to tilt. You can also **double-click** the
viewport to drop a point light and drag its gizmo to position it. See [The Editor Interface](The-Editor-Interface).

### No sky around the map

In 3D the camera can look past the edge of a map, and the fog color shows there like a sky. To change that,
open the **Light** tab and find **Past the edge of the map** (also in **Map Properties**, HD-2D section):

- **Show the sky**: the fog color, as always.
- **Plain black**: the same view, with black around the map.
- **Never show it**: the camera looks from far away and stops at the map's edges, like in RPG Maker. A map
  that is a little too small is shown slightly larger to fill the screen. Little rooms sit in the middle, on
  black.

For the classic flat look, choose **Turn 3D off for this map** at the bottom of the Light tab. Each map has
its own setting, so set it on every map that needs it.

### Lights

In Atlas Studio, open the **Light** tab and click **Add a lamp**. You can also place a light by creating
an event named like:

```
light #ffaa55 4
```

That's an event whose **name** is `light`, followed by a hex color and a radius. Lanterns,
campfires, and glowing crystals come to life in HD-2D maps.

> HD-2D is a presentation choice, not a different kind of game. You build the map exactly the same
> way; heights and the HD-2D toggle just change how it's drawn.

**Next:** [Events →](Events)
