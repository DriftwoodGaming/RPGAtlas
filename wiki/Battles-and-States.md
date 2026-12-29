# Battles & States

RPGAtlas ships a complete battle system with three scheduling modes. This page explains how fights
are built, the battle views and systems, status effects, and how to keep combat fun and fair.

---

## How a battle happens

A battle always pits the party against a **troop** (a group of enemies defined in the
[Database](The-Database#troops)). You start one in two ways:

- **A fixed battle:** a **Start Battle** [event command](Events#battle-shops--audio) — for bosses and
  scripted fights.
- **Random encounters:** turn them on in **Map Properties** with a list of troops and a rate. See
  [Maps & Tiles](Maps-and-Tiles#random-encounters).

When the player wins they gain **EXP, levels, learned skills, gold and item drops**, shown on the
[victory screen](#the-victory-screen). You decide per-battle
whether the party **can escape** and whether **losing** ends the game or lets the story continue.

---

## Screen effects: into battle and back

When a battle starts, the map does not just disappear: it breaks like glass, is cut in two by a sword,
burns away, or simply fades. When the battle is over the same effect runs **backwards**, and the map puts
itself back together. Set this in **Database ▸ System ▸ General ▸ Battles**:

| Setting | What it does |
|---|---|
| **Screen effect when a battle starts** | One of 17 effects, **No effect**, or **Surprise me** (a different one each time) |
| **When it ends, back to the map** | **The same effect, backwards**, or any other one |
| **Speed** | Quick, Normal or Slow |
| **Sound with the effect** | Glass breaks, a sword swings, wind rushes: whatever suits the effect |

The effects are:

- **Breaks to pieces:** Shattering glass, Sword slash, Spinning tiles, Spiral, Rushing strips, Melting, Burning paper.
- **Moves:** Rush in, Whirlpool, Big doors, Blinds, Big pixels.
- **Quiet:** Fade through black, White flash, Closing circle, Closing star, Dream waves.

The small screen beside the lists plays your choice over your own start map. Press **▶ Watch it** to see it
again.

**A boss with an entrance of its own:** open the troop in **Database ▸ Troops** and choose a **Screen effect
when this battle starts**. It is used for that battle only. Right
below it, **Music in this battle** gives the fight a song of its own.

Players who turned on **Reduced motion** get a soft fade instead. A lost battle that ends the game goes
straight to the Game Over screen, because there is no map to go back to.

## The victory screen

After a won battle the player sees what it was worth:

- Every hero's **EXP bar** fills up from where it was before the fight. Heroes who had fallen get nothing.
- A hero who **levels up** lights up, with the stats that got better and the skills just learned.
- The **money** counts up to the new amount.
- The **items found** come in one by one, with how many the party has now.

Pressing **OK** (or clicking) skips the counting, and pressing it again goes back to the map. In an online
battle the screen closes by itself after a moment, so nobody keeps their friends waiting.

Untick **Victory screen** in **Database ▸ System ▸ General ▸ Battles** to have the battle tell its rewards
line by line instead.

---

## The two battle views

Set this in **Database ▸ System ▸ Battle view**:

- **Side view** — the party stands on the right in two rows, facing the enemies.
- **Front view** — you see the enemies head-on and the party is "behind the camera," classic
  dragon-questing style.

Both use the same data; it's purely how combat is presented.

Everyone stands on the ground in the lower half of the screen, so a battle background of your own
should have open ground there. The command window is in the bottom left corner, with the party's
health beside it. While the player picks a target, an arrow shows who is chosen. Clicking a fighter
works too.

---

## Health bars and bosses

Every enemy has a **health bar** over its head. A hit empties it at once, and a pale part follows a moment
later, so the player sees how much it took. The bar turns yellow at half health and red at a quarter. Set
**Enemy health bars** in **Database ▸ System ▸ General ▸ Battles**:

| Setting | What the player sees |
|---|---|
| **Always shown** | A bar over every enemy from the start |
| **After the first hit** | The bar appears once an enemy has lost health, and while the player aims at it |
| **Never** | No bars, and no numbers in the list of targets: health stays a secret |

**Bosses:** open the enemy in **Database ▸ Enemies** and tick **This is a boss**. Its health bar is then a wide
one at the top of the screen with its name, the battle opens with "… stands in your way!", and it goes down
with a lot of noise. The tick does not make it stronger; its stats do that.

**Words over a hit:**

- **WEAK!** or **RESISTED** when the hit's element does clearly more or less than usual to that fighter. This
  comes from the element rows in its **Traits**. Untick **Call out weak and resisted hits** to let players
  find out by themselves.
- **CRITICAL!** for a critical hit, and **3 HITS** with the total for a combo.
- **ATK▲** or **DEF▼** beside a fighter for as long as a stat is raised or lowered.

---

## The three battle systems

Set this in **Database ▸ System ▸ Battle system** — all three share the exact same damage math,
states, and animations; only the *scheduling* differs:

- **Turn-based** (default) — classic rounds: everyone picks a command, then all actions resolve in
  agility order. **Cancel** goes back to the hero before, so an order can be changed until the last
  hero has one.
- **ATB** — every battler has an **active-time gauge** that fills with agility; they act the moment
  it's full. Gauges are shown on the party rows and under enemies, and pause while you're choosing a
  command.
- **CTB** — one battler acts at a time in an agility-driven order, previewed as a **turn-order
  strip** across the top of the battle (the highlighted chip acts now).

---

## In-battle actions

Players choose from: **Attack**, **Skills**, **Items**, **Guard**, **Move Back** (or **Move Up**),
and **Escape**. Turn order follows
**agility**. Skills and items can hit one target, all enemies, one ally, or the whole party depending
on their **scope**. Combat is enriched with pooled particle effects for hits, magic, healing,
guarding, states, and defeats — and skills/weapons can play authored
[battle animations](The-Database#animations).

### When a target is gone

No turn is wasted because somebody else was faster:

- **The enemy is already beaten or has fled:** the hero turns to the next enemy. Hits left over from
  a combo go to the next enemy too.
- **The friend to be healed has fallen, or the one to be revived is already up:** the help goes to
  whoever needs it most.
- **The hero can't do it any more** (no MP left, or the last potion is gone): they attack instead.

Enemies that share a name get a letter, such as **Slime A** and **Slime B**, so everyone can tell
which one is meant.

### Doing the same again

In a turn-based battle, **Same again** stands beside the first hero's name from the second round on. Press
**Dash** (Shift on the keyboard) or click it, and everyone does what they did last round. A hero who can't,
because the MP or the last potion is gone, attacks instead. **Cancel** still takes back orders given one by one.

### Remembering the last choice

With **Remember Last Choice** on (in the game's **Options**, under **Combat**), every list in a battle opens where
the hero left it: the same command, skill, item and target. Pressing **OK** a few times repeats the turn. The
command, skill and item are remembered for the next battle too. Off, every turn starts at the top of the list. It
is on until the player changes it.

### Speeding a battle up

Players can hold **OK** or **Dash** to hurry a battle along, or set **Battle Speed** in the game's
**Options** menu, under **Combat**, to Normal, Fast or Fastest. Battles played together online always run at normal speed.

### Front row and back row

| Row | Physical attacks they make | Physical attacks they take | How often enemies aim at them |
|---|---|---|---|
| **Front** | Full strength | Full damage | More often |
| **Back** | 25% weaker | 25% less damage | Less often |

Magic works the same in both rows, so the back row suits mages and healers. There are three ways to
choose a hero's row:

- **Before the game starts:** set **Battle row** in **Database ▸ Actors**.
- **In the main menu:** open **Formation** and choose a hero to move them.
- **During a battle:** **Move Back** or **Move Up** changes the hero's row and uses their turn.

In side view the front row stands closer to the enemies. With four heroes, two in each row looks best.
The **Change Access** event command can lock the rows, both in the menu and in battle.

---

## Damage formulas (advanced)

Every skill works fine with just **Power** — but if you want full control, open a skill's
**Effects & preview** tab and fill in the **Advanced damage** box:

- **Formula** — a little math expression that *replaces* Power, written the RPG Maker way:
  `a.atk * 4 - b.def * 2`. `a` is the user, `b` is the target, and `v[n]` reads game variable
  *n*. You can use the stats `atk def mat mdf agi luk mhp mmp hp mp level`, the operators
  `+ - * / %`, comparisons with `? :` choices, and `Math.min / max / floor / ceil / round /
  abs / pow / sqrt / randomInt`.
- **Variance %** — how much the result wiggles (20 means ±20%).
- **Can critical** — lets the hit critical for ×3 damage (the chance comes from the class's
  crit bonus).

Formula hits follow the classic order: element rate → critical → variance → guard (a guarding
target takes half). The box checks your formula as you type and explains, in plain words,
anything it can't accept — formulas are read by Atlas's own safe checker, never run as raw
code. Games imported from RPG Maker MV/MZ bring their formulas (and HP/MP drains, MP damage,
%-of-max heals, and hit/evade bonuses) across automatically.

### Rolling dice

Formulas speak tabletop dice, so you can build a game that feels like Dungeons & Dragons:

| You write | It means |
| --- | --- |
| `2d6` | roll two six-sided dice and add them |
| `d20` | roll one twenty-sided die |
| `1d8 + a.atk` | a die plus the attacker's Attack |
| `2d20kh1` | **advantage** — roll twice, keep the higher |
| `2d20kl1` | **disadvantage** — roll twice, keep the lower |
| `4d6kh3` | roll four, drop the lowest (the classic stat roll) |
| `roll(a.level, 6)` | one six-sided die per level — for a spell that grows |

`kh`/`kl` means "keep highest / keep lowest", and the number after it is how many dice to
keep. Dice are capped at 100 dice of at most 1000 sides each, and the box tells you if you go
over. The **Dice** buttons under the Formula field drop a ready-made roll straight in, and
**🎲 Roll it five times** shows you what the dice actually do — much more useful than a single
average when a fight's whole feel depends on the spread.

Items can carry a formula too (**Items ▸ Advanced recovery**). There it *adds* to the flat
Restores HP amount, so a classic potion is simply `2d4 + 2`.

---

## The menus players see

You don't have to build these. Every game has them, and they use the names, icons and descriptions
from your Database. **Database ▸ System** can hide the entries your game doesn't need.

- **Skills** lists everything the party knows, with the faces of who knows it. If several heroes
  know a skill, the player picks who uses it. Healing skills can be cast here, outside a battle.
- **Equip** shows what a hero wears and everything in the bag that fits. Pointing at a piece shows
  each stat before and after. **Best gear** picks what suits the hero's class: a mage gets Magic
  before Attack.
- **Status** draws the stats as a shape. The shaded parts show where the hero is higher or lower
  than the party average, a friend, themselves without gear, or their next level.
- **Items** shows what an item would do for each hero, and won't waste one on somebody who doesn't
  need it.

`Q` and `E` go from hero to hero (also `Page Up` / `Page Down`, or the shoulder buttons on a gamepad).

**Tip:** players read your descriptions here. A short **Description** on each skill and item
makes these screens much more helpful.

---

## Luck and two-weapon fighting

- **Luck (LUK)** is the eighth battle stat, on classes (base + growth), enemies, and
  equipment. It nudges chance effects the RPG Maker way: every point of Luck you have *over*
  your target makes your ailments and stat-drops 0.1% more likely to land (and the other way
  around). A game that never sets Luck plays exactly as before — the stat only shows on the
  Status screen once it's non-zero.
- **Two-weapon fighting**: give a class the **Two-weapon fighting** bonus (Classes ▸ Traits ▸
  special) and its heroes get a **second weapon slot** in the Equip menu (set a starting one
  on the hero's Database entry). Both weapons' stats count toward the hero's totals.

---

## Troop battle events

Each troop (Database ▸ Troops) can carry **battle-event pages**: ordinary event commands that run
mid-battle when their condition hits — boss dialogue, phase-change switches, reinforcement flags,
scripted heals. Conditions: a **turn** pattern (`a + b·x`), an **enemy's HP** dropping to a
threshold, an **actor's HP** dropping to a threshold, or a **switch** being ON (set several — all
must hold). The **span** controls refiring: *once per battle*, *once per turn*, or *each time it
becomes true*.

---

## Enemies

Each enemy (Database ▸ Enemies) defines:

- **Stats** — HP, MP, attack, defense, agility, etc.
- **Rewards** — EXP and gold granted on defeat.
- **A weighted action list** — what the enemy tends to do each turn (attack, cast, etc.), with some
  actions more likely than others. See [below](#what-enemies-can-do).
- **Traits** — what makes it special: weaknesses, immunities, and tricks such as splitting in two.
- **A sprite and color tint** — one of **60 monsters**, each with a
  distinct silhouette, idle motion and a walking sprite for the map, or your own art. Re-tint and re-stat them to create many distinct
  foes from the same family.

Group enemies into **troops** to use them in battle.

### What enemies can do

Each row of **Actions (AI)** is one thing the enemy can do. Every turn it picks one of the rows that are
allowed just then. The number under **How often** makes a row come up more, and the percentage beside it shows
how much more.

| Setting | What it means |
|---|---|
| **What it does** | Attack, use a skill, **Guard**, **Wait**, **Call for help** (another enemy joins the fight) or **Run away** |
| **When** | Any time, or only on certain turns, when its own HP or MP is low, when **a friend is hurt**, when **a hero is hurt**, when it is **alone** or **has company**, by chance, from a party level, or while a switch is ON |
| **At most … times a battle** | For things that should stay rare. 0 means as often as it likes |
| **Aims at** | Anyone, the weakest hero, the healthiest one, the best magic user, or someone without the skill's state |
| **Warns one turn before** | It spends a turn getting ready and players are told, so they can guard |
| **Says** | A line it says first. Write `{name}` where its name should be |

A dragon that breathes fire every third turn and heals once under 30% HP is three rows.

### Traits that make a monster special

| Trait | What it does |
|---|---|
| **Gets up once after falling** | Comes back once in the battle, with that much of its HP |
| **Splits in two when hit** | The chance that a second one jumps out of it. They share the HP that is left |
| **Uses a skill as it falls** | One last skill, such as Self-Destruct |
| **Is healed by an element** | Fire makes a Magma Slime feel better |
| **Starts the battle with a state** | It is invisible, asleep or protected from the first turn |
| **Gives a state to whoever touches it** | The chance that hitting it by hand causes a state, such as Poison |

They work on classes and states too, except for splitting and the last skill, which only enemies have.

**The fair level** shown in the Database is a guide. It weighs the enemy's attacks and skills against your
own heroes without counting healing and luck, so play a fight before you trust it.

The same enemy database entries can also power real-time **Action Combat** events on maps. See
[Events](Events#action-combat-events) for sword-swing enemies, touch damage, knockback, and defeat
self-switches.

---

## States

**States** are status effects — the spice of any battle system. Define them in **Database ▸ States**.

### 128 ready-made states

Every game comes with 128 states, sorted under headings:

| Heading | Some of them |
|---|---|
| **Hurts every turn** | Poison, Deadly Poison, Burn, Frostbite, Plague (it spreads!), Curse |
| **Can't act** | Stun, Sleep, Paralyzed, Frozen, Turned to Stone, Webbed, Giggles |
| **Loses control** | Confused, Charmed, Berserk, Taunted, Panicking |
| **Can't use skills** | Silenced, Weary, Disarmed, Frog |
| **Weaker**, **Takes more damage** | Blind, Weakened, Slowed, Shrunk, Exposed, Soaked, Covered in Oil |
| **Heals every turn**, **Stronger** | Regen, Vampire, Strong, Haste, Double Time, Giant, Heroic |
| **Protected** | Shielded, Barrier, Mirror, Thorn Armor, Invisible, Invincible, Fire Ward |
| **Magic weapons**, **Fighting styles** | Flaming Weapon, Poisoned Blade, Attack Stance, Meditating |
| **When time runs out** | Doom, Ticking Bomb, Healing Seed, Phoenix Blessing |
| **On the road** | Well Fed, Good Mood, Gold Rush, Monster Repellent |

Press **Browse…** beside any state list (on a skill, an item, or the Change State command) to see them
all, with what each one does in plain words. Type *fire* or *healing* to find the ones that have to do
with it. **Built-in…** on the States tab adds back a state you deleted, or a second copy to change.
Games made with an older version are given the new states the first time you open them; the states
they had stay exactly as they were.

### Make your own

The box under the name says what your state does while you change it. Each state controls:

| Property | Meaning |
|---|---|
| **Per-turn HP change (%)** | Poison drains; regen restores |
| **Restriction** | Whether the fighter can still act. *Cannot act* skips its turns. It can also attack on its own: its enemies (Berserk), anyone (Confused), or its own side (Charmed). **How often** makes it happen only some of the time |
| **Damage is** | The element of the damage each turn, so a fighter that resists fire burns less |
| **Special powers** | A barrier that soaks up damage, a last chance that survives a deadly blow, or spreading to friends |
| **Duration** | How many turns it lasts, or **Lasts until something ends it** |
| **When its time runs out** | It can turn into another state (Chilled becomes Frozen), or hurt or heal the fighter (Doom, Healing Seed) |
| **Ended by damage**, **States it takes away** | Fire thaws Frozen; Haste ends Slowed |
| **Look & Messages** | How the fighter looks (floating, tiny, huge, see-through, ice, stone, shivering, swaying, glowing), the effect when it lands, and what the game says |
| **Removed after battle** | Whether it wears off automatically when combat ends |
| **Removal rules** | Walk it off after N map steps, a chance to shake it off when hit, or shed it the moment a stun lands |
| **Traits** | Trait rows that apply *while the state is on* — a Silence that seals magic, a Blind that drops hit chance |
| **Colors & icon** | How it's shown |

**Skills and items inflict or cure states.** A poison dagger applies *Poison*; an antidote removes it
(set the item's **State effect** to *Cure state*); a healing spell might also cure *Stun*. **Cure every
bad state** and **Remove every good state** do it for all of them at once: tick **Safe from cure-alls**
on a state that belongs to your story.

The mage of a new game learns **Levitate** at level 2. It gives **Float**, which lifts a fighter off the
ground and lets them evade 20% of physical attacks.

Players can read what a state does, and how long it lasts, in the Status menu, or by pointing at its
icon in battle.

---

## Buffs, debuffs & extra effects

Skills and items can carry **Extra effects** (on their Effects panel):

- **Raise / Lower (buff/debuff)** — nudges a stat by ±25% per step (two steps max) for a few
  rounds, with an ↑/↓ pop-up. Buffs tick down at the end of each round and clear after battle.
  A battler's *Debuff chance* trait can resist incoming debuffs.
- **Permanent growth** — adds to a stat for good (the classic stat-seed item).
- **Teach a skill** — the target learns a skill permanently.
- Items can also grant **TP** and add or cure **states**.

## TP (optional)

Turn on **Show TP in battle** (Database ▸ System) or give any skill a **TP cost** and battles gain
a third resource: every battler opens with a little TP, charges more as they *take damage*, and
spends it on their big moves. Skills can also grant TP on use, traits can regenerate it each round
or keep it between battles, and the **Change TP** / **Change Enemy TP** event commands adjust it
mid-game. Leave the toggle off (and TP costs empty) for classic HP/MP battles.

---

## Traits (classes, enemies & states)

Combat depth largely comes from **traits** — and since the trait editor is shared, they live on
**Classes**, **Enemies**, and **States** alike (Database tabs each have a Traits panel):

- **Stats and growth** per level (classes), plus stat-rate and *debuff chance* rows.
- **Elemental resistances** (resist fire, weak to ice…) and **attack elements** (“Attack
  element: Fire” makes every basic attack burn), using the elements you defined in
  [Types](The-Database#types).
- **State rows**: infliction rates, outright **Resist** (immunity), and **Inflict on attack**
  (a poison blade).
- **Skill rows**: power bonuses per type, **grant/seal a skill or a whole type** — sealed skills
  grey out in battle and in the menu.
- **Equipment permissions** — which weapons/armors may be wielded, plus **lock** (can't change)
  and **seal** (slot forced empty) rows.
- **Special combat effects** — hit/evade/crit chances, critical dodge, magic evade,
  **counterattack**, **magic bounce-back**, HP/MP/TP regen, guard strength, healing received,
  physical/magic damage taken, EXP earned, how often enemies aim here, extra attack hits, extra
  actions per round, always-guarding, and more.

Two characters of different classes will *feel* different in battle even with the same gear — and
enemies with traits (an Ice-weak Slime that sometimes counterattacks) fight back with character.

**Traits that arrive with a level.** On classes and actors every trait has a **From level** box. At 10, a hero has
the trait from level 10 on, and not at level 9. The victory screen tells the player about a new trait, and the
Status menu shows what is coming up.

A few special traits act for the whole team or on their own:

- **Fights automatically** — the hero skips the command menu and attacks on their own.
- **Covers weak allies** — a bodyguard steps in front of any ally below a quarter health.
- **Party abilities** (any one hero carries them for everyone): *half* or *no* random battles,
  *more first strikes*, *never surprised*, *double gold*, and *double item drops*.

---

## Boss fights & battle events

Troops (Database ▸ Troops) are where set-piece fights come together:

- **A boss's health bar** — tick **This is a boss** on the enemy itself, see
  [Health bars and bosses](#health-bars-and-bosses).
- **Hidden members** — check *hidden at start* on a slot and that enemy waits invisibly until a
  battle event runs **Enemy Appear** (“the boss summons minions!”).
- **Battle-event pages** run commands mid-fight when their condition holds (a turn count, an
  enemy's or hero's HP, a switch — or only **at the end of a turn**). Eight battle commands act on
  the live troop: **Change Enemy HP/MP/State**, **Enemy Recover All**, **Enemy Appear**,
  **Enemy Transform**, **Force Action**, and **Abort Battle** — plus battle animations aimed at
  enemy slots.
- **Start Battle branches** — the event command grows optional **If-Win / If-Escape / If-Lose**
  bodies, so victory hands out the key and a loss can continue the story (with *Continue on loss*).
- **Drops** — give an enemy “1 in N” loot rows (Enemies ▸ Stats & rewards) and victory rolls them
  with a *Found a Potion!* line.

## Escapes, first strikes & surprise rounds

Mark a skill or item **Escapes the battle** and using it lets the party slip away — a smoke bomb.
An *enemy* using one flees the fight instead (and pays no EXP, gold, or drops).

Turn on **RPG Maker battle pacing** (Database ▸ System) and random encounters can open with a
**first strike** (your side acts alone on turn 1) or a **surprise round** (the enemies do), with
escape odds computed from the agility ratio that improve after each failed try — exactly how
RPG Maker games feel. Imported MV/MZ games switch this on automatically; Atlas-made games keep
the classic pacing until you check the box.

---

## Tips for fun, fair combat

- **Start small.** Test fights against one weak enemy before assembling tough troops.
- **Give the player tools.** Make sure healing items/skills exist before you deploy poison enemies.
- **Telegraph difficulty.** Use safe (encounter-free) towns between dangerous areas.
- **Use states for variety**, not frustration — long stuns or unresisted instant-death feel unfair.
- **Reward exploration.** Put the best gear behind optional [chests](Events#recipes) and tough
  optional troops.
- **Playtest the curve.** Level a fresh party through your dungeon and watch where it spikes.

**Next:** [Characters & Custom Assets →](Characters-and-Custom-Assets)
