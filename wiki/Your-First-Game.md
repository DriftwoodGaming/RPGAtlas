# Make Your First Game

This is a guided tour. In about 30 minutes you'll build a tiny but *complete* playable game: a town
with a talking villager, a treasure chest, a doorway to a cave, and a monster battle — then you'll
export it so a friend can play. Every RPGAtlas concept you'll use again starts here.

> **Before you start:** make sure RPGAtlas is open. If it isn't, see
> [Installation & Setup](Installation-and-Setup).

---

## 1. Start a fresh project

1. **File ▸ New Project.** Confirm if it asks — this clears the sample game from the editor.
2. **File ▸ (Database) ▸ System tab**, or click the **Database** toolbar button and pick **System**.
   Set your **Game Title** (this is the name players see and the filename when you export).
3. Close the Database for now.

Your work saves into your game's folder as you go. To keep a backup, copy that folder.

---

## 2. Paint your first map

You start with one empty map. Let's make it a small town.

1. Make sure the **Ground** tab is open at the top. (In the classic layout: **Map mode**.)
2. Look at the **Library** along the bottom. (In the classic layout: the **tile palette** on the side.) (Type in **Search tiles…** or pick a kind, like Nature, to find one fast.) Click a grass or dirt tile to select it.
3. With the **Auto layer** active (press `0`), just **click and drag** on the map to paint. Auto
   layer is the beginner's best friend: it figures out whether a tile is ground or a decoration and
   puts it on the correct layer for you.
4. Paint a field of grass across the whole map. Then pick a path tile and draw a road. Pick a tree
   or house tile and dot a few around.

**Useful while painting:**

| Action | How |
|---|---|
| Bigger area at once | Press `R` for the **Rectangle** tool, then drag |
| Pick a tile already on the map | **Right-click** it |
| Zoom | `+` / `-`, or `Ctrl` + mouse wheel; `Ctrl+0` resets to 1:1 |
| Made a mistake | `Ctrl+Z` to undo, `Ctrl+Y` to redo |

> Want a bigger or smaller town? **Map Properties** (right-click the map in the map list and choose **Edit Map**, or the
> **Map** menu) lets you rename and resize. See [Maps & Tiles](Maps-and-Tiles).

---

## 3. Decide where walls and water block the player

By default the engine guesses passability from your tiles, but let's see it.

1. Switch to **Passability mode** (the **Mode** menu).
2. Every tile now shows **○** (walkable) or **✕** (blocked). Click any tile to override it — it
   cycles **auto → force block → force pass**. Use this to wall off the edges of the map or make a
   pond impassable.
3. Switch back to **Map mode** when you're happy.

---

## 4. Set where the player starts

1. In **Event mode**, find the **Set Start Position** option (the **Game** menu, or right-click a
   tile). Click the tile where the hero should appear when the game begins.
2. That's your spawn point. Make sure it's on a walkable tile and not inside a tree!

---

## 5. Add a villager who talks

Events are how *things happen* in your game. Let's make an NPC.

1. In **Event mode**, **double-click** an empty tile where the villager should stand. The event
   editor opens.
2. Give the event a **graphic**: pick a character sprite so the villager is visible.
3. Set the **Trigger** to **Action Button** (the player presses Z/Enter while facing them).
4. In the command list, click **+** and choose **Show Text**.
   - Type what they say, e.g. `Welcome to Atlasville, traveler!`
   - Optionally pick a **face** portrait and a **name** for the speaker.
   - The **Preview** shows how it will look in the game.
5. Click **OK** to save the event.

**Try it:** hit **▶ Playtest**, walk up to the villager, face them, and press **Z** or **Enter**.
They talk! Press **X** or **Esc**, or close the playtest, to come back.

> You can make dialogue fancier with icons, colors, and the hero's name — see
> [Message Text Codes](Message-Text-Codes).

---

## 6. Add a treasure chest (the classic switch trick)

A chest should give an item **once** and then stay open. This teaches the single most important
eventing pattern in any RPG maker: the **self-switch**.

1. Double-click an empty tile and give the event a **chest** graphic (closed chest).
2. Trigger: **Action Button.**
3. Add these commands in order:
   - **Play Sound** (a chime, optional, for feedback)
   - **Gain Item** → choose an item and a quantity (e.g. 1 Potion). *No items yet? See
     [The Database](The-Database) to add one, or pick **Gain Gold** instead.*
   - **Show Text** → `You found \item[1]!` (this shows the icon and name of item 1)
   - **Control Self-Switch** → set **A** to **ON**.
4. Now make a **second page** for this event (the **New Page** button in the event editor):
   - **Page Condition:** Self-Switch **A** is ON.
   - **Graphic:** an *open* chest.
   - Leave its command list empty (or add a "It's empty." message).

