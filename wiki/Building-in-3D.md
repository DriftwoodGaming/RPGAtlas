# Building in 3D

RPGAtlas opens in **Atlas Studio**: one big map you can see and edit in 3D. You paint the ground, then
put blocks, stairs, roofs, fences and props on it, like building with toy bricks. What you see is what
players get, and heroes can walk on what you build.

> Prefer the editor you know? **View ▸ Classic Editor Layout** brings it back, and the same command
> returns you to Studio. Both edit the same project, and your older maps keep working unchanged.

---

## The screen

| Part | What it is for |
|---|---|
| **Tabs along the top** | The five jobs: **Ground**, **Build**, **Events**, **Light** and **Rules**. Press `Tab` for the next one |
| **Save** (beside Undo and Redo) | Saves your game right away and shows a tick when it is done. `Ctrl+S` does the same |
| **The map** | Click to work on it. The buttons on its left are the tools for the open tab |
| **Flat / 3D** (top right of the map) | See the map from straight above, or in 3D. `F2` switches too. The slider tilts the view |
| **Work light** | Shows dark or foggy maps bright and clear while you work. It never changes the game |
| **Library** (bottom) | Everything you can place: Tiles, Blocks, Props, and Mine, for pieces you saved |
| **Outline** (right) | A list of everything on the map. Find it, select it, hide it or lock it. Right-click a line for more |
| **Settings** (right) | The settings of whatever you selected |

**Moving around:** the wheel zooms, and dragging with the **right** or **middle** button moves the map.
`Home` shows the whole map again.

---

## Build something

1. Open **Build** and click a piece in the Library, such as **Stone Block**.
2. Click the map to place it. **Drag** to make it bigger straight away.
3. Click on top of a block to **stack** the next piece on it.
4. Press `Esc` to put the piece away.

Then click a piece to select it:

| To | Do this |
|---|---|
| Move it | Drag it, or use the arrow keys |
| Lift or lower it | `Page Up` / `Page Down` |
| Make it bigger or taller | Pull the round handles |
| Turn it | `R` |
| Copy it | `Ctrl+D`, or `Ctrl+C` and `Ctrl+V` |
| Remove it | `Del` |
| Select more | `Shift`+click |
| See all of its settings | `Enter`, for its **Properties** |
| Do anything else | **Right-click** it |

**Roofs, stairs and ladders help you out.** Click the top of a house with a roof and it covers the whole
house. Place one next to a wall and it turns to face the wall and grows to
the right height.

### The right-click menu

Right-click a piece on the map, in 3D or in the flat view, or its line in the Outline. The menu is about
everything you selected when the piece is part of it, and otherwise about that piece. Gray lines can't be
used right now, for example on a locked piece.

