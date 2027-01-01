# The Database

The Database is the brain of your game — all the numbers and definitions that maps and events draw
on. Open it from the **Tools ▸ Database** button. It uses a vertical tab rail down the left side;
click a tab to edit that category.

You don't have to fill in everything before you start. The default project already has working
actors, classes, skills, items, and enemies. Tweak as you go.

---

## The tabs

### Actors
The individual heroes the player controls. Each actor has a **name**, a **class**, a starting
**level**, a walking **sprite**, and **starting equipment**. Actors join and leave the party via the
**Change Party** event command. The page has three parts:

- **Looks & story**: the picture, an optional **nickname**, a few words **about this hero** that players read in
  the Status menu, and the **highest level** they can reach.
- **Equipment**: what the hero wears at the start, which **slots** they have, and which weapons and armor they can use.
- **Traits**: strengths and weaknesses that belong to the hero, like the ones classes and enemies have. They
  **stay when the hero changes class**, and add to what the class gives. Each one can begin at a level.

### Classes
The template behind an actor: **base stats**, **per-level growth**, **traits** (stat boosts,
elemental resistances, skill bonuses), which **equipment** they may use, and the **skills they learn**
at each level. Two actors can share a class or each have their own.

A class has:

- **Skills learned**: a level and a skill on each row. **Browse…** shows the skills with their pictures.
- **Traits**: what the class is good and bad at. **From level** says when a trait begins: a Warrior could get
  *Attack 110%* at level 10. Level 1 means always.

**Ready-made classes.** **Ready-made…** shows eight classes with skills from level 1 to 99 and traits that arrive
along the way. Add one as a new class, or give its skills and traits to the class you have open. That one keeps
its name, icon, stats and equipment.

**What they can use.** Untick a weapon or armor type on the **Equipment** page and the class can't use it. The
ready-made classes start with what you would expect: a Mage has daggers, staves and wands, and no heavy armor.
**Tick what a ready-made class can use** copies those ticks to a class of yours.