**Why this works:** pages are checked top to bottom, and the **last page whose conditions are met**
becomes active. Once self-switch A is ON, page 2 takes over — so the chest shows as open and can't be
looted again. You'll reuse this pattern constantly (opened doors, defeated bosses, finished quests).

---

## 7. Build a second map and connect it

1. In the **map list**, add a **New Map**. Name it `Cave` and paint some cave/rock tiles.
2. Back on your **town** map, double-click the tile in front of a cave entrance or doorway.
   - Trigger: **Player Touch** (it fires when the player steps on it).
   - Command: **Transfer Player** → choose the **Cave** map and click the destination tile.
3. On the **Cave** map, make a matching **Transfer Player** event that sends the player back to town.

**Try it:** playtest and walk between your two maps.

---

## 8. Add a monster battle

1. Open the **Database** and look at **Enemies** — there are ready-made monsters. Note one you like.
2. Go to **Troops** and make a troop (a group for one battle) containing that enemy.
3. Back on the **Cave** map, double-click a tile and add a **Start Battle** command:
   - Choose your **troop**.
   - Decide whether the player **can escape**, and whether **losing** ends the game or continues.
4. Want random battles instead of a fixed one? Open **Map Properties** for the Cave and turn on
   **random encounters**, then add troops and an encounter rate. See [Battles & States](Battles-and-States).

**Try it:** playtest, enter the cave, and fight. Combat, leveling, and rewards all just work.

---

## 9. Playtest the whole thing

Hit **▶ Playtest** and play from the start:

- Walk around. Talk to the villager. Open the chest (then confirm it stays open).
- Travel to the cave and back.
- Win a battle.

Controls while playing: **Arrows/WASD** move, **Shift** dashes, **Z/Enter** confirm/interact,
**X/Esc** open the menu or cancel, and **Q/E** go from hero to hero in the menus. The mouse works too:
left-click chooses, and **right-click** does the same as **X/Esc**. In a battle, hold **Z/Enter** or
**Shift** to speed things up.

Found a problem? Close the playtest, fix the event or tile, and playtest again. This loop —
**edit, playtest, repeat** — is the whole craft of making a game.

---

## 10. Share it with the world

When you're proud of it:

1. **File ▸ Export Standalone Game.**
2. Choose:
   - **Make Windows Game** — a single file your friend double-clicks. It opens in its own window.
   - **Make Web Page** — one file that opens in any modern browser, on any platform.
3. Send them the file. They play, and their saves stay on their own computer.

Full details and distribution tips: [Publishing Your Game](Publishing-Your-Game).

---

## Play the sample game, then look inside

**Atlas Quest** is a short adventure in two chapters, about an hour long, made only from art, music and
3D pieces that come with RPGAtlas. In the Project Manager, make a new game from the **Atlas Quest
sample**, press **Play**, and help relight the lighthouse at Driftwood Shore. Then take the boat and find
out why the sea won't settle.

Then open its maps and see how it was done:

| Map | What to look at |
|---|---|
| **Meridian Village** | An opening scene, a shop, quests, and doors in 3D houses |
| **Whispering Woods** | A cliff you climb, a bridge, enemies you can see coming, and three stones that open a cave |
| **Whispering Cave** | Glowing crystals, two levers that put out two flames, and a boss that talks |
| **Driftwood Shore** | A night-time map, and the same place again at dawn |
| **Lighthouse** (five maps) | Round rooms, three lanterns that clear a stairway, and a boss at the very top |
| **The Lantern Sea** | A world map you sail across. Its whirlpools are events that show until a switch is turned on, and that is all it takes to keep players out of an area until later |
| **Bellhaven** | A village on an island, with a quest in three parts and a bell that changes the whole sea |
| **Echo Grotto** | A wheel that opens one side of a cave and closes the other |
| **Lesson: Layers and Zones** | Extra layers and one zone of every kind |

**Thornwood** is the second sample game: about twenty minutes, and every fight happens
[right on the map](Fights-on-the-Map). A training yard teaches the moves, each kind of enemy behaves in its
own way, and the Thorn King changes twice as he weakens. An event in the top left corner of each map says
what there is to look at.

---

## You did it 🎉

You've used maps, tiles, passability, events, pages, self-switches, transfers, the database, and a
battle — the core of every RPG. From here:

- Deepen any topic from the **sidebar**.
- Read [Events](Events) for a full command reference and more recipes (locked doors, shops, healing
  springs, cutscenes).
- Make it *yours* with the [Character Generator and custom art](Characters-and-Custom-Assets).

**Next:** [The Editor Interface →](The-Editor-Interface)