| Choose | To |
|---|---|
| **Properties…** | See and change everything about the piece in one window. With several pieces selected, only what you change there changes, on all of them |
| **Show in Outline** | Find the piece in the list on the right, even in a closed group. In the Outline, **Go to it on the map** leads the other way |
| **Cut, Copy, Paste here, Duplicate, Delete** | **Paste here** puts the copy right where you clicked |
| **Move to the ground** | Set a floating piece down on whatever is under it |
| **How it is shown** | Cure squashed trees. See [below](#trees-and-people-look-squashed) |
| **Lock**, **Hide in the editor** | Keep it from being changed, or out of your way. Players still see a hidden piece |
| **Select all like this** | Select every piece with the same shape and pictures |
| **Replace with…** | Turn it into another prop or block on the same spot |
| **Save to My Pieces…** | Keep it in the Library for later |

In **Ground**, the menu also has **Pick up this picture**, to paint with it. A right-click beside every
piece picks up the tile there, as always.

### What is in the Library

The small buttons beside the Library's tabs show one kind of thing at a time, and **Search** finds
anything by name.

| Tab | What you find there |
|---|---|
| **Tiles** | More than 700 pictures to paint with: grounds, waters, floors, walls, windows, doors, roofs, cliffs, fences and every prop |
| **Blocks** | More than 300 ready-made 3D pieces: **Blocks**, **Slopes & Stairs**, **Roofs**, **Fences & Pillars**, **Buildings**, **Scenes** and **Lamps** |
| **Props** | More than 400 things that stand up, sorted into **Trees**, **Plants**, **Rocks**, **Home**, **Town**, **Farm**, **Dungeon**, **Magic**, **Seaside** and **Modern** |
| **Mine** | Pieces and stamps you saved yourself |

**Scenes** are furnished places, such as a bedroom, a tavern, a market or a graveyard. Every building and
scene is made of ordinary pieces: double-click one to move, change or delete just that part.

### Give each side its own picture

Choose the **Paint** tool (`N`), pick a tile, and click the side of a block. Paint **One square** (a
window or a door), a **Whole side**, or **All over**.

### Groups and your own pieces

- Select several pieces and press `Ctrl+G` to **group** them. They now move as one. Double-click to pick
  one piece out of a group.
- **Save to My Pieces…** keeps a house or a tower for later. Find it in the Library under **Mine**, on
  every map of your project.

---

## Where heroes can walk

- Heroes walk **on top** of blocks, roofs and cliffs.
- They go up and down on **slopes, stairs and ladders**. Small steps of half a tile are fine too.
- Anything steeper **stops** them, so nobody falls off a cliff.
- A piece that floats at least one tile up can be walked **under**. To make a bridge that heroes walk
  **over**, choose **Walk on top** in its Settings. One bridge cannot be both.
- **Fences** and **props** block the way. Change any piece with **Settings ▸ Walking**.

---

## Hills from a picture

**Hills from a Picture…** (in the Build settings, or the **Map** menu) reads any black-and-white picture:
light parts become hills and dark parts stay low. You see the result before anything changes, and a note
tells you whether heroes can walk up every slope. You can also paint heights by hand with **Height** in
the Ground tab.

---

## Light, moods and night

Open the **Light** tab.

- **Moods** set light, fog, weather and color with one click: Sunny Morning, Golden Sunset, Moonlit
  Night, Foggy Forest and eight more. Everything can be changed afterwards.
- **Add a lamp**, then click the ground, a wall or a roof. Choose its color and reach.
- **Look at** shows the map at another time of day while you work.
- Any piece or lamp can be **Shown** always, **Only by day** or **Only at night**, and can **Glow in the
  dark**. Night lasts from 18:00 to 6:00. This changes what players see, not where they can walk.

**No sky around the map.** Set **Past the edge of the map** to **Never show it**, and the camera stops at the
edges like in RPG Maker. See [Maps & Tiles](Maps-and-Tiles#no-sky-around-the-map).

**A day that really passes.** In **Database ▸ System ▸ Map systems**, choose how many real minutes a full
day lasts (0 keeps the clock still) and the hour a new game starts at. Then tick **Sunlight follows the
clock** on the Light tab of each outdoor map. Time waits while people talk, and a map with its own hour
("In the game: 20:00") keeps that hour. The **Set Time of Day** command moves the clock from an event, for
beds, inns and bells. In online games, only the host's screen shows the sun move.

---

## Trees and people look squashed

Trees, props and characters are flat pictures, like cardboard figures. A 3D map looks down on them, so
near the bottom of the screen they can look short and wide, and at the sides they can lean. Choose how to
show them:

| Way | What you see |
|---|---|
| **Stand in the world** | Like cardboard figures. Older projects keep this until you change it |
| **Turn to the camera** | Also called Y-billboarding. Each picture turns around its upright axis to face the camera. Seen from above it still looks squashed near the camera, and it leans in the corners |
| **Face the screen** | Never squashed, stretched or leaning. What is nearer still looks a little bigger. A good choice for most games, and what new projects start with |
| **Always look the same** | Ignores where the camera is: always the same shape and the same size |

- **For the whole game:** Database ▸ System ▸ Screen. Characters, the player and props each have a choice,
  with a small picture of what it does.
- **For one prop:** right-click it and choose **How it is shown**, or open its **Properties**.
- **For one character:** open its event and look under **Appearance** for **On 3D maps**. Every page of the
  event has its own choice.

Feet, shadows and reflections stay in the right place in every way. Blocks, roofs and fences are solid, so
they always stand in the world.

---

## Try it while you build

Press **▶ Play**. With **Live** switched on, keep the game window open: what you change on the map
appears in the running game, without starting again.

---

## Older computers and tablets

When a device cannot draw 3D, the game shows the same map flat, from above. Walking works exactly the
same.

**Next:** [Maps & Tiles →](Maps-and-Tiles)