### Skills
Actions used in battle (and sometimes the field). A skill has an **icon**, a type
(**physical / magical / heal**), a **power**, an **MP cost**, and a **scope** (one enemy, all enemies,
one ally, the whole party…). Skills can also **inflict or cure [states](Battles-and-States#states)**,
play a custom **[battle animation](#animations)**, and strike multiple times (**Hits**).

**Built-in skills.** New games start with 227 skills: 132 for heroes, the starter ones, and the monsters' own.
**Built-in…** opens a gallery of them. Search by name or by what they do ("fire", "all allies"), click one to
watch it, and press **Add to my game**. It brings the states and animations it needs.

### Items
Consumables and key items. Like skills, they have effects, a scope, an icon, and a **price** (for
shops). Healing potions, antidotes, and quest keys all live here.

### Weapons
Equippable arms with parameters (attack power, etc.), an icon, and a price. Which classes can use
which weapons is set in **Classes ▸ Equipment**, and for a single hero in **Actors ▸ Equipment**.

Weapons and armor can have **traits** too: a ring that halves Fire damage, or a sword that sometimes poisons. For a
**two-handed weapon**, add the trait *Equipment ▸ Keeps empty: Shield*.

New games start with 134 weapons and 139 pieces of armor, from a Wooden Club to the Blade of Legends. **Built-in…**
on both tabs shows the ready-made ones in a gallery. Search it ("fire", "heal"), or choose *Unleashes a skill*, and
press **Add to my game**. A piece brings the skills and states it needs.

#### Weapon Unleash
A weapon can sometimes **use a skill by itself**. Press **+ Add a skill to unleash**, choose the skill, the
**Chance %** and **When**:

- **In place of an attack**: the skill is used instead of the normal hit.
- **Right after an attack, as an extra**: the normal hit lands first. Good for a staff that heals.
- **When an attack defeats an enemy**.

Unleashed skills cost no MP. Their strength comes from the **hero's own stats and from the weapon**: a weapon that
adds more to the stats makes the same skill stronger. The line under the settings says how much it adds. With
**Counts the weapon's strength %** at 0, only the hero counts.

#### Armor Unleash
Armor does the same when its **wearer is hit**: by anything, by a physical attack, by magic, while guarding, after
dodging, or when they fall. **Only by element** waits for one element. For a robe that turns fire into a bath for the
whole party, choose *Group Heal* and *Fire*.

Both kinds also have:

| Setting | What it does |
|---|---|
| **Aimed at** | As the skill says, everybody on that side, or the wearer |
| **Skill strength %** | Makes the skill itself weaker or stronger |
| **Only below HP %** | It waits until the wearer is in trouble |
| **Times a battle** | 1 is good for a charm that brings its wearer back |
| **Message in battle** | Your own words. {name} is the hero, {gear} the piece and {skill} the skill |

A healing skill only goes off when it helps somebody, and one unleashed skill never sets off another. The traits
*Gear unleashes skills this often %* and *Strength of unleashed skills %* make every piece a hero wears better at it.

### Armors
Equippable defense — same idea as weapons (defense parameters, icon, price, class permissions). **Equip slot**
says where it is worn. The slots are your game's own [equipment types](#equipment-types).

### Prefixes and Suffixes
Optional, and off until you tick **Use prefixes and suffixes in this game**. Then an *Iron Sword* from a chest can turn
out to be a **Jagged Iron Sword of the Bear**, with a little more Attack and Defense. You never have to use this, and
turning it off again breaks nothing.

The quickest start is **Add the ready-made ones**: 48 of them, for weapons, armor and potions. For your own, give each:

- a **name**, and whether it goes before or after the item's name;
- **what it adds**, such as Attack from 1 to 4. Every find rolls its own number. A line can also count in % of what the
  item has, or take something away. **Traits** work as they do on gear;
- **where it can appear**: weapons, armor, only some types of them, or items that restore HP or MP (a *Strong Potion*);
- **how often** it comes up, and from which **party level** on;
- what it does to the **price**, and whether it raises the **rarity** (and with it the color of the name).

A line at the top shows a finished example from your own game while you type.

**How often** sets the chances. They count for everything the party finds: enemy drops, chests and gifts (*Change
Items*), and quest rewards. **Find ten things** shows what that feels like. Any single drop, chest or reward can go its
own way: *Always plain*, *Always special*, or *Exactly this one*. A weapon, armor or item can be left out for good with
**Never gets a prefix or suffix**, at the bottom of its page. Heroes start with plain gear.

**Shops** sell plain goods unless you say otherwise: in *Open Shop*, a line can be sold with a prefix or suffix, and
**Special pieces besides these** adds some that are there only once. The **Open Blacksmith** command lets players pay to
have a prefix or suffix made anew.

Good to know:

- Special pieces have a line of their own in the bag. Plain ones still stack.
- "Has an Iron Sword" in a condition or a quest is true for a Jagged one too. When an event takes one away, plain ones go first.
- In a message right after the gift, `\weapon[1]` shows the name of the piece it really was.
- In battles with friends online, a special piece counts as the plain one. Shops there sell plain goods, and the
  blacksmith is closed.

### Enemies
The monsters you fight. Each enemy has **stats**, **rewards** (EXP and gold), a **weighted action
list** (what it tends to do each turn), **traits**, and a **sprite + color tint**. The summary at the top says
in plain words what the enemy does, and at about which level it is a fair fight for your heroes.

**Built-in enemies.** New games start with 74 enemies in 60 shapes. **Built-in…** opens a gallery of them:
search by name or by what they do ("poison", "heals"), click one to read about it, and press **Add to my game**.
It brings its skills and states along, and a troop to meet it in. **Add all that are missing** fills up a game
from before there were so many. Nothing you made or changed is touched.

**On the map** says how an enemy behaves when it is fought there, without a battle screen: as a guard, an
archer, a coward and so on. See [Fights on the Map](Fights-on-the-Map).

Tick **This is a boss** for a wide health bar at the
top of the battle and a bigger end. See [Battles & States](Battles-and-States#health-bars-and-bosses).

### Troops
**Groups of enemies** that appear together in one battle. A fixed encounter or a random encounter
always references a *troop*, not a single enemy. A troop can be one slime or a whole pack.
The tab shows the group side by side, what it pays, and at about which level it is a fair fight. **Browse…**
on a slot picks a member by its picture, and **Built-in…** has 62 ready groups, 13 of them boss fights.
A troop can also have its own **screen effect** for the start of its battle and its own **music**, which is great for bosses.

### Animations
Every game starts with **154 built-in battle animations**: blows and weapons, fire, ice and water, thunder
and wind, earth and nature, light, shadow, stars and magic, help and protection, ailments, and feelings.
Games made before there were so many get the missing ones the first time you open them. Animations you made
or changed stay as they are, and a built-in one you delete stays deleted.

**Choosing one.** Skills and weapons have a **Battle animation** list with a **Browse…** button beside it. It opens
a gallery: point at a picture to see it move, click it to play it with its sounds, and press **Use this one**.
The **Play Animation** event command has the same button, so animations work on the map too. A skill or weapon
set to **(automatic)** picks a painted effect that fits its element, type and name.

**The Animations tab.** The list above the entries shows one heading at a time. **Built-in…** opens the gallery
to bring back a built-in animation you deleted, or to add a second copy that you can change. Type a **Heading**
to sort your own animations.

**Making your own.** An animation is a list of timed items:

- **Painted effect**: one of 118, each with its own color, size and length. Two of them use pictures:
  - **Flying bolt** goes from the attacker to the target. It can be made of magic, fire, ice, water, thunder,
    wind, earth, poison, holy or dark light, or of a picture such as a throwing knife.
  - **Flying pictures** shows any of 63 painted pictures, or any icon of your game. Choose how they move (fall,
    float up, burst out, circle, be thrown, pop up) and how many there are.
- **Particles**, **Flash** (over a battler or the whole screen), **Shake**, **Sound** and **Projectile**.
- **Flipbook**: your own sprite sheet or a row of icons, played frame by frame.

Start times are in ticks (60 per second). Drag the chips on the timeline to change them. The **Preview** plays the
animation exactly as the game does, with **Slow motion**, **Repeat** and **Three targets** if you want them. In
battle the damage number appears when the painted effect lands, not when the whole timeline ends.

### Common Events
Reusable event-command sequences that can be called from map events or scripts. They can also run
automatically as **Autorun** or **Parallel** processes, optionally gated by a switch. See
[Common events](Events#common-events).

For reusable conversations, branching dialogue, and command-driven cutscenes, use the separate
**Tools ▸ Dialogue & Cutscenes** workspace. See [Dialogue & Cutscenes](Dialogue-and-Cutscenes).

### States
Status effects: 128 ready-made ones, from Poison and Frozen to Haste, Barrier and Doom, under
headings. A summary says in plain words what a state does while you change it. Skills, items and
events give or cure states; **Browse…** beside a state list shows them all. See
[Battles & States](Battles-and-States#states).

### Switches
The named **on/off flags** your events read and write. Naming them ("BridgeRepaired",
"MetTheKing") keeps your eventing readable. See [Events](Events#switches-vs-variables-vs-self-switches).

### Variables
The named **numbers** your events read and write — quest stages, counters, puzzle values.

### Types
The customizable **lists** that populate dropdowns elsewhere: **elements** (fire, ice…) and
**skill types**, plus the **weapon / armor / equip types**. Edit these to fit your world's flavor
(e.g. rename "Ice" to "Frost", add a "Holy" element) and they appear throughout the other tabs.

#### Item rarities
Each rarity can have a **colored name**. Items, weapons and armor of that rarity are shown in it in the game's menus.

#### Equipment types
Each equipment type is a **slot** in the game's Equip menu. Add as many as you like: a cape, gloves, a pet collar.
For each one, choose if it **holds a weapon** or **holds armor**, and how many of it a hero can wear (two rings, for
example). Every hero can use a new slot right away. To take a slot away from someone, untick it in
**Actors ▸ Equipment** or **Classes ▸ Equipment**.

### Custom Values
Optional. Give weapons, enemies, skills and so on a **field of your own**, such as *Holy Power* or *Made of*. Name it
here once, choose if it holds a **number**, a **text** or a **yes or no**, and tick the pages that should have it. It is
then an ordinary field at the bottom of those pages. It does the work of RPG Maker's note tags, and there is nothing to
spell or remember.

On its own a value changes nothing, and the tab says so until something in your game reads it:

- **Events**: *Conditional Branch* with the condition type **Custom Value**, or *Control Variable* with **Set = a Custom Value**.
- **Formulas** of skills and items: `a.custom[1]` is the user's, `b.custom[1]` the target's. The formula box has a button
  for each value, so you need not know its number. In an empty box it adds the value to what the skill does already.
- **Plugins and scripts**: `game.customValue(hero, "Holy Power")`.

A hero's number is that of the hero, their class, everything they wear and their states added together. A prefix or
suffix can add to it as well.

### Multiplayer
Turn your game **online** here. Tick **Enable Play Together** to let friends join with a room
code, then set room size, how players communicate (safest options first), preset phrases, and
where joining players appear. Off by default — see
**[Making Your Game Multiplayer](Making-Your-Game-Multiplayer)** for the full walkthrough.

### System
Game-wide presentation and rules. This tab is worth a careful look:

| Setting | Effect |
|---|---|
| **Game Title** | Shown to players; used as the export filename |
| **Language of the game's menus** | The words RPGAtlas itself puts in your game: title screen, menus, battles, shops, messages. Your own texts and names stay as you wrote them. New games start in the editor's language; games from before this setting stay in English until you change it |
| **Screen shape, game width / height** | The game's resolution. Pick a classic or widescreen shape, or type your own size. New projects start in **Large widescreen (1280 × 720)** |
| **In a bigger window** | **Fill the window** (never stretched, bars where the shapes differ), **Fill it and show more at the sides** (a wider window shows more of the map instead of bars), **Whole steps** (2×, 3×: every pixel a perfect square), or **Stop at a set size** |
| **Start in full screen** | Exported games fill the screen from the player's first key press or click |
| **UI area size** | Keeps message windows and menus inside a smaller area in the middle of the screen |
| **Message & menu fonts, font size** | Typography for all windows |
| **Window color & opacity** | The shared color and transparency of Show Text boxes and menus. Players can pick their own in the game's **Options** |
| **Colors of HP, MP, TP and EXP** | Under *Windows & fonts*: one color for the words and one for the bar. They are used in every window that shows them, with a live sample beside the settings |
| **Bars** | Under *Windows & fonts*: the picture on the bars (polished glass, crystal, potion, dragon scales, stones, ribbon or plain), or one of your own |
| **System sounds & music themes** | Remappable cursor/confirm/cancel sounds and default music |
| **Text sounds** | Under *Audio*: the sound letters make while they appear, its pitch, variance and volume. See [Audio](Audio#text-sounds) |
| **Battle view** | **Side view** (animated party sprites) or classic **front view** |
| **Battle system** | **Turn-based**, **ATB** (active-time gauges), or **CTB** (turn-order timeline) — see [Battles & States](Battles-and-States#the-three-battle-systems) |
| **Enemy health bars** | **Always shown**, **After the first hit**, or **Never** — see [Battles & States](Battles-and-States#health-bars-and-bosses) |
| **Call out weak and resisted hits** | Shows WEAK! or RESISTED over a hit when its element matters |
| **Screen effects & victory screen** | How the map gives way to a battle and comes back, with a preview, and the screen that counts up the rewards — see [Battles & States](Battles-and-States#screen-effects-into-battle-and-back) |
| **Action Combat** | Its own page: which moves players have in [fights on the map](Fights-on-the-Map), what is shown, and how each weapon type moves |
| **Eight-direction movement** | Optionally combine horizontal + vertical input into diagonal tile steps without allowing corner-cutting |
| **Party followers** | Party members trail the leader on the map |
| **Minimap** | Corner minimap + quest-tracker HUD in play (M / gamepad Select toggles; per-map opt-out in Map Properties) |
| **Vehicles** | Boat / ship / airship sprites and starting docks — see [Maps & Tiles](Maps-and-Tiles#movement-upgrades) |
| **Characters and props on 3D maps** | Under *Screen*: cure squashed trees and people. Four ways to show flat pictures, for characters, the player and props. See [Building in 3D](Building-in-3D#trees-and-people-look-squashed) |
| **Title screen & battle background** | Under *Screen*: pick a picture for the title, and what battles look like. *Automatic* matches the ground the party stands on |
| **Start transparent** | Begin with the player sprite hidden (great for intro cutscenes) |
| **Party, gold, currency name** | Starting party, starting money, and what you call money |
| **Switch / variable names** | (Also editable from their own tabs) |

> Your game's whole *feel* — its size, fonts, and battle style — comes from the System tab. Set it
> early so everything you build matches.

---

## Working with the lists

Every list tab (Actors, Items, Skills, Enemies, …) shares the same toolkit:

- **Search** — the box above the list filters by id or name as you type. Press **↑ / ↓** in the
  search box to walk the (filtered) list without touching the mouse.
- **Multi-select & bulk actions** — tick the checkbox on any rows to reveal the bulk bar:
  **Bulk Edit** a shared numeric field (set / add / multiply), **Duplicate**, **Copy**, or
  **Delete** the whole selection.
- **Copy / Paste between projects** — Copy uses a clipboard that survives switching projects:
  copy entries in one project, open another, and press **Paste**.
- **Undo** — every Database change (typing, New/Delete, bulk edits, pastes) commits to the same
  `Ctrl+Z` history as map painting, and `Ctrl+Z` / `Ctrl+Y` work right inside the dialog
  (text boxes keep the normal text undo while you're typing in them).

---

## A workflow that scales

1. Sketch your **classes** and the **stats** that define your game's math.
2. Add the **skills** and **items** the player will actually use.
3. Build **enemies**, then group them into **troops**.
4. Define **states** if you want status-effect depth.
5. Name **switches** and **variables** as your story needs them — don't pre-make hundreds.

**Next:** [Battles & States →](Battles-and-States)
