# Fights on the Map

Enemies can walk about on your maps and be fought right there: the player strikes, shoots, guards and
dodges, without a battle screen. RPGAtlas calls this **Action Combat**. You can use it for a whole
action game, or for one snake in a cellar. Battles in turns keep working beside it, and both use the
same heroes, weapons, skills, states and rewards.

**The quickest way to see it:** make a new game from the **Thornwood sample** in the Project Manager.
It is a short game about nothing else. Play it, then open its maps: an event in the top left corner of
each map says what there is to look at.

---

## Put an enemy on a map

1. Choose **Events** in the bar at the top, then **Map Enemy** under the ready-made events.
2. Click the map where it should stand.
3. Pick an enemy from the gallery. Its picture, its strength and what it does are filled in.
4. Press **Create**, then playtest.

Any other event can become an enemy too. Open it and press **Make this an enemy…** at the top left. The
same section turns it back with **Not an enemy any more**.

In the event window you can choose:

| Setting | What it does |
|---|---|
| **Character** | Its way of behaving, see below |
| **Change what it does…** | All the settings, with a picture of how far it sees and reaches |
| **When beaten** | Gone until the next visit, gone for good, comes back after a while, or a Self-Switch goes ON so that another page shows |
| **Also turns ON** | A switch, for example the one that opens a gate |
| **Pays EXP, gold and drops** | As after a won battle |
| **The commands of this page run when it is beaten** | Give a key, say something, start a scene |

While an enemy is selected, the map shows how far it sees, how far it strolls and how far it will follow.

---

## Characters

| Character | What it does |
|---|---|
| **Wanderer** | Strolls about, and goes for the hero when they come close |
| **Guard** | Stands at its post, fights whoever comes near, then walks back |
| **Patroller** | Walks up and down, and attacks when it sees the hero |
| **Hunter** | Sees far, runs fast and follows a long way |
| **Archer** | Shoots from far away and backs off when the hero comes close |
| **Charger** | Lowers its head, then storms straight ahead. Dizzy when it hits a wall |
| **Ambusher** | Hides until the hero is right next to it, then jumps out |
| **Coward** | Runs away. Good for something worth catching |
| **Turret** | Never moves, and shoots at whoever it can see |
| **Boss** | Several attacks, can't be pushed, and changes when it is hurt |
| **Training dummy** | Only stands there and gets hit |

A character is a starting point. **Change what it does…** opens a window where everything can be
different: what it does before it sees the hero and after, how far it sees, whether walls block its view,
how fast it is, how far it follows, below how much HP it runs away and whether it calls its friends. One
sentence at the side always says in plain words what you have made, and one word says how hard it is for
the heroes your game starts with.

**Attacks.** Tick as many as you like: Strike, Slam, Charge, Shot, Three shots, Ring of shots, and **Its own
skills**, which uses the enemy's Actions list from the Database. Every attack is announced: a red shape on
the ground shows where it will land.

**Changes when it gets weaker.** A boss can get new attacks or more speed below 50% of its HP, and again
below 20%. Add as many changes as you need. A boss also gets a big health bar and can have its own music.

**For one or for all?** Database ▸ Enemies ▸ **On the map** sets what an enemy is like everywhere. What you
change in an event is only for that event.

---

## What the player can do

| | Keyboard | Gamepad (Xbox names) |
|---|---|---|
| **Attack** | F or J | Y |
| **Strong attack** | Hold attack, then let go | Hold Y, then let go |
| **Guard** | Hold C or K | Hold LT |
| **Dodge** | V or L | RT |
| **Quick slots** | 1 to 4 | LB chooses, RB uses |
| **Change hero** | R | Press the right stick |

On a touch screen the same buttons appear when there are enemies on the map. Players can change every key
in Options, and you can set other ones in Database ▸ Controls. In messages write `\input[attack]`,
`\input[guard]`, `\input[dodge]`, `\input[quick1]` or `\input[switchHero]`, so the right key is shown to
everybody.

- **Attack** strikes once for each press. Keep the key down and the hero gathers strength; let go for the strong
  attack. Being hit, talking to somebody or leaving the map lets the strength go.
- **Guard** blocks what comes from the front. Raised at the very last moment it takes nothing at all, leaves
  the enemy dizzy and throws shots back.
- **Dodge** is a jump nothing can hit, even past an enemy.
- **Quick slots** hold skills and items. Players fill them in the pause menu, under **Quick Slots**. A skill
  needs a moment before it is ready again.
- **Change hero** lets another party member take the lead. When the hero falls, the next one steps in. When
  all have fallen, the game is over.
- **Friends fight along** if you allow it. They strike and heal by themselves.

---

## Every kind of weapon moves differently

The weapon in the hero's hand is its icon from the Database, turned the way the hero strikes. Most icons point to
the top right, and bows to the top left: RPGAtlas knows its own pictures. If an icon of your own points another
way, set **Its picture points** in Database ▸ Weapons.

| Weapon | How it fights | Held and let go |
|---|---|---|
| Sword | Three wide cuts in a row; the third one pushes | Spin |
| Axe | Slow and heavy, with a big push | Splitting blow |
| Spear | Reaches two tiles, straight ahead | Long thrust |
| Dagger | Very quick and short. Much stronger from behind | Dash cut |
| Club | Leaves the enemy dizzy | Ground pound |
| Claws | A flurry of fast scratches | Pounce |
| Bow | Arrows from a safe distance | Piercing arrow |
| Staff | Slow, large balls of magic | Great orb |
| Wand | Quick little sparks | Fan of sparks |
| Bare hands | Quick jabs, close up | Big punch |

RPGAtlas chooses by the name of the weapon type. Change it in Database ▸ System ▸ **Action Combat**, or for
one weapon in Database ▸ Weapons, **On the map it moves like**.

Damage follows the same rules as a battle: attack and defense, elements and weaknesses, criticals, states,
traits, and **Weapon Unleash** and **Armor Unleash**. A sword that sets things on fire does so here too.

---

## Settings for the whole game

Database ▸ System ▸ **Action Combat** says which of these moves players have, what is shown on the screen,
whether health bars float over enemies, and how each weapon type moves.

Players find **Screen Shake** and **Reduced Motion** in their Options, for calmer fights.

---

## Good to know

- **Kill quests** count enemies beaten on the map.
- **Check My Project** tells you about an enemy without a picture, or one that waits for a page that isn't there.
- **Older games** keep working. An enemy made before version 2.12 chases, hurts and falls as it did, and
  opens with the nearest settings of today.
- **Online:** in rooms and worlds that run on a server there are no fights on the map. Use battles there.

**Next:** [Battles & States →](Battles-and-States)
