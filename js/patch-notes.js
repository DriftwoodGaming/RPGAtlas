/* RPGAtlas - patch-notes.js
   Keep newest entries first. See AGENTS.md for the update policy. */
"use strict";

export const PATCH_NOTES = [
  {
    date: "January 1, 2027",
    version: "2.17.0",
    title: "RPGAtlas 2.17.0: write your dialogue in one place, and find any command",
    summary:
      "Edit Game Text can write new lines now, Add Command has a search and 22 new commands, and players type their names on the keyboard.",
    items: [
      "Edit Game Text adds, removes and hands over lines of dialogue, stays open under other windows, and has Redo and Only what I changed.",
      "Fixed: Undo in Edit Game Text could take a text box out of the list, or move texts into another box. Now the list stays as it is while you work, and the box shows its old words again.",
      "Add Command: search, groups, favorites, and new commands for fades, cinema bars, banners and the camera.",
      "Name Input types like any text field, text codes can overlap, and every map can have its weather.",
      "3D maps get sharp again after a slowdown. The entries below tell you more about all of this.",
      "Projects from older versions open as before.",
    ],
  },
  {
    date: "January 1, 2027",
    title: "Text codes, weather and screen effects need no plugin any more",
    summary:
      "The four plugins every project came with are now part of RPGAtlas itself, so every game always has the newest version. One small example plugin shows you how to make your own.",
    items: [
      "Open an older project and the example is in the Plugin Manager instead of the four Atlas plugins. The game plays as before, and Script commands like Atlas.weather('rain', 6) and Atlas.transition = 'iris' still work.",
      "What you had switched off stays off, with a Turn on button in the Plugin Manager. If you changed the code of one of the four, your version stays in the list and keeps working.",
      "New plugin to learn from: Example: Fireflies. Tick it and small lights drift over your maps. Its code explains every step.",
      "New in Map Properties: Weather on arrival. Choose rain, storm, snow or fog for a map, or clear the sky. In new projects your second map is no longer foggy for no reason.",
      "Fixed: storms and snow with a power over 5, and rain over 7, stopped the weather completely.",
    ],
  },
  {
    date: "January 1, 2027",
    title: "Type names on your keyboard, and text codes that mix properly",
    summary:
      "When a game asks for a name, players can now simply type it. And text codes like bold and color can overlap in any order without mixing each other up.",
    items: [
      "Name Input: the keyboard types, Backspace erases and Enter is done. Copy and paste, accents and Japanese, Korean or Chinese typing work too. Esc brings the old name back.",
      "With a gamepad, the mouse or touch you still pick letters one by one. New pages have accents and signs (ÀÉÑ and &!★), and games in Russian or Japanese get their own letters. Turn the page with the shoulder buttons.",
      "The window shows the hero's face and how many letters are left. In the Name Input command you can write your own question, like \"Who are you?\".",
      "A renamed hero keeps the name for good: \\n[1] in a message now says the new name, and it stays when the hero leaves the party and comes back. Heroes who have not joined yet can be named too.",
      "Input Number: type the number on the keyboard.",
      "Fixed: [b]\\c[18]Renamer[/b] slime\\c[0] made the wrong word bold. Now each code ends only what it started.",
      "New text codes: [u]underline[/u] and [s]strikethrough[/s], with U and S buttons above the text box. \\[ shows a real bracket.",
      "Also fixed: capital \\C[2] works, \\{ makes text bigger than a size set with \\fs, and a code typed into a name is just part of the name.",
    ],
  },
  {
    date: "January 1, 2027",
    title: "Find any event command in seconds, and 22 new ones",
    summary:
      "The Add Command window is all new: type what you want to happen and the command is there. And events can do a lot more, starting with Fade-Out Screen and Fade-In Screen.",
    items: [
      "Search: start typing. Names, everyday words (dark, teleport, shop) and RPG Maker's names all work, and small typing mistakes are fine.",
      "Every command has a picture and one line that says what it does, in groups on the left. Click the star to keep a command in your Favorites. The ones you used last are there too.",
      "Arrow keys, Enter and Esc do everything. Your own script buttons are in My Buttons, with a pencil to change them.",
      "New for scenes: Fade-Out Screen, Fade-In Screen, Cinema Bars, Show Banner, Move Camera To, Show or Hide the HUD, Turn to Face, Fade-Out Music, Change Battle Music.",
      "New for events: Wait for OK Button, Wait for Movement, Set Event Location, Bring Back Event, Exit Event, Note.",
      "New for heroes and the game: Change HP, Change MP, Change Leader, Get Game Data, Open Menu, Open Load Screen, Autosave.",
      "Commands that can do more: Loop can repeat a number of times, Control Variable can multiply and divide and use another variable, Heal Party can heal one hero, Erase Event can take away another event.",
      "Import from RPG Maker turns these commands into the real thing now, instead of leaving a note.",
    ],
  },
  {
    date: "January 1, 2027",
    title: "3D maps are sharp again after a slowdown",
    summary:
      "With 3D Detail on Automatic, one busy moment of the computer left 3D maps grainy until the window changed size. Now the picture gets sharp again by itself.",
    items: [
      "3D Detail: Automatic tries a sharper picture again after about 12 smooth seconds, one step at a time, until it is fully sharp.",
      "On a computer that is too slow for the sharper picture, it goes back down and tries less and less often, so the picture does not keep changing.",
      "High and Low in the game's Options work as before. Games you already exported get this when you export them again.",
    ],
  },
  {
    date: "January 1, 2027",
    title: "Edit Game Text: write new lines, and never lose your place",
    summary:
      "Edit Game Text now stays open under the event, dialogue or Database you open from it, and you can add, remove and hand over lines of dialogue right in the list.",
    items: [
      "Open event, Open dialogue and Open in Database open on top. Close them and you are back at the same line, with your changes shown. Open event goes straight to the right page and line.",
      "Three new buttons after every line of dialogue: Add a line above, Add a line below, and Remove the line (it asks first). Ctrl+Enter adds a line below while you type.",
      "Click the name beside a line to change who says it.",
      "Undo takes back every step, also added and removed lines and what you changed in a window opened from here. There is a Redo button too, and Ctrl+Z and Ctrl+Y work.",
      "Only what I changed shows just the texts you changed since you opened the window. Empty lines of dialogue are listed now, so you can find and fill them.",
      "Edit Game Text opens again where you left it, and typing no longer stutters in games with many thousands of lines.",
    ],
  },
  {
    date: "January 1, 2027",
    version: "2.16.2",
    title: "RPGAtlas 2.16.2: pictures in My pieces and stamps are safe",
    summary:
      "An imported tile picture that was only in a saved piece or a saved stamp counted as not used. Now it counts as used.",
    items: [
      "Your Art: Remove Not Used leaves pictures alone that are in your saved pieces (Library > Mine) or in a saved stamp. To take such a picture out, delete the saved piece or stamp first.",
      "Saved project files carry these pictures along, so your saved pieces look right on another computer too.",
      "Exported games stay as small as before: they only carry the pictures your maps use.",
    ],
  },
  {
    date: "January 1, 2027",
    version: "2.16.1",
    title: "RPGAtlas 2.16.1: exported games keep the pictures on walls and furniture",
    summary:
      "An imported tile picture that was only on a 3D piece was left out of exported games. Now it comes along.",
    items: [
      "Export Standalone Game: Windows games, web pages and web zips include every imported picture on your walls, blocks, roofs and furniture. If one was missing in a game you already exported, export it again.",
      "Your Art no longer lists such a picture as not used, so Remove Not Used leaves it alone. Tiles named only in an automap rule count as used too.",
      "Check My Project now tells you when the file of a picture on a 3D piece is gone.",
    ],
  },
  {
    date: "January 1, 2027",
    title: "Tint Screen works on 3D maps",
    summary:
      "On a 3D map, Tint Screen covered everything with one flat color. Now it colors the map, the way it always has on flat maps.",
    items: [
      "Tint Screen on 3D maps: evening, night, sunset, gray and fades to black change the look of the map, at once or slowly, and the map stays visible.",
      "Pictures over a 3D map take the tint too and stay as see-through as you made them. Balloons and the timer keep their own colors, so they are easy to read in the dark.",
      "Flat maps and Tint Picture look the same as before.",
    ],
  },
  {
    date: "January 1, 2027",
    version: "2.16.0",
    title: "RPGAtlas 2.16.0: edit all the text of your game in one window",
    summary:
      "Tools > Edit Game Text shows every word of your game in one list that you can read, search and change.",
    items: [
      "It has dialogue, choices, quests, names, descriptions and battle messages, sorted by map and in the order they are said. Click in a box and type; changes are saved as you go.",
      "Words inside Script commands and your own plugins are listed too, and you never see the code around them.",
      "Find words anywhere in the game, and use Replace All to change them everywhere. Same capitals and Whole words make the search stricter.",
      "People who talk changes a name over every line that person says.",
      "When the same line is said in several places, one tick changes them all together.",
      "Put back returns one text to how it was, and Undo takes back your last change. Open event takes you to where a line is said.",
    ],
  },
  {
    date: "January 1, 2027",
    version: "2.15.0",
    title: "RPGAtlas 2.15.0: the whole editor, and your games, in eleven languages",
    summary:
      "Everything added since the first translation now speaks your language too, and your game's menus can be in another language for the first time.",
    items: [
      "Help > Interface Language: windows, tools, the Database, event commands, hints and messages are now translated into Spanish, French, German, Japanese, Chinese (traditional and simplified), Portuguese, Korean, Italian and Russian.",
      "New in Database > System: Language of the game's menus. Title screen, menus, battles, shops, save screen and touch buttons follow it. New games start in the editor's language; your existing games stay as they are until you change it.",
      "Your own texts and names are never translated. Tutorials, patch notes, the Console and the names of built-in art, sounds, skills, gear and monsters are still in English.",
      "Changing the editor's language saves your game and opens it again in the new language.",
      "Quest states and kinds have real words instead of codes: Main quest, Side quest, Not started, Completed.",
      "In battle, Move Up is now called Move Forward, and the front or back row badge stays on one line.",
      "The Screen way of blending a layer or effect is now called Lighten.",
    ],
  },
  {
    date: "December 31, 2026",
    version: "2.14.0",
    title: "RPGAtlas 2.14.0: heroes in motion, and an editor in your colors",
    summary:
      "The built-in people look better and fight with their whole body, the editor has themes, and RPGAtlas can now update itself.",
    items: [
      "Better-looking people, battle poses, 14 editor themes with My Theme, and shortcut buttons for Import, Resources and Plugins. The entries below tell you more.",
      "This is the last version you need to download by hand. From here on, RPGAtlas offers new versions when you open a game, and you decide.",
      "Projects from older versions open as before. To give a game you have already exported the new look, export it again.",
    ],
  },
  {
    date: "December 31, 2026",
    title: "RPGAtlas can update itself",
    summary:
      "When you open or start a game, RPGAtlas looks for a newer version and asks whether you want it. From this version on, there is no need to download new ones by hand.",
    items: [
      "Update Now saves your game, fetches the new version and starts RPGAtlas again with your game open. Keep This Version changes nothing.",
      "The window shows what's new, so you know what you would get.",
      "Untick Automatically check for updates to stay on your version in peace.",
      "Help > Check for Updates looks for a new version at any time, and is where you can turn the checking back on.",
    ],
  },
  {
    date: "December 31, 2026",
    title: "Editor themes and shortcut buttons",
    summary:
      "Give the editor the colors you like, and reach your art and plugins with one click.",
    items: [
      "View > Theme has 14 themes, dark and light: Atlas Night (the usual look), Midnight, Steel, Deep Ocean, Forest, Ember, Grape, Cherry, Retro Terminal, High Contrast, Daylight, Parchment, Mint and Cherry Blossom. Click one to try it on.",
      "My Theme lets you pick your own background, text, button and highlight colors. Hard-to-read text is made clearer by itself.",
      "Three new buttons at the top right, left of Database: Import opens your import-assets folder, Resources opens the Resource Manager, and Plugins opens the Plugin Manager.",
      "The Character Generator is now at the top of the Generators menu.",
      "Themes change only the editor, never your game.",
    ],
  },
  {
    date: "December 31, 2026",
    title: "Heroes that fight with their whole body",
    summary:
      "In side-view battles, the built-in people and everyone made in the Character Generator now strike real poses instead of sliding along in one picture.",
    items: [
      "They run up, swing back and strike with the weapon in their hand, aim a bow, cast and throw spells, and hold up an item.",
      "They stand ready while they wait, shield themselves on Guard, flinch when hit, kneel when nearly beaten or unable to act, and cheer when you win.",
      "There is nothing to set up. Heroes with a sheet of your own, or with an animal picture, move the way they did before.",
    ],
  },
  {
    date: "December 31, 2026",
    title: "Better-looking people",
    summary:
      "All 48 built-in people, and everyone made in the Character Generator, are drawn better from every side. Your characters change by themselves; there is nothing to do.",
    items: [
      "Hands show in every outfit, arms hang and swing beside the body, and legs are a little longer.",
      "Seen from the side, people take a real step: knees bend and the back heel lifts.",
      "Long hair falls in locks, over the shoulders in front and down the back, and hats sit on top of it. Short hair has a proper back of the head.",
      "Beards no longer show on the back of the head.",
      "Portraits and monsters with a human body, such as the Vampire and the Harpy, get the same improvements.",
    ],
  },
  {
    date: "December 30, 2026",
    version: "2.13.0",
    title: "RPGAtlas 2.13.0: loot with a surprise, and values of your own",
    summary:
      "Gear and potions can turn up with a prefix or a suffix, shops and a blacksmith deal in special pieces, and Custom Values give your game numbers of its own. All of it is optional.",
    items: [
      "Prefixes & Suffixes, special pieces in Open Shop, Open Blacksmith and Custom Values are all new. The entry below tells you more.",
      "A skill's formula box is wider, and the button for a Custom Value, such as + Holy Power (user), keeps the skill's normal damage and adds the value to it.",
      "Your own songs, sounds and battle effects are listed by their names, such as Candy Waltz, the way your pictures are.",
      "Animations, Flipbook: battle effects from a sheet of your own can be seen again, in the preview and in the game. Choose the sheet, and it plays all of its pictures from the start.",
      "Fights on the map: what several enemies pay no longer covers each other on 3D maps, wherever they stood.",
      "A new Database entry made with + New is scrolled into view, and long names on the victory screen stay beside their picture.",
    ],
  },
  {
    date: "December 30, 2026",
    title: "Jagged Iron Sword of the Bear: prefixes, suffixes and values of your own",
    summary:
      "Loot can turn up with a prefix or a suffix and better stats, and you can give Database entries fields of your own. Both are optional: until you switch them on, your game stays exactly as it is.",
    items: [
      "New Database tab, Prefixes & Suffixes: tick one box and add the 48 ready-made ones, or make your own. Choose what each adds, where it can appear, how often, and from which level. An example from your own game shows the result while you type.",
      "Enemy drops, chests, gifts and quest rewards follow the chances you set. Any one of them can be always plain, always special, or exactly the piece you want.",
      "Open Shop can sell special pieces, each there only once, with new ones at every visit, after some time, or never.",
      "New command, Open Blacksmith: players pay to have a prefix or suffix made anew, or to add one to plain gear.",
      "Potions join in: a Strong Potion heals more.",
      "New Database tab, Custom Values: name a value such as Holy Power once, and it is a field on the pages you choose. Conditional Branch, Control Variable, formulas and plugins can read it, with nothing to spell or remember.",
      "In battles with friends online, special pieces count as the plain ones for now.",
    ],
  },
  {
    date: "December 29, 2026",
    version: "2.12.0",
    title: "RPGAtlas 2.12.0: fight right on the map",
    summary:
      "Make an action game: Action Combat is new from the ground up, and a second sample game, Thornwood, shows how it is done.",
    items: [
      "Also in this version: skills from level 1 to 99, 752 new icons, 257 new weapons and armors, gear that unleashes skills, text sounds, and ready-made Switch and Gate events. The entries below tell you more.",
      "Fights on the map: the rewards of several enemies, a new level and what a boss says are shown above each other and no longer cover each other. Spells that hit everyone around the hero no longer look as if they strike the hero.",
      "Choose Icon opens much faster in a project with icons of its own.",
      "Projects from older versions open as before, and their map enemies keep the health, damage and behavior they had. To see Thornwood, choose it in New Project.",
    ],
  },
  {
    date: "December 29, 2026",
    title: "Text sounds, gates that open once, and ready-made switches",
    summary:
      "Letters can make a sound while they appear, doors, gates and levers move once instead of all the time, and a lever that opens a gate takes two clicks.",
    items: [
      "Text sounds: choose a sound, its pitch, variance and loudness in Database, System, Audio. Every Show Text can have its own pitch, variance and sound, or be silent. Players turn them off with Text Sounds in Options. Games you already made stay silent until you choose a sound.",
      "Eight short voices to choose from, under Talking: Soft, Deep, Small, Creaky, Robot, Growly, Typewriter and Bubbles.",
      "Ready-made events, Switch: a lever or floor plate that controls a switch or a variable, once or as often as the player likes, already on at the start, back by itself after some seconds, or only with an item.",
      "Ready-made events, Gate: opens with a switch, a variable, a key or a press, then disappears or stays open. Door and Locked Door can show a picture that opens.",
      "New pictures: Yard Gate (two halves), Iron Gate that sinks into the ground, and Wall of Thorns that withers.",
      "Event pages, When it turns to this page: open once, close once or fade away, at the speed you like. The new command Open or Close Event does the same at any moment.",
      "Doors, levers and floor switches now stand still. If a game of yours relied on them moving all the time, choose Keep moving under Pose.",
      "Fights on the map: one press of the attack key is one stroke, and holding it down gathers the strong attack. Bows, crossbows, guns, spears and staffs point the way the hero looks. A weapon with a picture of your own has the setting Its picture points. A training dummy no longer splits in two and fights back.",
      "Thornwood: colored words are shown as they should be, nothing blocks the front doors, the gates open slowly, everyone has a voice of their own, and the old keep is easier to read. A Thornwood project you made earlier is a copy, so make a new one to see this.",
      "Atlas Quest: levers that stay down, flames that die away, and a voice for everyone.",
    ],
  },
  {
    date: "December 29, 2026",
    title: "Fights on the map, made new, and a second sample game: Thornwood",
    summary:
      "Action Combat is easy to find now, enemies have a character of their own, and players can guard, dodge, use skills and change heroes in the middle of a fight.",
    items: [
      "New sample game in New Project: Thornwood, a short action game with a training yard, three heroes and a boss who changes as he weakens. Open its maps to see how each enemy is set up.",
      "Events, Map Enemy: click the map, pick a monster, done. Any other event becomes one with Make this an enemy… at the top left of its window.",
      "Eleven characters for enemies: Wanderer, Guard, Patroller, Hunter, Archer, Charger, Ambusher, Coward, Turret, Boss and Training dummy. Change what it does… sets sight, speed, seven kinds of attack, running away, calling friends and changes when it gets weaker, and says in one sentence what you made and how hard it is.",
      "The map shows how far the chosen enemy sees, strolls and follows. Database, Enemies, On the map sets what an enemy is like in every place.",
      "Every kind of weapon moves differently: three cuts with a sword, slow axes, long spears, arrows, balls of magic. Hold the attack key for a strong attack.",
      "Guard with C, dodge with V, change hero with R, and use skills and items from Quick Slots with 1 to 4. All of it works on gamepads and touch screens, and players can choose other keys.",
      "Elements, states, criticals, traits, Weapon Unleash and Armor Unleash count on the map just as they do in battles.",
      "Attacks are announced by a red shape on the ground. Health bars, a boss bar, damage numbers, and a small display with the hero, the friends and the slots.",
      "Database, System, Action Combat has the rules for the whole game. Weapons can move like another kind, and skills have a time until they are ready again.",
      "An enemy can be gone for good, come back after a while, turn a switch ON or run the commands of its page when it is beaten.",
      "Enemies from older games keep the health, damage and behavior they had. A new guide in Help, Detailed Tutorials: Fights Right on the Map.",
    ],
  },
  {
    date: "December 29, 2026",
    title: "Weapon Unleash and Armor Unleash, 257 new weapons and armors, and clubs",
    summary:
      "Weapons and armor can now use skills by themselves, new games start with a big armory, and each class uses the gear you would expect.",
    items: [
      "Weapon Unleash (Database, Weapons): a chance to use a skill in place of an attack, right after it, or when an enemy falls. The hero's stats count and so does the weapon, so a better weapon makes the same skill stronger.",
      "Armor Unleash (Database, Armors): a chance to use a skill when the wearer is hit, by anything or only by one element, while guarding, after dodging, or when they fall. The Flamebath Robe heals the whole party when fire hits its wearer.",
      "Each unleashed skill has its own chance, strength, target, HP limit, number of times a battle and battle message.",
      "126 new weapons and 131 new pieces of armor, 95 of them with a skill to unleash. The Built-in… button on both tabs shows them in a gallery and adds them to an older game.",
      "New weapon type: Club, with 17 weapons from the Wooden Club to the Hammer of Judgement. 57 new icons.",
      "The ready-made classes no longer use everything. A Mage uses daggers, staves and wands and no heavy armor, a Cleric uses staves, wands, claws and clubs. Classes, Equipment has a new list that ticks what a ready-made class can use.",
      "Names of rare gear are colored in the game's menus. Choose the colors in Types, Item Rarities.",
      "New traits: Gear unleashes skills this often % and Strength of unleashed skills %. Weapons and armor also have a Description.",
      "Changed: a physical skill with an element, such as Flame Slash, now really meets the enemy's weakness or resistance to it.",
    ],
  },
  {
    date: "December 29, 2026",
    title: "Skills from level 1 to 99, 752 new icons, and treasure with its picture",
    summary:
      "All eight classes are rebuilt with 132 new skills and traits that arrive at a level, and chests show the icon of what you find.",
    items: [
      "Every class now learns from level 1 to 99. A Mage learns 38 skills and a Warrior 15.",
      "Actors and Classes: each trait has a From level box. A Warrior can get +10% Attack at level 10, and not a level sooner. The Status menu shows what comes next.",
      "Database, Skills has a Built-in… button with a gallery of all 227 skills. Database, Classes has Ready-made…, which adds a whole class or gives its skills and traits to one of yours. Use them to bring the new ones into an older game.",
      "Choose Icon has 752 new icons under nine headings, and a search box. Try \"sword\", \"potion\" or \"fire\".",
      "Chests, gifts, beaten monsters and quest rewards show the icon before the name. The ready-made Chest, Gift NPC, Monster and Boss events do it by themselves.",
      "New text codes for your own messages: \\item[1], \\weapon[1], \\armor[1], \\skill[1] and \\gold[50]. The Insert button in Show Text puts them in.",
      "Players have a Combat section in Options. Remember Last Choice opens every battle list on the last command, skill, item and target, so a few presses of OK repeat a turn. Turn it off to start at the top each turn.",
      "Long skill lists in battle show more rows, and Left and Right turn their pages.",
      "Troops can have their own song: Database, Troops, Music in this battle.",
      "Atlas Quest plays the recorded soundtrack on its maps and in battle, with special songs for the bosses, and uses all the new classes and skills.",
    ],
  },
  {
    date: "December 29, 2026",
    version: "2.11.0",
    title: "RPGAtlas 2.11.0: menus that use the whole screen",
    summary:
      "The game's menus fill a wide screen, HP and MP have their own colors, bars have pictures, and heroes can wear anything you can think of.",
    items: [
      "Also in this version: chapter two of Atlas Quest, and new projects that start in widescreen. The entries below tell you more.",
      "Projects from older versions open as before. Heroes get the new equipment slots right away, empty until you make something to wear.",
    ],
  },
  {
    date: "December 29, 2026",
    title: "Wide menus, colorful bars, and a window color for every player",
    summary:
      "The main menu, Status, Items, Skills, Equip, Save, Options and the shop now make use of a widescreen game.",
    items: [
      "The party fills the main menu right up to the command list, in any screen shape, and the two never overlap. Each hero shows HP, MP, EXP and their stats.",
      "HP is green, MP is blue and EXP is purple in every window. Choose your own colors in Database, System, Windows & fonts, and watch them in a sample window.",
      "Bars have a picture now: polished glass, crystal, potion, dragon scales, stones, ribbon, or one of your own.",
      "Players can choose the Window Color and Window Transparency in the game's Options.",
      "The shop shows what an item does, and who gets stronger with a piece of gear, before you buy it.",
    ],
  },
  {
    date: "December 29, 2026",
    title: "Heroes with their own traits, and as many equipment slots as you like",
    summary:
      "Every equipment type you add in Database, Types is now a slot that heroes and classes can use.",
    items: [
      "Add a cape, gloves or a pet collar in Database, Types, Equipment Types. Choose if it holds a weapon or armor, and how many a hero can wear.",
      "Actors and Classes have an Equipment page: starting gear, which slots they have, and which weapons and armor they can use.",
      "Actors have a Traits page, like classes and enemies. These traits stay with the hero when they change class.",
      "Weapons and armor can have traits too: a ring against fire, a sword that poisons, or a two-handed weapon that keeps the shield slot empty.",
      "The Status menu has new Elements and Traits lists. They show resistances, bonuses and penalties, and where each one comes from.",
      "Actors can have a nickname, a few words about them, and a highest level.",
      "Map Properties has two new rules: No running here, and No saving here.",
      "Games imported from RPG Maker bring all of their equipment, hero traits, nicknames and no-dash maps along.",
      "In Atlas Quest, Meridian Village has a new camera angle, softer light, deeper shadows and drifting motes.",
    ],
  },
  {
    date: "December 28, 2026",
    title: "New projects start in widescreen, and nobody looks squashed",
    summary:
      "A new project now opens in Large widescreen (1280 x 720), with characters and props that face the screen.",
    items: [
      "Empty maps are 27 x 15 tiles in a game of that size, so there are no dark bars at their sides.",
      "Change either setting in Database, System, Screen.",
      "Projects you already have stay as they are, and a game imported from RPG Maker keeps its own screen size.",
    ],
  },
  {
    date: "December 28, 2026",
    title: "Atlas Quest, chapter two: a boat and a sea to explore",
    summary:
      "The sample game is about twice as long: climb the lighthouse, fight the Gloom at the very top, then sail away to a new village.",
    items: [
      "The lighthouse has an inside now: a ground floor, a stairwell with three lanterns to light, the keeper's loft and the lamp at the top, where the Gloom is waiting.",
      "Lighting the lamp no longer ends the game. Captain Jory gives you a boat, and you sail the Lantern Sea, a world map with islands and treasure.",
      "Whirlpools keep you out of the far, harder waters until you have helped the village of Bellhaven ring its Tide Bell again.",
      "Also new: Echo Grotto, Palm Key, two side quests, a fourth hero, 9 enemies, and better weapons and armor.",
      "Atlas Quest now opens in Large widescreen (1280 x 720), and its people and props face the screen, so nobody looks squashed. Its older maps have been tidied up too.",
      "For your own maps: an event in the water now stops a boat or a ship and can start when you sail into it. Pick the new Whirlpool or Great Bell picture for one.",
      "Water no longer shows a line of foam along the edge of a 3D map whose picture stops at the map's edge.",
      "Projects you made earlier from the Atlas Quest sample stay as they are. Make a new game from the sample to play chapter two.",
    ],
  },
  {
    date: "December 28, 2026",
    version: "2.10.0",
    title: "RPGAtlas 2.10.0, now with a soundtrack",
    summary:
      "10 new original songs come with RPGAtlas, free to use in any game you make or sell.",
    items: [
      "There is a song for the title screen, a town, a festival, an airship, a dungeon, a battle, a villain, the final boss, friendship and the ending.",
      "The entry below tells you where to find and hear them.",
      "Projects from older versions open as before, and your games sound the same until you choose a new song.",
    ],
  },
  {
    date: "December 28, 2026",
    title: "A soundtrack for your game",
    summary:
      "10 new recorded songs come with RPGAtlas, from the title screen to the final boss and the ending.",
    items: [
      "New: Where the Map Ends, Morning at Millbrook, Lanterns on Market Street, Above the Weather, Torches Down, Crossed Blades, The Iron Regent, Crown of the Last Hour, The Promise We Kept and The Long Way Home.",
      "Choose them wherever you choose music, under the heading Soundtrack. Listen to them first in Tools, Audio Manager.",
      "They start over on the beat, and the last chord rings on under the new beginning.",
      "The 17 songs from before are still there, and your games sound as they did until you change them.",
      "An exported web page or web zip only carries the songs your game uses. The app and exported Windows games are about 30 MB bigger now.",
    ],
  },
  {
    date: "December 28, 2026",
    version: "2.9.0",
    title: "RPGAtlas 2.9.0, with a world of monsters and battles that show off",
    summary:
      "60 kinds of monster, 154 battle animations, 128 states, boss fights and a victory screen, and your game now fills the whole window.",
    items: [
      "New projects start with 74 enemies and 62 troops. Every monster also walks on the map, and can chase the player.",
      "Big galleries of ready-made monsters, animations and states, with moving pictures and plain words.",
      "Battles open with a screen effect, show health bars over enemies, and end on a victory screen. Bosses get a big bar of their own.",
      "The game picture fills its window up to full screen and stays sharp, and a 3D map no longer has to float in the sky.",
      "Right-click any prop or block for everything you can do with it, and cure squashed trees and people with one setting.",
      "There is one way to add your own art, the import-assets folder. Your characters keep every pixel, can have any size, and show up in playtests.",
      "Changed: an enemy skill for all heroes now hits all of them, where it used to hit only one. Check such fights in games you already made.",
      "The entries below tell you more about each of these.",
      "Projects from older versions open as before. Export your games again to give them everything new. Players keep their saves as long as the game's title stays the same.",
    ],
  },
  {
    date: "December 27, 2026",
    title: "A world of monsters",
    summary:
      "There are now 60 kinds of monster in 74 ready enemies and 62 troops, each with tricks of its own, a sprite that walks on the map, and a gallery to choose them from.",
    items: [
      "New: 34 monster pictures, from Sewer Rat, Living Bomb and Mimic to Vampire, Kraken and Red Dragon. All 60 kinds also have a walking sprite for the map, and the giants really are big there.",
      "New projects start with 74 enemies, 62 troops and 69 new skills, such as Dive Attack, Stone Gaze, Frost Breath and Feeding Frenzy. 13 of the troops are boss fights.",
      "New: Built-in… in Database, Enemies and Troops opens a gallery of monsters with what they do in plain words. Games you already started stay as they are until you add some there, one by one or with Add all that are missing.",
      "Enemies can do more on their turn (Database, Enemies, Actions): guard, wait, run away, call for help, warn one turn before a big attack, aim at the weakest hero, say something, and do a thing only a few times in a battle.",
      "New moments to act: when a friend is hurt, when a hero is hurt, when it is alone, or while it has company.",
      "New traits: gets up once after falling, splits in two when hit, uses a last skill as it falls, is healed by an element, starts the battle with a state, and gives a state to whoever touches it.",
      "The Enemies tab shows the monster in battle and on the map, says what it does in plain words, and names the level at which it is a fair fight. The Troops tab shows the whole group and its rewards.",
      "The ready-made Monster event lets you choose the troop by picture and takes its look from it. It can stand, wander or chase the player, be gone for good or come back, and leave gold or an item. The party can run away from it if you allow it.",
      "New: a ready-made Boss event, who speaks before the fight.",
      "New: Movement can be Chase the player in every event, with how far it sees.",
      "New skill scope: Only the user.",
      "Changed: an enemy skill for all heroes now really hits all of them. Until now it hit only one. If a fight in your game got too hard, lower the skill's power or how often it is used.",
    ],
  },
  {
    date: "December 27, 2026",
    title: "Health bars over enemies, bosses, and clearer battles",
    summary:
      "Every enemy now has a health bar over its head, words and numbers no longer cover each other, and a boss gets a big bar and a big end.",
    items: [
      "New: a health bar over every enemy. It drops at once and a pale part follows, so you see how much a hit took. It turns yellow at half and red when the enemy is nearly beaten.",
      "Choose when enemies show their health in Database, System, General, under Battles: always, after the first hit, or never.",
      "DEFEATED now stands above the damage number instead of on top of it. The same goes for all other words over a fighter, and they are easier to read.",
      "New: tick This is a boss for an enemy (Database, Enemies). It gets a wide health bar with its name at the top, the battle opens with its name, and the ground shakes when it falls. The Stone Guardian and The Gloom in Atlas Quest are bosses now.",
      "New: WEAK! and RESISTED show when a hit's element makes it stronger or weaker, and CRITICAL! shows over critical hits. You can turn off the words about elements under Battles.",
      "Combos are counted as they land: 3 HITS and the total damage.",
      "New: Same again. From the second round on, press Dash (Shift) at the first hero's commands, or click Same again, and everyone does what they did last round. This is for turn-based battles.",
      "The list of targets shows health bars too, also in battles with friends online.",
      "Raised and lowered stats stay visible, such as ATK with an arrow up, and a shield shows who is guarding.",
      "Enemies are knocked back when they are hit. In the party window the bars slide, a hero's line flashes when they are hurt, and a hero who is nearly beaten is short of breath.",
      "State names and the arrow over an enemy now sit close to its head, whatever its size.",
    ],
  },
  {
    date: "December 27, 2026",
    title: "Screen effects into battle, and a victory screen",
    summary:
      "The map now shatters, burns or swirls away when a battle starts, puts itself back together afterwards, and a won battle ends on a screen that counts up your rewards.",
    items: [
      "New: 17 screen effects for the start of a battle, such as Shattering glass, Sword slash, Burning paper, Big doors, Closing star or a soft fade. There is also Surprise me, and No effect.",
      "When the battle is over, the same effect runs backwards and the map comes back together. You can choose a different one for the way back.",
      "Choose them in Database, System, General, under Battles. A small screen beside the lists plays the effect over your own start map. You can also set the speed and turn the sound off.",
      "A troop can have an effect of its own (Database, Troops), so a boss fight can start like no other.",
      "New victory screen: every hero's EXP bar fills from where it was before the fight, level-ups show which stats went up and which skills were learned, the money counts up, and the items found come in one by one.",
      "On the victory screen, press OK once to skip the counting and once more to go on. A click works too.",
      "Untick Victory screen under Battles to have the battle tell its rewards line by line, as before.",
      "Players who ask for less motion get a soft fade, and the Battle Speed option speeds up the effects and the counting.",
      "Games you already started use Shattering glass and the victory screen from now on. Games that come from RPG Maker start with Rush in, which looks like RPG Maker's own.",
    ],
  },
  {
    date: "December 27, 2026",
    title: "128 built-in states, and many new things a state can do",
    summary:
      "Every game now has a big library of ready-made states: freeze, charm, silence, shield, haste, fighting styles, doom and many more.",
    items: [
      "There were 8 built-in states, now there are 128, each with its own icon, colors and messages. They are sorted under headings such as Can't act, Stronger or Protected.",
      "Games you already started get the new ones too, the next time you open them. Your own states and your changes stay as they are.",
      "New Browse button wherever you choose a state (skills, items, Change State, Change Enemy State): a gallery that says in plain words what every state does. You can search for words such as fire or healing.",
      "New Built-in button in Database, States: bring back any built-in state you deleted, or add a second copy to change.",
      "The States tab shows a summary of what the state does while you change it.",
      "New: a fighter can lose control and attack its enemies, anyone, or its own side. States such as Paralyzed only take hold some of the time.",
      "New: barriers that soak up damage, a last chance that survives a deadly blow, states that spread to friends, and states that do something when their time runs out (Doom, a bomb, Chilled turning into Frozen).",
      "New: a kind of damage can end a state (fire thaws Frozen), a state can take others away (Haste ends Slowed), and a state can last until it is cured.",
      "New looks in battle: tiny, huge, see-through, made of ice, made of stone, shivering, swaying or glowing. Pick any painted effect for when the state lands.",
      "Skills and items can now Cure every bad state or Remove every good state.",
      "New traits: Physical damage returned as HP % and Physical damage sent back to the attacker %.",
      "The Status menu lists the states a hero has right now, what they do and how long they last. Point at a state's icon in battle to read the same.",
      "States that come along from RPG Maker keep their messages, and confused or charmed fighters now act that way.",
    ],
  },
  {
    date: "December 27, 2026",
    title: "154 built-in battle animations, and a gallery to choose them from",
    summary:
      "Every game now has a big library of ready-made animations: weapons, spells, healing, ailments, feelings and more.",
    items: [
      "There were 12 built-in animations, now there are 154: dragon fire, a phoenix, meteor showers, tidal waves, black holes, angel wings, poison, sleep, hearts, level-ups, teleports and many more, all with sounds.",
      "Games you already started get the new ones too, the next time you open them. Your own animations and your changes stay as they are.",
      "New Browse button beside the battle animation of skills and weapons, and in Play Animation: a gallery of moving pictures. Click one to see and hear it, then press Use this one.",
      "New Built-in button in Database, Animations: bring back any built-in animation you deleted, or add a second copy to change.",
      "Animations are sorted under headings such as Fire, Ailments or Blows and weapons. You can show one heading at a time, and give your own animations a heading.",
      "Make your own from 118 painted effects and 63 new pictures: swords, claws, leaves, skulls, stars, crowns and more.",
      "New effect Flying pictures: any of those pictures, or any icon of your game, can fall, float up, burst out, circle, be thrown or pop up over a head.",
      "Flying bolts can be water, thunder, wind, earth, poison, holy light, or any picture, such as a throwing knife.",
      "The preview shows a hero and monsters on a real battlefield, with Slow motion, Repeat and Three targets.",
    ],
  },
  {
    date: "December 27, 2026",
    title: "Your own characters are sharp, and as big as you like",
    summary:
      "Sprite sheets you add keep all their detail in the game, and every character has a size you can set.",
    items: [
      "Detailed sheets used to be shrunk to one tile, 48 pixels wide, and looked blurry. Now 3D maps, battles and zoomed-in maps show every pixel you drew.",
      "New Size button beside the Sprite in Database, Actors, beside the Graphic of an event, and on the character's card in Resource Manager, Your Art.",
      "It shows the character next to a standard hero. Pick any size from 25% to 400%, or press As big as the picture itself.",
      "It works for built-in characters too, so a troll can be a giant. The size counts everywhere that picture is used.",
      "Without a face picture of their own, characters you added now get a proper portrait in menus and messages: head and shoulders.",
      "Balloons and name tags sit above the head of tall characters.",
      "Nobody changes size in your games until you choose it.",
    ],
  },
  {
    date: "December 27, 2026",
    title: "Your own characters show up in playtests, and there is one way to add art",
    summary:
      "Pictures and sounds you add now work when you playtest, and the import-assets folder is the only place to put them.",
    items: [
      "Fixed: a playtest showed the standard hero instead of your own sprite sheet. Faces, monsters, tiles, pictures and sounds you added were missing there too.",
      "To add art or sound, choose Tools, Open import-assets Folder, and paste your files. That is now the only way, so the Asset Browser is gone.",
      "The Resource Manager opens on a new Your Art tab: see everything you added, search it, rename it, remove what your game doesn't use, and see which files need help.",
      "The ready-made tile sets moved to the new Art Packs tab beside it.",
      "If your game loses its copy of a picture that is still in import-assets, RPGAtlas puts it back by itself.",
      "The note in a game's assets folder used to say you could add files there. It now points to import-assets.",
    ],
  },
  {
    date: "December 27, 2026",
    title: "A right-click menu for trees and blocks, and no more squashed trees",
    summary:
      "Right-click any prop or block for everything you can do with it, and choose how flat pictures are shown on 3D maps.",
    items: [
      "Right-click a piece on the map or in the Outline: Cut, Copy, Paste here, Duplicate, Raise, Lower, Move to the ground, Group, Lock, Hide, Rename, Select all like this, Replace with, Save to My Pieces, and more.",
      "Show in Outline finds the piece in the list on the right and lights it up. In the Outline, Go to it on the map leads the other way.",
      "New Properties window (press Enter): everything about a piece in one place, or about many pieces at once.",
      "Trees and people looked squashed near the bottom of a 3D map. Now you can choose: stand in the world (as before), turn to the camera (Y-billboarding), face the screen (never squashed), or always look the same, wherever the camera is.",
      "Choose it for the whole game in Database, System, Screen: for characters, the player and props. One prop can differ in its Properties, and one event page under Appearance.",
      "Your games look as they did until you change this. To cure squashed trees and people, choose Face the screen.",
      "The browser's menu (Back, Refresh, Save as, Print) is gone from the app, and Ctrl+R can't reload it any more. Text boxes keep Cut, Copy and Paste.",
    ],
  },
  {
    date: "December 27, 2026",
    title: "Your game fills the whole window",
    summary:
      "The game picture now grows with its window all the way up to full screen, stays sharp, and is never stretched.",
    items: [
      "It used to stop growing at 1.6 times its size. Now it follows the window, in playtests and in exported games. If you had set your own Screen scale, that limit is kept.",
      "New in Database, System, Screen: In a bigger window. Fill the window, fill it and show more of the map at the sides (no bars on a widescreen monitor), whole steps for the sharpest pixels, or stop at a set size.",
      "New Screen shape list there too, with two widescreen sizes to pick from.",
      "3D maps are drawn in the full detail of the screen, so a big picture is a sharp one. A slow computer lowers the detail by itself.",
      "F11 or Alt+Enter fills the screen, now in playtests and web games too. The mouse pointer hides when it rests.",
      "Esc still works as the game's own key in full screen. Hold it down to leave.",
      "Start in full screen is a new tick box for exported games, and a game remembers if the player had it full screen.",
      "Players find Picture Size and 3D Detail in the game's Options.",
      "The playtest window opens in the shape of your game.",
    ],
  },
  {
    date: "December 27, 2026",
    title: "No more sky around your map",
    summary:
      "A 3D map can now fill the whole screen when you play, like in RPG Maker, instead of floating in the sky.",
    items: [
      "New in the Light tab, under Camera in the game: Past the edge of the map. It is in Map Properties, HD-2D, too.",
      "Never show it: the camera looks from far away and stops at the edges of the map. Rooms smaller than the screen sit in the middle, on black.",
      "Plain black: the same view as before, with black instead of the sky.",
      "Show the sky is how it always was, and your maps stay that way until you change them. Each map has its own setting.",
    ],
  },
  {
    date: "December 27, 2026",
    version: "2.8.0",
    title: "RPGAtlas 2.8.0, with quests, nights and RPG Maker art",
    summary:
      "Quests can be finished, your game can have its own day and night, and RPG Maker games bring their pictures and sound along.",
    items: [
      "A Quest Giver completes the quest and pays the reward when the player comes back with everything done.",
      "Your game can have a running clock, with moonlit nights and windows that glow.",
      "Sword fights on the map look right in 3D, and can give EXP and gold.",
      "Import from RPG Maker brings the art, music and sounds of your MV or MZ game.",
      "A question stays on the screen while the player picks an answer, and chests name the treasure.",
      "Many small things that got in the way while painting maps and writing events are fixed.",
      "The entries below tell you more about each of these.",
      "Projects from older versions open as before. Export your games again to give them everything new. Players keep their saves as long as the game's title stays the same.",
    ],
  },
  {
    date: "December 27, 2026",
    title: "Bring your RPG Maker game along, pictures and all",
    summary:
      "File > Import from RPG Maker now brings the art and sound of your MV or MZ game with it, so your maps look the way you made them.",
    items: [
      "Map tiles, water, walls, characters, faces, monsters, icons, pictures and the title picture come along. So do your music and sounds.",
      "Choose Folder opens the normal Windows folder window. Your RPG Maker game is only copied, never changed.",
      "Trees, signs and other objects from RPG Maker's top layer stay on the ground, where the hero can walk in front of them.",
      "The Import Report counts the pictures and sounds, and tells you when a file was missing.",
      "Your maps start out flat, like before. Press \"Play it in 3D\" under a map to give it depth and light.",
      "Opening another game no longer keeps the last game's zoom and position.",
    ],
  },
  {
    date: "December 27, 2026",
    title: "A clock for your game, and nights you can see",
    summary:
      "Your game can have its own day and night, events can change the time, and dark maps look much better.",
    items: [
      "Database > System > Map systems: choose how long a full day lasts and the hour a new game starts.",
      "The new command Set Time of Day (page 4) jumps to an hour. Use it for a nap, or for a story scene at sunset.",
      "Nights that follow the clock are moonlit instead of black. Lit windows, lamps and mushrooms glow, and lamplight is golden.",
      "People no longer have thin shadow stripes when the sun is low.",
      "Events have a Pose: hold the first, middle or last picture, for levers, doors and sleeping cats.",
      "An event whose page has no picture no longer blocks the way after it is gone.",
    ],
  },
  {
    date: "December 27, 2026",
    title: "Easier painting, map fights and talking",
    summary:
      "Many small things that got in the way while making games are fixed, from the Library search to sword fights on the map.",
    items: [
      "Library search looks in every group when the chosen one has no match, and a piece you just saved is never hidden behind an old search.",
      "Regions can be painted with Rectangle, Circle, Fill and Eraser, just like the ground.",
      "Scatter at random plants a stamp only on free spots, never in water or on top of somebody. Your stamps are in the Library, under Mine.",
      "Sword fights on the map look right in 3D. Tick Rewards to give EXP and gold for a win, and the hero always stays in the picture.",
      "Fighters who cannot act stand still and glow in the color of their state.",
      "Messages in the middle of a battle no longer cover the party's health.",
      "Friends who follow the hero no longer show through the hero.",
      "A single drawing you bring in now waddles when it walks.",
      "Dialogue & Cutscenes: Write the answer adds the reply to a topic in one click.",
      "The Visual UI / HUD Designer keeps up while you type, and its little map box works.",
      "The words on the title screen are easy to read on bright pictures.",
      "Event pages show the comparison they really use, like \"5 or more\".",
    ],
  },
  {
    date: "December 27, 2026",
    title: "Quests you can finish, and questions that stay",
    summary:
      "A Quest Giver now completes the quest and pays the reward, a question stays on screen while the player answers, and chests say what you found.",
    items: [
      "Quest Giver: when the player comes back with every objective done, the quest is completed and its rewards are handed over. There is a new line for \"What they say when it's done\".",
      "Show Choices right after Show Text: the question stays on the screen until the player picks an answer. This works in games you already made, too.",
      "Chest: the message names the treasure, like \"Found Cottage Key!\", instead of \"Found ×1!\".",
      "Pick destination on map shows houses, trees and characters, so you can see where the hero will arrive.",
      "Shopkeeper: the goods you add are easier to read and have their own line.",
      "Events you placed earlier stay as they are. Place a new Quest Giver or Chest to get the new behavior.",
    ],
  },
  {
    date: "December 27, 2026",
    title: "An easier start for new game makers",
    summary:
      "Commands you add to an event stay in the order you add them, pick lists show plain names, and an empty game is really empty.",
    items: [
      "In the event editor, + Add puts the new command right below the selected one. Add Show Text and then Show Choices, and the choices come after the text.",
      "To put a command in an exact spot, click an \"Add command…\" line first, as before. Move Up in the right-click menu moves a command higher.",
      "Pick lists for items, skills, weapons and more say \"1: Potion\" instead of \"1: Icon 24 · Potion\".",
      "A new game made with \"Empty map\" no longer starts with two switches named after the sample game's story.",
    ],
  },
  {
    date: "December 26, 2026",
    version: "2.7.0",
    title: "RPGAtlas 2.7.0, with all-new battles and menus",
    summary:
      "Battles, menus and message windows in your games look and play much better, and props on 3D maps stand firmly on the ground.",
    items: [
      "Battles have a new screen with a front and a back row, fighters who stand on the ground and breathe, and painted effects for every kind of attack and spell.",
      "No turn is wasted when a target is already gone. Players can take back an order and speed battles up.",
      "Skills, Equip, Status and Items fill the screen, show the whole party, and say what a choice does before you make it.",
      "Show Text windows shrink to fit their words. The editor shows a live preview and has buttons for the text codes.",
      "Right-click is Cancel everywhere in a game.",
      "Props on 3D maps no longer hover above their shadows, and the quest log is only as big as it needs to be.",
      "The entries below tell you more about each of these.",
      "Projects from older versions open as before. Export your games again to give them everything new. Players keep their saves as long as the game's title stays the same.",
    ],
  },
  {
    date: "December 26, 2026",
    title: "Props stand on the ground, and battles look the part",
    summary:
      "Bushes, barrels and other props no longer hover above their shadows on 3D maps, and attacks and spells are longer, bigger and drawn in much more detail.",
    items: [
      "Props and fences on 3D maps now stand right on the ground. Things that are meant to hang or hover, like icicles, bunting and wisps, stay where they were.",
      "Shadows start where a thing touches the ground, in sunlight and in lamplight, and on big maps as well as small ones.",
      "Every kind of spell has its own painted effect: Fire, Ice, Lightning, Water, Wind, Earth, Holy light, Darkness, Poison, Healing, Revival, Meteor and Magic burst.",
      "Casters gather power in a magic circle first. Fireballs, ice shards and other flying spells then cross the field to their target.",
      "Heroes run up to the enemy and swing the weapon they carry. Swords slash, spears stab, hammers thump and bows shoot arrows. Enemies run in and claw, sting or slash.",
      "Effects last about twice as long as before. The damage number appears when the blow lands, and stays up longer. The battle log says who is doing what while it happens.",
      "Too slow for you? Hold OK or Dash, or set Battle Speed in Options, and the effects speed up too. Reduced Motion keeps them calm.",
      "Database > Animations has a new kind of item called Painted effect. Pick an effect, its color, size and length, and watch it in the preview.",
      "New games start with 12 ready-made animations instead of 3. In your older projects, the 3 built-in ones get the new look if you never changed them.",
      "A skill or weapon with its animation set to (automatic) picks an effect that fits its element and name.",
      "Games you exported before keep the old look. Export them again to get the new one.",
    ],
  },
  {
    date: "December 26, 2026",
    title: "No wasted turns in battle, and right-click is always Cancel",
    summary:
      "Heroes find a new target when theirs is gone, orders can be taken back, battles can be sped up, and the browser's own menu no longer opens during a game.",
    items: [
      "When an enemy is beaten before a hero's turn comes, the hero turns to the next enemy. An arrow and a message show who it is. Hits left over from a combo go to the next enemy too.",
      "A heal or potion meant for somebody who has fallen goes to whoever is hurt most. If a hero can no longer do what they were told, they attack instead of standing still.",
      "Enemies with the same name get a letter, like Slime A and Slime B, so you can tell which one you are aiming at.",
      "Right-click works as Cancel everywhere in a game: in every window, on the map, and on the dark bars beside the picture. The menu with Back, Refresh, Save as and Print is gone.",
      "Made a mistake? Press Cancel while giving orders to go back to the hero before. In turn-based battles only.",
      "Hold OK or Dash to speed up a battle, or set Battle Speed in Options to Normal, Fast or Fastest.",
      "The battle lists remember your last skill, item and enemy. The list for healing opens on whoever is hurt most. Two heroes can no longer both be promised the last potion.",
      "Enter a number and Enter a name can be used with the mouse. Cancel now puts the first number back instead of accepting what you dialed.",
      "Cancel stops a walk you started by clicking on the map. Pressed in the middle of a step, it still opens the menu.",
      "A window that opens under a mouse lying still no longer changes what you picked with the keys.",
      "Games you exported before keep the old behavior. Export them again to get the new one.",
    ],
  },
  {
    date: "December 26, 2026",
    title: "New Skills, Equip, Status and Items menus",
    summary:
      "The menus players open during a game now fill the screen, show the whole party at once, and tell you what a choice does before you make it.",
    items: [
      "Skills, Equip and Status open right away. They no longer ask you to pick a hero first. Q and E (Page Up and Page Down, or the shoulder buttons on a gamepad) go from hero to hero, and so do the arrow buttons and faces at the top.",
      "Skills lists everything the party knows, with the faces of who knows it. If several heroes know a skill, you choose who uses it, and you see who is strongest and how much MP each has left.",
      "Equip shows what a hero wears and everything in the bag that fits. Point at a piece to see every stat before and after, green for better and red for worse. Best gear and Take everything off do it all in one go.",
      "Status draws a hero's stats as a shape. Shaded areas show where they are higher or lower than the party average, a friend, themselves without gear, or their next level. Left and Right change what they are compared with.",
      "Items has tabs, and shows how much HP and MP each hero would get back. It won't let you waste a potion on somebody who doesn't need it.",
      "The main menu shows HP, MP, EXP, states and rows, where you are, how long you have played, and what each entry is for. Click a hero to open their Status.",
      "Save slots show the place, level, time played, date and party faces.",
      "Healing spells for the whole party now reach the whole party when cast from the menu. They used to heal one hero.",
      "Colorblind Assist now also changes the better and worse colors, to blue and orange.",
      "A story message can no longer pop up on top of the menu when you open it at the very same moment. It waits until you close the menu.",
      "Q and E also switch between quest groups in the Journal. If your game already uses those keys for something else, it keeps them.",
      "Games you exported before keep the old menus. Export them again to get the new ones.",
    ],
  },
  {
    date: "December 26, 2026",
    title: "Message windows that fit their words, and text codes at the press of a button",
    summary:
      "Show Text windows shrink to fit what they say, the Dim look stays readable, and the editor shows you each message as you write it.",
    items: [
      "Show Text has two new tick boxes: Auto-shrink width and Auto-shrink height. Both are on for every new message. Untick either one to keep the full-size window.",
      "Messages you made before keep their full size. Open one and tick the boxes to shrink it.",
      "Dim windows are darker, and the shade now goes all the way to the bottom.",
      "A live Preview in the Show Text window shows the message on your map as players will see it. Play types it out. Whole screen shows where it sits.",
      "New buttons above the text do the codes for you: bold, italic, Color, Icon, bigger, smaller, Insert (names, numbers, gold, button pictures) and Pauses. Clear takes them out again.",
      "Show Choices and Dialogue & Cutscenes have the same buttons.",
      "The Text Size option in a game now makes messages larger too, and a speaker's name is no longer cut off when the window is at the top.",
      "The window titles no longer have a dash before RPGAtlas.",
      "Games you exported before keep the old windows. Export them again to get the new ones.",
    ],
  },
  {
    date: "December 26, 2026",
    title: "A new battle screen, front and back rows, and a tidier quest log",
    summary:
      "Fighters stand on the ground in two rows and breathe, commands no longer cover the enemies, and the quest log is only as big as it needs to be.",
    items: [
      "Everyone in a battle now stands on the ground, in the lower half of the screen, with a shadow at their feet. Heroes are drawn larger and sharper.",
      "Heroes no longer bob up and down. They breathe: the chest swells a little and the feet stay still. A fallen hero lies on the ground.",
      "New state: Float. It lifts a fighter off the ground and makes physical attacks miss them more often. New games also get a spell for it, Levitate. For a state of your own, tick Floats in battle under Database > States.",
      "You can now see the rows: front row heroes stand closer to the enemies. The front row hits at full strength. The back row hits 25% softer with physical attacks, but takes 25% less physical damage and is attacked less often.",
      "Move Back and Move Up are new battle commands that change a hero's row and use their turn. Formation in the main menu now shows the two rows with faces.",
      "Commands, skills, items and targets open in the bottom left corner, beside the party's health. An arrow shows who you are aiming at, and you can click an enemy to choose it.",
      "Skills can have a Description, which players see while choosing them in battle.",
      "The quest log shrinks to fit its quests. While the main menu is open it moves to the bottom right corner, and it steps aside for windows that need the space.",
      "Enemies and heroes go back to their idle motion after being hit. They used to freeze after the first hit.",
      "Games you exported before keep the old screen. Export them again to get the new one.",
    ],
  },
  {
    date: "December 26, 2026",
    version: "2.6.1",
    title: "Battle effects stay on target in large windows",
    summary:
      "Damage numbers and spell effects now appear on the right fighter, whatever size the game window is.",
    items: [
      "In a large or small game window, damage numbers, spell bursts and battle animations used to land away from their target or off the screen. They now land where they should.",
      "Games you exported before keep the old behavior. Export them again to get the fix.",
    ],
  },
  {
    date: "December 25, 2026",
    version: "2.6.0",
    title: "RPGAtlas 2.6.0, with a new Atlas Quest to play",
    summary:
      "The sample game is now a complete short adventure in 3D, and every window in the editor has larger, clearer text.",
    items: [
      "Atlas Quest is all new. Relight the lighthouse at Driftwood Shore: seven places to explore, four quests, puzzles, two big battles and an ending.",
      "To play it or look inside, make a new game from the Atlas Quest sample in the Project Manager.",
      "The map the guides use for layers and zones is still there, now called Lesson: Layers and Zones.",
      "Every window now has larger text and more room, including the Plugin Manager, Character Generator, Generator Hub, Event Searcher, HUD Designer and Help.",
      "The windows for importing tiles and sprite sheets use plain words, such as Size of one tile and Gap between tiles.",
      "In every game, a map smaller than the screen, such as a little room, now sits in the middle instead of the top left corner.",
    ],
  },
  {
    date: "December 25, 2026",
    version: "2.5.0",
    title: "RPGAtlas 2.5.0, with real Windows games in one click",
    summary:
      "Export your game as a Windows program that opens in its own window, with its own icon and its own saves.",
    items: [
      "File > Export Standalone Game > Make Windows Game makes one .exe file. You choose its name and where it goes.",
      "Players double-click it and play. It no longer opens in their web browser, and they have nothing to install.",
      "Each game keeps its own saves on the player's computer. A new version with the same title keeps them.",
      "F11 or Alt+Enter fills the screen.",
      "The export window has larger text, says what each kind of export is for, and tells you when your game is ready.",
      "Games you exported before still work as they did. Export again to get the new window; players then start with fresh saves.",
    ],
  },
  {
    date: "December 25, 2026",
    version: "2.4.4",
    title: "RPGAtlas 2.4.4, with clearer help pages",
    summary:
      "This release has the easier to read Resource Manager and Audio Manager, cleaner icons, and help pages that match the app.",
    items: [
      "The faint lines beside some built-in icons are gone.",
      "The help pages now say how to use your own music and pictures: paste them into your game's import-assets folder.",
      "They also say where playtest saves are kept: on your computer, not in your game's folder.",
      "Projects from older versions open as before.",
    ],
  },
  {
    date: "December 25, 2026",
    title: "Easier to read Resource Manager and Audio Manager",
    summary:
      "The Resource Manager and the Audio Manager are bigger, with larger text, pictures and buttons.",
    items: [
      "The Resource Manager shows bigger pictures and full names, and its tabs stay in view as you scroll.",
      "The Audio Manager keeps Stop everything at the bottom of the window, always in reach.",
      "Both windows stay the same size on every tab, and each tab opens at its top.",
      "Map Properties no longer shows a sliver of scrolled settings above its tabs.",
    ],
  },
  {
    date: "December 25, 2026",
    version: "2.4.3",
    title: "RPGAtlas 2.4.3, with an easier to read Terrain Studio and Asset Browser",
    summary:
      "Terrain & Autotile Studio and the Asset Browser are bigger, with larger text and tidier layouts.",
    items: [
      "Terrain & Autotile Studio stays the same size on every step, and its options have their tick boxes on the left.",
      "The last step shows its check list beside the preview.",
      "The Asset Browser has bigger pictures and buttons, and fills more of the screen.",
      "Unused only is now a tick box, so you can see at a glance whether it is on.",
    ],
  },
  {
    date: "December 25, 2026",
    version: "2.4.2",
    title: "RPGAtlas 2.4.2, with an easier to read Dialogue & Cutscenes window",
    summary:
      "The Dialogue & Cutscenes window now has the larger text and tidier layout of the event editor and the Database.",
    items: [
      "Larger text in the workspace, and in its Speakers, Preview and Only if… windows.",
      "Each player choice and each topic is a numbered card, with full-width boxes for its text and where it goes.",
      "Ask once has its tick box on the left, and says what it does.",
      "In the conversation tree, what the player picked sits on its own line above the reply.",
    ],
  },
  {
    date: "December 25, 2026",
    version: "2.4.1",
    title: "RPGAtlas 2.4.1, with easier to read event and command windows",
    summary:
      "The event editor, every event command window and Generate Random Map now have the larger text and tidier layout of Map Properties and the Database.",
    items: [
      "The event editor is bigger. Its settings, its command list and the command you are editing each scroll on their own.",
      "Tick boxes sit to the left of their names, and many say what they do, such as Can escape and Continue on loss in Start Battle.",
      "Add Command has larger buttons, and Script gives you a taller box to write in.",
      "The quick event windows, such as New Villager, New Chest and New Door, match too.",
      "Generate Random Map fits its choices on two rows, with Set as Starting Map below them.",
    ],
  },
  {
    date: "December 25, 2026",
    version: "2.4.0",
    title: "RPGAtlas 2.4.0, with easier to read Map Properties and Database",
    summary:
      "Map Properties and the Database have larger text and a tidier layout, and you can right-click a map to edit it.",
    items: [
      "Right-click a map in the Maps list and choose Edit Map to open its Map Properties.",
      "Both windows use larger, brighter text.",
      "Tick boxes now sit to the left of their names, most with a short line saying what they do. Click anywhere on the option to switch it.",
      "Map Properties groups its settings under headings, such as Lights and shadows, Surfaces and Weather and color.",
      "The Database is wider and stays the same size on every tab. The tab names, the list and the settings each scroll on their own.",
      "The Types tab shows all eight lists at once, and descriptions have a full-width box to write in.",
      "Projects from older versions open as before.",
    ],
  },
  {
    date: "December 25, 2026",
    version: "2.3.0",
    title: "RPGAtlas 2.3.0, with hundreds of new map pieces",
    summary:
      "This release brings together everything new since 2.2.0: a much bigger Library, a Save button, smoother typing and painting, and fixes for map layers.",
    items: [
      "Download it from the Releases page on GitHub: an installer, or a single RPGAtlas-Desktop.exe that runs without installing.",
      "Projects from older versions open as before.",
      "The notes below, down to 2.2.0, tell you about each new thing.",
    ],
  },
  {
    date: "December 24, 2026",
    title: "Hundreds of new tiles, blocks and props",
    summary:
      "The Library now has four times as many built-in tiles, five times as many blocks and buildings, and a Save button sits next to Undo and Redo.",
    items: [
      "Tiles: over 220 new grounds, waters, floors, walls, windows, doors, roofs, cliffs, fences and shop signs, from lavender fields to city roads.",
      "Props: over 300 new trees, plants, rocks, furniture, shop goods, farm tools, treasure, seaside and modern things.",
      "New buttons above the props sort them: Trees, Plants, Rocks, Home, Town, Farm, Dungeon, Magic, Seaside and Modern.",
      "Blocks: over 250 new blocks, slopes, stairs, roofs, columns and ready-made buildings, such as a castle keep, a chapel, a windmill and a pyramid.",
      "Scenes is a new group of furnished places: a bedroom, a tavern, a throne room, a market, a graveyard, a campsite and more. Place one, then double-click to change any part of it.",
      "Save, to the right of Undo and Redo, saves your game right away and shows a tick when it is done. Ctrl+S does the same.",
      "Lamps and other glowing props now shine in the dark as soon as you place them.",
      "The Street Lamp in the Lamps group no longer draws two lamps on top of each other.",
      "Your own games keep every tile they already use. The new ones are added after them.",
    ],
  },
  {
    date: "December 24, 2026",
    title: "Tinted and overhead layers show up again",
    summary:
      "Map layers with a Tint colour no longer disappear, and layers you add above the characters now show in the 3D view too.",
    items: [
      "Before, a tinted layer with more than one tile was left out of the map in the editor and in the game.",
      "In 3D, a layer with its slot set to Above used to show only where the Overhead layer had a tile too. Now all of it shows, one tile above the ground.",
      "Faint layers work in 3D as well, even below 25% opacity. Anything less than half solid, like haze, casts no shadow.",
      "Maps that already use such layers will look different: what you set up is now really there. If you don't want it, hide the layer in the Layers panel.",
      "In the sample game, you can now see the bluish Evening Haze along the top of the Meridian Village — Advanced map.",
      "Maps with tinted layers are now as quick to paint on in 3D as other maps.",
    ],
  },
  {
    date: "December 24, 2026",
    title: "No more pause after painting",
    summary:
      "Letting go of the brush on a big 3D map no longer makes the editor stop for a moment.",
    items: [
      "RPGAtlas used to redraw the whole map after every brush stroke. Now it redraws only the tiles you painted and the ones beside them.",
      "The Pen, Eraser and Shadow tools all benefit, and so do small Undo and Redo steps.",
      "Maps with Moving water or detailed lighting gain the most: there the pause could last over a second.",
      "Maps with a tinted layer, and very large fills, still redraw the whole map.",
    ],
  },
  {
    date: "December 24, 2026",
    title: "Smoother typing, and desktop only",
    summary:
      "Typing no longer lags on big maps, and RPGAtlas is now made only for the desktop app, where every game is a folder on your computer.",
    items: [
      "The Speaker name box in Show Text no longer stutters. Every letter used to redraw the whole 3D map behind the window.",
      "Event names, command settings and Database fields got the same fix, and long lists change only the row you are editing.",
      "The 3D map redraws only when something on it changes, and rests while a window covers it or you are in another program.",
      "Edits inside an event are saved when you press OK, not while you type.",
      "Start RPGAtlas with RPGAtlas-Desktop.exe or the installer. The old RPGAtlas.exe, which opened the editor in a web browser, is gone.",
      "You can still export finished games as web pages, and online play works as before.",
    ],
  },
  {
    date: "December 24, 2026",
    version: "2.2.0",
    title: "RPGAtlas 2.2.0, with a Windows installer",
    summary:
      "This release brings together everything new since 2.1.0: the 3D map editor, all-new art, music and sound, phone buttons and many fixes. The desktop app now has an installer too.",
    items: [
      "Download it from the Releases page on GitHub: an installer, or a single RPGAtlas-Desktop.exe that runs without installing.",
      "The installer adds RPGAtlas to your Start menu, and lets you double-click a game.rpgatlas file to open that game.",
      "Projects from older versions open as before.",
      "The notes below tell you about each new thing.",
    ],
  },
  {
    date: "December 24, 2026",
    title: "Atlas Studio: build your maps in 3D",
    summary:
      "The map editor has been redesigned around one big 3D map. You can now build with blocks, stairs, roofs, fences and props, and heroes can walk on what you build.",
    items: [
      "Five tabs hold every job: Ground, Build, Events, Light and Rules. A picture Library is along the bottom, and an Outline and Settings are on the right.",
      "Build: place, stack, stretch, turn and copy over 50 ready-made pieces, or stand any tile up as a prop. Paint a different picture on each side of a block.",
      "Heroes climb slopes, stairs and ladders and walk on roofs and cliffs. Steep edges stop them.",
      "Group pieces with Ctrl+G, and keep your own houses and towers with Save to My Pieces…",
      "The Outline lists everything on the map, so you can find, hide or lock it.",
      "Moods: 12 one-click looks, such as Golden Sunset, Moonlit Night and Foggy Forest. Change anything you like afterwards.",
      "Pieces and lamps can show only by day or only at night, and can glow in the dark.",
      "Hills from a Picture… turns a black-and-white picture into hills: light is high, dark is low.",
      "Live playtest: leave the game window open and your map changes appear in it at once.",
      "Work light shows dark maps bright and clear while you edit.",
      "Layers, stamps, zones and Automap rules from the Advanced Map Editor are built into Studio.",
      "Prefer the old editor? View ▸ Classic Editor Layout switches back and forth.",
      "Maps you already made look and play the same as before.",
      "New guide: Help ▸ Detailed Tutorials ▸ Build a House in 3D.",
    ],
  },
  {
    date: "December 23, 2026",
    title: "All-new music and sound",
    summary:
      "Every built-in song and sound effect has been made again from scratch, there are many more of them, and your maps can now have rain, birds or waves in the background.",
    items: [
      "17 full songs in place of the 6 beepy ones. New: boss, castle, temple, forest, desert, snow, tavern, sea, night, mystery and sorrow.",
      "8 short jingles, such as Victory!, Quest complete and Good night's rest. The music steps back while one plays.",
      "74 sound effects in place of 17: doors, coins, footsteps, swords, bows, fire, ice, thunder, healing, roars and more.",
      "12 background sounds that loop under the music, such as rain, wind, river, ocean, forest and fire. Add them in Map Properties ▸ Background sounds, or with the Background Sound event command.",
      "The Audio Manager (Tools menu) has tabs for Music, Sound effects, Background sounds and Your own audio, and a Stop everything button.",
      "Skills and weapons without an animation pick a sound that fits them. Misses, defeated enemies and fallen heroes are heard too.",
      "Rain, storms and snow can be heard on maps with no background sound. Switch this off with Hear the weather in Database ▸ System ▸ Audio.",
      "After a battle, the map's song goes on from where it stopped.",
      "Opening the menu, buying and selling, and winning a battle have their own sounds in Database ▸ System ▸ Audio. Sounds you picked yourself are kept.",
      "Volume, pitch, pan and crossfade in Play Sound and Change Music now work for built-in sounds, not only imported ones.",
      "Many loud sounds at once no longer crackle.",
      "Fixed: the Sound step in Set Move Route showed a list of unreadable names.",
      "Older games play the new sounds by themselves; nothing needs changing. The Driftwood Starter pack has new audio: click Reinstall in Asset Browser ▸ Packs to get it.",
    ],
  },
  {
    date: "December 23, 2026",
    title: "All-new art, and a folder for your own",
    summary:
      "Every built-in tile, character, monster and background has been drawn again, there are many more of them, and you can add your own by pasting files into a folder.",
    items: [
      "New look: all map tiles, characters, faces, monsters, icons and the title screen are redrawn with more detail and shading. Your maps and events keep working and get the new art by themselves.",
      "Much more to choose from: 182 map tiles (it was 57), 48 people, 14 creatures that walk around, and 26 battle monsters (it was 12), with a dragon, a mimic, a treant and more.",
      "19 painted scenes for battles and title screens. Battles pick one that matches the ground you stand on.",
      "New import-assets folder: choose Tools ▸ Open import-assets Folder…, paste your files into tilesets, actors, faces, enemies, music and so on, and go back to the editor. They are brought in by themselves.",
      "Tile sheets are cut up for you, and character sheets, including RPG Maker sheets of eight, are recognised. Save a picture again under the same name and it changes everywhere in your game.",
      "New Browse… button next to every character, face, enemy and picture list: choose by looking, with search.",
      "The tile palette has a Search tiles… box and a list of kinds, with My Tiles for your own.",
      "Database ▸ System ▸ Screen: choose your title picture and battle background.",
      "Character Generator: more hair, outfits and accessories, a second accessory, and a preview of the face.",
      "The Driftwood Starter pack is redrawn to match. Click Reinstall in Asset Browser ▸ Packs to get it.",
      "On a website the folder can't be used. Import Files… in the Asset Browser works as before.",
    ],
  },
  {
    date: "December 23, 2026",
    title: "Online rooms no longer close or freeze during events",
    summary:
      "On a play server you host yourself, a quest check, a sound or a broken command could close the room for everyone, and some screen effects froze the player. Now the event carries on.",
    items: [
      "Fixed: a quest condition, or a Play Sound or Play Music command, in an event on the start map closed the whole room.",
      "Fixed: scripts that call game.setSwitch or game.setVar stopped right after that line on a play server.",
      "Fixed: Shake Screen, Flash Screen, Tint Screen, Move Picture and Tint Picture with “wait” on, and Scroll Map, froze the player for good on a play server. They now last as long as you set.",
      "Fixed: a message in an Autorun or Parallel event was never shown on a play server, and an Autorun one stopped every other event on its map. Now everyone on the map sees it, and the event goes on when they have all closed it (or after 30 seconds).",
      "Fixed: Start Timer never counted down on a play server, so its common event never ran.",
      "Fixed: a player who left in the middle of an event could stop everyone else on that map from starting events.",
      "If a command fails on a play server, it is skipped, the rest of the event still runs, and the problem is written to the server's log.",
      "Good to know: quests don't run on play servers yet. There, every quest counts as not started. Quests in single-player are unchanged.",
      "Screen effects and the countdown clock from events on a play server keep their timing, but online players don't see them yet.",
      "If you host your own server, build it again to get these fixes.",
    ],
  },
  {
    date: "December 23, 2026",
    title: "Co-op battles in Cloudflare friend rooms",
    summary:
      "If you host your game's friend rooms on Cloudflare, your players can now team up and fight shared battles there, just like on the Node server.",
    items: [
      "Friend rooms on Cloudflare now run your start map's events, Team Up parties and shared co-op battles. Before, players could only walk and chat.",
      "To get it, update your copy of RPGAtlas, run npm install in the server folder, then npx wrangler deploy. To keep walk-and-chat rooms, set ENGINE_ROOMS to off in wrangler.jsonc.",
      "Script commands don't run on Cloudflare, because Cloudflare blocks them. The event skips them and carries on. Use the Node server if your online game needs scripts.",
      "If Cloudflare restarts a room, players now see “The room was closed” and can rejoin with the same code, instead of being stuck.",
      "Fixed: two friends connecting to a brand-new Cloudflare room at the same moment could end up unable to see each other.",
      "Driftwood's free relay will get co-op battles when it is next updated. Until then, its demo rooms are for walking and chatting.",
    ],
  },
  {
    date: "December 23, 2026",
    title: "Touch buttons, Check My Project, and a live Playtest Inspector",
    summary:
      "Your games can now be played on phones and tablets with on-screen buttons, and three new tools help you find mistakes and see what your game is doing.",
    items: [
      "On-screen buttons for phones and tablets: a direction pad plus OK, Back and Run (and Attack, in games with Action Combat). They appear by themselves on touch screens. Players can change this in Options ▸ Touch Buttons.",
      "Game ▸ Check My Project… finds mistakes for you: doors to deleted maps, missing items, an Autorun event that never ends, or an event waiting for a switch nothing turns on. Click one to go and fix it.",
      "The Event Searcher can now show everywhere a switch, variable, item, map, enemy, quest and more is used, including common events, dialogues and the Database. Pick it by name instead of typing its number.",
      "New “Where used?” button in the Database, and a 🔍 beside every switch and variable. Deleting an entry now tells you how many places still use it.",
      "Game ▸ Playtest Inspector shows your switches and variables while the game runs. Change one and the game changes right away.",
      "Fixed: on phones held upright, both sides of the game picture were cut off.",
    ],
  },
  {
    date: "December 23, 2026",
    title: "Smoother big maps, and an eraser that behaves",
    summary:
      "Painting on large maps no longer lags, HD-2D maps with animated water run several times faster, and a round of fixes stops lost tiles, stuck music and frozen games.",
    items: [
      "Painting and moving the mouse over a big map now redraws only the tiles that changed, in both the Standard and Advanced map editors.",
      "HD-2D maps with animated water or other animated terrain run much faster, and crowds of characters that are off-screen no longer slow the picture down.",
      "Fixed: with Layer on Auto, wobbling the Eraser inside one tile kept peeling off the layers underneath, right down to the ground. One stroke now takes one layer.",
      "Fixed: dragging the pen, eraser, shadow, height, region or passability brush quickly left gaps. Strokes are now continuous.",
      "Fixed: a single error during play could freeze the game for good. It now carries on.",
      "Fixed: see-through characters and characters in tall grass slowly used up graphics memory on HD-2D maps.",
      "Fixed: two characters could step onto the same tile at the same moment.",
      "Fixed: Action Combat enemies could hurt the player during a conversation or cutscene.",
      "Fixed: arriving inside a transfer zone sent you straight back on your next step. Sound and weather zones now also start as soon as you arrive.",
      "Fixed: tap-to-move went to the wrong tile on HD-2D maps, on looping maps, and while the map was scrolled.",
      "Fixed: animated terrain stood still when its layer was inside a group, lost its layer tint, and painted over the parallax background.",
      "Fixed: playing two jingles close together could leave the music quiet or stopped, and music or ambience cancelled while loading could start anyway.",
      "Fixed: emotion balloons floated away from their character when the camera was zoomed.",
    ],
  },
  {
    date: "August 2, 2026",
    version: "2.1.0",
    title: "Move routes, dice damage, and a condition builder you can read",
    summary:
      "Set Move Route grows into a real cutscene tool, damage formulas learn to roll dice, wandering events can be kept on a leash, conditions are built in one place instead of three — and a game over no longer talks over the title screen.",
    items: [
      "Conditional Branch is rebuilt. Every condition is edited right where you see it — one line of controls — instead of read-only text with an “Edit…” button that opened a second window. No more windows inside windows.",
      "The ALL (AND) / ANY (OR) choice is now visible from your very first condition, so you can see what it does before you need it, and each row is labelled “if / and / or” so the list reads like a sentence.",
      "“+ Add group” adds brackets — “A and (B or C)” — as an indented card with its OWN ALL/ANY picker, already containing a condition. That's how you mix AND and OR in one gate, and it's now something you can see rather than guess at.",
      "A plain-language line under the builder reads your whole condition back to you as you edit it: “Switch 1 (Crystal Found) is ON AND Has Potion ≥ 3 AND (Quest Rescue is completed OR Self-Switch A is ON)”.",
      "The same builder is used by Show Choices' “Only if…” and by every condition in Dialogue & Cutscenes, so all three now work the same way.",
      "Fixed: picking a different condition type left its own settings blank — a Self-Switch condition made that way never matched anything, and a Quest one showed “#undefined”.",
      "Fixed: after losing a battle, the rest of the event used to keep running once the game-over had already sent you back to the title — so a “you have fallen…” text box appeared on top of the title screen. The event now finishes speaking where it was written, then the game-over screen takes over, and nothing from a finished game can run over the title.",
      "Set Move Route is a proper cutscene tool. Point it at This Event, The Player, or Another Event on the map — one event can now direct the whole cast.",
      "Move routes understand every step: the eight directions, forward/backward, random, toward or away from the player, jump (straight ahead or an exact number of tiles), all the turns (90° each way, around, random, face the player), an exact-frame wait, and changes to move speed, opacity, graphic, sound, switches, invisibility, walking animation, direction fix, and walking through walls.",
      "Move routes can Repeat forever (a guard pacing back and forth) and can wait for the way to clear instead of skipping a blocked step — with a five-second give-up so a scene can never freeze. The step list can be reordered, and each step says in plain words what it does.",
      "New event-page setting — Max wander: how many tiles an event may get from where you placed it. A wandering shopkeeper with 3 stays in their shop, and an Action Combat enemy set to Chase gives up at the end of its rope instead of following you across the map. 0 means no limit, exactly like before.",
      "Damage formulas roll dice: 2d6, d20, 4d6kh3 (roll four, drop the lowest), 2d20kh1 for advantage and 2d20kl1 for disadvantage, plus roll(a.level, 6) for a spell that grows. Six ready-made rolls are one click away, and “🎲 Roll it five times” shows you what the dice actually do.",
      "Items have an Advanced recovery formula now too — a classic potion is simply “2d4 + 2”.",
      "Games imported from RPG Maker bring their move routes across whole: diagonals, chase steps, relative turns, speed and frequency changes, graphic swaps, in-route sounds and switches, and routes aimed at another event by number.",
      "Fixed: “Continue” on the title screen was greyed out for a game that only ever autosaved, leaving no way back in.",
      "Fixed: loading a save while the game was running left the old game's background events running too — one extra copy per load, forever.",
      "Fixed: a background (Parallel) event kept running after a map change and wrote its self-switch onto the new map, flipping an unrelated event there. Self-switches now always belong to the map the event lives on, even after a Transfer Player.",
      "Fixed: Control Variable “random” with an upper bound of 0 always produced the lower number; a range typed high-to-low now rolls the same as low-to-high.",
      "Fixed: Change Parallax ignored the “Locked to map” tick.",
      "Fixed: “Actor has weapon equipped” missed a weapon in the second hand of a two-weapon fighter.",
      "Fixed: an Actor condition was described as a Gold condition everywhere in the editor.",
      "Fixed: resizing a map left extra Advanced-editor tile layers at the old size, shearing their artwork permanently.",
      "Fixed: dragging a widget in the HUD Designer resized the preview screen instead of moving the widget.",
      "Fixed: the Starting party dropdowns replaced the wrong hero after you emptied a slot, and a troop's “hidden at start” tick moved to the wrong enemy after you cleared a slot.",
      "Fixed: a fresh New Game remembered which “ask once” dialogue topics had already been used.",
      "Fixed: walking into a transfer zone let you keep walking during the fade — long enough to start a battle on the map you were leaving.",
    ],
  },
  {
    date: "July 25, 2026",
    title: "Dialogue topics, and as many conditions as you need",
    summary:
      "The Dialogue & Cutscenes workspace gets per-choice conditions and a new Topic Hub that shows every question an NPC can answer right now — and conditions everywhere can be combined with AND/OR.",
    items: [
      "Any condition can now be a LIST of conditions. Click “+ Add condition” a second time and you choose whether ALL of them must be true (AND) or ANY one of them (OR) — “only if you're in the Mage guild AND have met Ravel”. “+ Add group” nests one level for “A and (B or C)”.",
      "Dialogue & Cutscenes: choice options finally have their own “Only if…” button, the same as Show Choices on event pages. An option whose condition isn't met is left out of the list, and the options that remain keep their own targets — hiding one can never send the player down the wrong branch.",
      "Dialogue & Cutscenes: conditions here now use the full event-system condition picker, so self-switches, variable-vs-variable, item counts, and online state work in conversations too — not just the nine kinds the old panel offered.",
      "New node type — Topic Hub: instead of wiring every question into a branch, you fill a Topic Pool and the hub shows every topic whose condition is met, all in one list. Pick one, hear the answer, and you're back at the list. This is the “talk to an NPC and see everything you can ask them” style of dialogue.",
      "Topics have a Priority (higher shows first), an “Ask once” tick that retires a topic after it's used, and their own conditions. A hub can also borrow topics from another dialogue, so one shared “Guild topics” asset can hang off every guild member.",
      "The conversation tree shows it all: topics appear under their hub in the order the player will see them, with their priority, once-only mark and condition spelled out.",
      "As always this is additive — every dialogue and event you already made behaves exactly as it did.",
    ],
  },
  {
    date: "July 22, 2026",
    title: "Choices can hide themselves — and smarter conditions",
    summary:
      "Show Choices options can now appear only when a condition is met, and Conditional Branch learns to compare two variables or count your items.",
    items: [
      "Show Choices: give any choice its own condition with the new “Only if…” button — a locked door can offer “Use the Rusty Key” only when the player actually has it. Hidden choices keep their branches; if every choice is hidden, the event just moves on.",
      "Show Choices: a new “Player can cancel” checkbox lets Esc (or the B button) close the window without picking — nothing runs and the event continues. Great for optional shops and menus.",
      "Conditional Branch: Variable conditions can compare against another variable, not just a fixed number — “if Coins Collected ≥ Coins Needed” finally reads the way you think it.",
      "Conditional Branch: Has-item conditions can count — check for “Potion ≥ 3” or even “Herb == 0”, instead of only “has at least one”.",
      "The event list shows all of it at a glance: conditional choices are marked in the command line, and each “When [choice]” branch label says which condition guards it.",
      "Everything is optional and backwards-friendly: events you made before behave exactly as they always did.",
    ],
  },
  {
    date: "July 21, 2026",
    title: "Play Together connects to Cloudflare-hosted play servers",
    summary:
      "Create and Join now work when a game's play server runs on Cloudflare — the game quietly tries the second way of connecting before giving up.",
    items: [
      "A play server hosted on Cloudflare Workers answers a slightly different handshake (it needs the room code in the address before it can pick the right room). Play Together now handles that by itself: it tries the normal connection first, and if that gets no answer it asks the server for a room code the Cloudflare way. Nothing to configure.",
      "Joining a friend's room by code does the same, so the code your friend shares works whether their room lives on a home computer or on Cloudflare.",
      "If neither way answers, you still get the same friendly “can't reach the play server” message as before.",
    ],
  },
  {
    date: "July 21, 2026",
    title: "Typing your name in Play Together works for every name",
    summary:
      "Text boxes now get every letter you type. Before, the game grabbed its own control keys — W, A, S, D, M, Space and more — so typing \"Mike\" came out as \"ike\".",
    items: [
      "Fixed in the Play Together window (your name, room code, and world address) and the chat box: while you're typing in a text box, the game no longer treats your letters as move or menu keys.",
      "This also means the character can't wander off or open menus while you type. Click back on the game when you're done typing and the controls work again.",
    ],
  },
  {
    date: "July 20, 2026",
    title: "Detailed Tutorials — step-by-step guides in the Help menu",
    summary:
      "A new Help ▸ Detailed Tutorials dialog walks you through the big features in small, friendly steps — starting with running your own multiplayer server.",
    items: [
      "Six guides at launch: Set Up a Multiplayer Server (for developers — build and run the Beacon server, connect your game, go public safely), Turn On Multiplayer (Play Together), Use the Advanced Map Editor, Configure Map Properties, Create Your First Events, and Export & Share Your Game.",
      "Every guide is written for newer developers: numbered steps, checkpoints so you know it worked, plain words, and honest troubleshooting sections.",
      "Pick a guide from the list, and jump back with the ← All Tutorials button. Quick Help stays the one-page cheat sheet.",
    ],
  },
  {
    date: "July 20, 2026",
    title: "Play Together — online multiplayer is here (RPGAtlas 2.0.0)",
    summary:
      "Friends can join your game online with a room code in under a minute — the feature RPG Maker never had, built right into the engine.",
    items: [
      "Turn it on with one checkbox: Database ▸ Multiplayer ▸ Enable Play Together. Your game stays byte-for-byte the same offline until you do — single-player is completely untouched.",
      "Friends share a short room code, walk the same maps together, wave with emotes and preset phrases you write, party up, and fight battles side by side. Loot and experience go to each player's own party, and nobody's game ends because a shared fight went badly.",
      "Kid-safe by design: no accounts, no email, no personal information — a player is just a display name. Players only ever connect to a play server, never to each other, so nobody's location is ever exposed.",
      "Chat is OFF by default (emotes + your preset phrases only). You can opt into filtered free-text chat per game — and even then every player can mute anyone instantly and report a problem, and room owners can kick or ban.",
      "Dream bigger? Run the open-source Beacon server yourself — a persistent world for hundreds of players, on a plain computer or Cloudflare's free tier, with authored NPCs and cutscenes running server-side and durable, passport-based moderation.",
      "New help pages: \"Making Your Game Multiplayer\", \"Hosting a World\", and a plain-language \"Online Safety\" page you can show a parent or teacher. Try the built-in Driftwood Shore co-op demo to see it all in action.",
    ],
  },
  {
    date: "July 19, 2026",
    title: "Change Items can read its count from a variable",
    summary:
      "Give or take however many a variable holds - items, weapons and armors join Change Gold.",
    items: [
      "The Change Items command gains an 'Amount from' picker: choose Constant for a fixed count (exactly as before) or Variable to read the count from a game variable when the command runs.",
      "Works for items, weapons and armors alike, and the event list shows which variable it reads.",
      "RPG Maker imports improve too: Change Items/Weapons/Armors events that use a variable count now import as the real thing instead of a to-do note.",
    ],
  },
  {
    date: "July 19, 2026",
    title: "Change Gold can read its amount from a variable",
    summary:
      "Pay out however much a variable holds - perfect for scaling rewards, bets, and counters.",
    items: [
      "The Change Gold command gains an 'Amount from' picker: choose Constant for a fixed number (exactly as before) or Variable to read the amount from a game variable when the command runs.",
      "Works with every currency, so 'Gain Var 3 Gems' is one command - the event list shows which variable it reads.",
      "RPG Maker imports improve too: Change Gold events that use a variable amount now import as the real thing instead of a to-do note.",
    ],
  },
  {
    date: "July 19, 2026",
    title: "Enemies can drop any currency",
    summary:
      "Give every enemy its own currency rewards - a dragon that always leaves Gems behind.",
    items: [
      "Database > Enemies > Stats & rewards gains a Currency rewards list: pick a currency and an amount, and add as many rows as you like per enemy.",
      "Every defeated enemy pays its rows on victory, the totals join the Victory! message ('+4 Gems, +2 Tokens'), and the wallet updates instantly.",
      "Rewards stack across the troop and across duplicate enemies, and always pay in full - no drop roll.",
      "The Gold Double party ability still doubles only classic gold, so currency rewards stay predictable.",
    ],
  },
  {
    date: "July 19, 2026",
    title: "Multiple currencies: wallet, shops, and events",
    summary:
      "Your Currency Types are now real money - earn them, spend them in shops, and gate events on them.",
    items: [
      "The party carries a wallet with a balance for every Currency Types entry; the first entry stays your classic gold, so existing games work unchanged.",
      "Change Gold gains a Currency picker - grant or take Gems, Tokens, or any currency you define.",
      "Open Shop gains a Currency picker: a shop priced in Gems shows every price as Gems and pays sell-backs in Gems too.",
      "If conditions (events and dialogue lines) can compare any currency balance, so a ferryman can demand 3 Tokens.",
      "The pause menu lists extra balances beside gold once you own any, and saves carry the wallet; older saves simply start the extras at zero.",
    ],
  },
  {
    date: "July 19, 2026",
    title: "Tag gear with rarities and enemies with categories",
    summary:
      "Items, weapons, armors and enemies can now carry the new Types-tab labels.",
    items: [
      "Items, weapons and armors gain a Rarity dropdown fed by the Database > Types > Item Rarities list.",
      "Enemies gain a Category dropdown fed by the Enemy Categories list, right in their identity row.",
      "Both default to (none), and renaming a rarity or category in the Types tab updates every entry that uses it - references are stored by id.",
      "These stay organisational labels: drops, damage and shops behave exactly as before.",
    ],
  },
  {
    date: "July 19, 2026",
    title: "More category lists in the Types tab",
    summary:
      "Name your game's currencies, enemy families and item rarities from Database > Types.",
    items: [
      "Three new columns join the Types tab: Currency Types (Gold, Gems, Tokens), Enemy Categories (Beast, Undead, Humanoid, Dragon, Elemental) and Item Rarities (Common, Uncommon, Rare, Epic, Legendary).",
      "They work like the other lists - rename, add or delete entries freely; they are planning labels for organising your world, so nothing in combat changes.",
      "Existing projects and RPG Maker imports gain the default lists automatically the next time they are opened.",
      "Pair them with the Generator Hub's Currency and Enemy generators to fill the lists with original names.",
    ],
  },
  {
    date: "July 15, 2026",
    title: "Extensive Generator Hub",
    summary:
      "Create large batches of setting-ready names and story prompts from a new top-level Generators workspace.",
    items: [
      "The new Generators menu opens quick links and a searchable Generator Hub with 20 original generators spanning gear, magic, people, places, and adventures.",
      "Weapon, Armor, Spell, Currency, Item, Enemy, Character, Faction, Settlement, Kingdom, Dungeon, Tavern, Potion, Artifact, Quest, Deity, Ship, Book, Plant, and Festival word banks provide thousands to millions of combinations per tool.",
      "Filter each generator by subtype and tone, then choose Concise, Evocative, or Legendary naming styles and generate batches of 5, 10, or 20 results.",
      "Optional alliteration, formal 'The' titles, world keywords, and one-line story hooks make results easy to fit into an existing setting.",
      "Copy individual names or full batches, and star favorites into a browser-local saved-name shelf for later use.",
    ],
  },
  {
    date: "July 15, 2026",
    title: "Eight-direction Character Generator studio",
    summary:
      "Build, animate, save, and export characters with true diagonal sprite poses from a redesigned compass-based generator.",
    items: [
      "The Character Generator now offers 4 Directions and 8 Directions modes, with a large animated stage and clickable compass preview for every facing.",
      "Generated eight-direction characters save four dedicated diagonal rows and use those poses during diagonal movement in playtests and exported games.",
      "Export 4-dir PNG creates the standard 144 x 192 sheet, while Export 8-dir PNG creates a 144 x 384 sheet ordered D, L, R, U, DL, DR, UL, UR.",
      "Classic Pixel, Chibi, Heroic, and Storybook builds all generate crisp diagonal silhouettes; legacy four-direction characters retain their compatible side-pose fallback.",
    ],
  },
  {
    date: "July 15, 2026",
    title: "Optional eight-direction movement",
    summary:
      "Let players move and face diagonally on the tile grid without changing the collision model or existing games' four-direction controls.",
    items: [
      "New Database > System > Map systems option: Eight-direction movement combines held horizontal and vertical controls into diagonal steps.",
      "Diagonal movement works with keyboard, D-Pad, and analog-stick input while four-direction movement remains the default for existing and new projects.",
      "Blocked neighboring tiles prevent corner-cutting, including while riding vehicles, and diagonal facings carry through interactions, followers, saves, and action combat.",
      "Existing four-row character sheets automatically use their matching left or right pose while moving diagonally.",
    ],
  },
  {
    date: "July 15, 2026",
    title: "Dialogue & Cutscenes workspace",
    summary:
      "Author reusable branching conversations and command-driven cutscenes in a dedicated production workspace instead of rebuilding them inside generic event pages.",
    items: [
      "New Tools ▸ Dialogue & Cutscenes workspace organizes reusable conversation assets as readable trees of Line, Choice, and Cutscene nodes.",
      "Define shared speakers and portraits, then give individual lines portrait overrides, imported voice cues, runtime conditions, and stable localization keys.",
      "Choice nodes route every player response to another node; unlinked drafts stay visible, and Generate keys fills missing line and choice localization identifiers without overwriting authored keys.",
      "Cutscene nodes embed the full event-command editor, including movement, camera, pictures, screen effects, audio, waits, switches, battles, and plugin commands.",
      "A built-in interactive Preview walks the conversation tree before playtest and summarizes cutscene commands while keeping the real runtime path unchanged.",
      "New Play Dialogue event command runs a reusable asset from event lists or Atlas Graph; scripts can await game.callDialogue(id).",
      "Dialogue portraits, voice clips, and assets referenced by embedded cutscene commands are tracked for project files, renames, and standalone exports.",
    ],
  },
  {
    date: "July 15, 2026",
    title: "Visual UI and HUD Designer",
    summary:
      "Design the in-game HUD and dialogue layout visually instead of relying on a fixed minimap and quest tracker.",
    items: [
      "New Database ▸ System ▸ Visual UI / HUD designer supports drag-to-position and corner-resize editing on the project's real game-screen ratio.",
      "Add minimaps, quest trackers, bound text, gauges, and clickable custom-menu widgets anywhere on the map HUD.",
      "Bind widgets to variables, switches, gold, party-leader HP/MP/TP/level, step count, or the current map name.",
      "Custom menu commands can open the pause menu or run a selected Common Event through the normal blocking event flow.",
      "An optional draggable message-window rectangle controls dialogue position, size, padding, and text alignment.",
      "Atlas, Parchment, and Neon theme presets coordinate HUD colors with shared menu and message-window styling.",
    ],
  },
  {
    date: "July 15, 2026",
    title: "Dungeon Depths Deluxe tileset",
    summary:
      "Build richly detailed indoor dungeons with a cohesive new collection of floors, colored waters, modular walls, and ceiling pieces.",
    items: [
      "New Asset Browser pack: Dungeon Depths Deluxe installs 48 matching native 48×48 indoor tiles in one click.",
      "Eight seamless floors cover ancient flagstone, basalt, mossy stone, temple marble, rune stone, worn brick, iron grating, and timber.",
      "Eight distinct liquid tiles add blue, toxic green, blood red, arcane violet, shallow turquoise, abyssal black, icy cyan, and molten amber water.",
      "A complete sixteen-piece wall family adds straight variants, inner and outer corners, junctions, a cracked section, and a barred arch at room scale.",
      "Sixteen ceiling and upper-layer pieces add vaults, beams, reinforced stone, a collapse, chains, chandelier, arches, stalactites, and glowing crystals.",
      "Walkable floors and overhead pass-through pieces carry sensible defaults; walls, hazardous waters, and solid ceilings remain blocked.",
    ],
  },
  {
    date: "July 15, 2026",
    title: "Village & Countryside Deluxe tileset",
    summary:
      "Build beautiful outdoor villages with a complete new collection of richly layered terrain, paths, buildings, foliage, props, and boundaries.",
    items: [
      "New Asset Browser pack: Village & Countryside Deluxe installs 80 matching native 48×48 tiles in one click.",
      "Sixteen seamless grounds cover summer and dry grass, clover, dirt, mud, cobblestone, flagstone, mossy stone, timber decking, tilled soil, meadows, snow, sand, and water.",
      "A complete modular path kit adds every straight, corner, junction, and crossroads shape, plus cobbled lanes, timber bridges, and a market square.",
      "Sixteen detailed structures add cottages, an inn, blacksmith, bakery, apothecary, chapel, town hall, barn, windmill, market stall, well, fountain, and gatehouse.",
      "Trees, flowers, shrubs, farm props, fences, walls, gates, and a hedge arch turn the collection into a full outdoor map-building kit instead of a scenery sampler.",
      "Terrain, overlays, gates, water, buildings, and boundaries carry sensible walkability defaults and bind to the live tile palette immediately after installation.",
    ],
  },
  {
    date: "July 14, 2026",
    title: "Add your own project icons",
    summary:
      "Extend the built-in icon set from any icon picker and keep those additions with the game project.",
    items: [
      "New Add Icons… button in Choose Icon imports individual 32×32 PNG, WebP, or JPEG images.",
      "Larger sheets whose dimensions are multiples of 32 are split into ready-to-pick icon cells automatically.",
      "Imported icons appear immediately in every icon picker and travel with project saves, playtests, and standalone game exports.",
    ],
  },
  {
    date: "July 14, 2026",
    title: "World Map Deluxe — hand-painted tileset overhaul",
    summary:
      "Replace the placeholder overworld art with a cohesive premium tileset built from high-resolution hand-painted pixel artwork.",
    items: [
      "World Map Deluxe now installs 48 matching native 48×48 tiles, each rebuilt for crisp in-game readability.",
      "Sixteen seamless terrains span meadows, forests, deserts, tundra, swamps, ocean, shallows, volcanic earth, ancient stone, dungeons, badlands, and crystal caverns.",
      "Sixteen detailed landmarks and barriers add villages, towns, castles, ports, ruins, shrines, mountains, cliffs, a volcano, monolith, logging camp, oasis, and crystal cave.",
      "A complete sixteen-piece route kit adds modular dirt roads, bridges, ancient stone causeways, and a cobblestone plaza with clean edge connections.",
      "Pack cards can now show a large visual preview, so the entire art collection is visible before installation.",
    ],
  },
  {
    date: "July 14, 2026",
    title: "Ctrl Through movement for map playtests",
    summary:
      "Inspect maps outside their normal collision rules by holding Ctrl during an editor playtest, without exposing the developer control in deployed games.",
    items: [
      "Hold Ctrl while moving in Playtest to walk through blocked tiles, collision zones, ledges, and solid events.",
      "The override keeps the player inside map boundaries and turns off immediately when Ctrl is released.",
      "Standalone exports and deployed builds never receive the developer binding, even if a playtest-looking query string is added to their URL.",
    ],
  },
  {
    date: "July 14, 2026",
    title: "Character Generator rebuilt with distinct sprite bodies",
    summary:
      "Create genuinely different heroes and NPCs with four separately drawn sprite constructions plus expanded body, wardrobe, hair, face, and accessory controls.",
    items: [
      "Four real sprite builds replace the old visual filters: Classic Pixel, big-eyed Chibi, long-legged Heroic, and higher-detail Storybook each use different proportions, faces, and silhouettes.",
      "New Body, Outfit, and Accessory controls add balanced/slim/broad/compact builds, tunics/robes/armor/coats, and capes/scarves/glasses/headbands.",
      "Expanded hair options add bobs, ponytails, mohawks, and hoods; new Eye and Accent colors control facial and outfit details.",
      "Every art-style card now shows a live thumbnail of the current character before you choose it.",
      "New Randomize Look button keeps your chosen art style while generating a coordinated body, hair, wardrobe, and color combination.",
      "New Surprise Me button randomizes both the character design and art style for faster inspiration.",
      "Existing generated characters remain compatible and open as Classic Pixel characters with safe defaults for the new controls.",
    ],
  },
  {
    date: "July 14, 2026",
    title: "World Map Essentials tileset",
    summary:
      "Build overworld maps faster with a new installable set of matching pixel-art biomes, roads, barriers, settlements, and landmarks.",
    items: [
      "New Asset Browser pack: World Map Essentials installs 34 matching 48×48 map tiles in one click.",
      "Paint nine overworld biomes, including plains, forests, deserts, tundra, swamps, highlands, volcanic ground, ocean, and shallows.",
      "Connect regions with a complete 13-piece road-and-bridge kit, then place mountains, cliffs, a volcano, villages, towns, a castle, a port, a tower, ruins, a cave, and a shrine.",
      "Terrain, routes, water, and barriers carry sensible walkability defaults and work in the existing tile palette immediately after installation.",
    ],
  },
  {
    date: "July 9, 2026",
    title: "Turn your older game into a folder (RPGAtlas 1.2.0)",
    summary:
      "RPGAtlas 1.2.0 finishes the big \"your game is a folder\" update on the desktop app — and now it brings your older games along too. If you open the desktop app and it finds a game you made before games became folders, it greets you with a friendly one-click \"let's put your game in a folder\" wizard: pick a name and a place, and RPGAtlas makes a proper folder for your game and tidily copies its pictures and sounds in, so nothing is left behind and you're never stranded. You can also do it later from the launcher — the offer stays one click away until you take it. There's a fresh help page too (\"Your Game Is a Folder\"), and the web version now has a gentle File-menu note explaining where your game is saved and what the desktop app's folders add. (The web version's own saving is unchanged.)",
    items: [
      "New: open an older desktop game and RPGAtlas offers a one-click “put your game in a folder” wizard — the name is filled in from your game's title, and its pictures and sounds are copied into the new folder for you.",
      "Not ready? Choose “Not now” and the offer waits for you as a button on the launcher — your old game is never stranded behind the scenes.",
      "New help pages: “Your Game Is a Folder” and “Adding Your Own Art and Music”, plus a refreshed manual.",
      "Web version: a new File ▸ “Where's my game saved?” note explains that your game lives in your browser here, and that the desktop app keeps each game in its own folder.",
    ],
  },
  {
    date: "July 9, 2026",
    title: "Open your game by double-clicking it",
    summary:
      "On the desktop app, your game's game.rpgatlas file is now a real, openable file: double-click it (or drop your game's folder onto RPGAtlas) and the editor opens straight into that game, skipping the launcher — just like the big game-makers. If RPGAtlas is already open, double-clicking another game brings the window to the front and switches to it instead of opening a second copy — and it saves the game you were working on first, so nothing is lost. On Windows you tell the app to open .rpgatlas files once (right-click a game.rpgatlas ▸ Open with ▸ choose RPGAtlas ▸ “Always use this app”), and from then on every game is one double-click away. If you ever hand it a path that isn't a game, it just opens the friendly launcher with a note instead of breaking. (The web version is unchanged.)",
    items: [
      "New: double-click a game.rpgatlas file (or pass a game folder to RPGAtlas-Desktop.exe) and the editor opens straight into that game.",
      "Only one RPGAtlas: opening another game while the app is running brings the window to the front and switches to it — after saving your current game first — instead of launching a second copy.",
      "Windows: set .rpgatlas to open with RPGAtlas once (Open with ▸ Always use this app) and every game becomes a double-click; see the README for the steps.",
      "A path that isn't a game opens the launcher with a kind “we can't find that game” note — never a crash.",
    ],
  },
  {
    date: "July 9, 2026",
    title: "Your pictures and sounds live in your game's folder now",
    summary:
      "On the desktop app, your game's art and audio now live right inside your game's folder — in plain \"assets\" folders (characters, facesets, enemies, tilesets, audio) you can see and open. The best part: just copy a picture or a sound into the matching folder with your file manager, switch back to the editor, and it's there — no importing, no dialogs. Big tile sheets still open the friendly 48-tile slicer, and duplicates are still skipped automatically. Your files stay exactly where you put them: renaming or deleting an asset in the editor never moves or erases the real file. If a file goes missing, the Asset Browser says so kindly instead of breaking — put it back and it heals itself. And because everything a game needs is now in one folder, you can zip it, move it to another computer, and open it — all the art and music come along. (Opening an older desktop game tidily brings its pictures and sounds into the new folder for you. The web version is unchanged.)",
    items: [
      "New: copy a picture or sound into your game's assets folder (assets/characters, assets/tilesets, …) and it appears in the editor on its own when you come back — or click “Scan for New Files”.",
      "Your files stay put: the editor references them where they are and never moves, renames, or deletes them. Renaming an asset only changes its name in the editor.",
      "Big tile sheets still open the 48px slicer with the same “that's a lot of tiles!” safety check; identical files are skipped automatically.",
      "Missing a picture or sound? The Asset Browser shows a friendly “missing” card instead of breaking — put the file back and it comes home.",
      "Your whole game is one folder now: zip it, move it, reopen it elsewhere and every picture and sound loads. New “Open Project Folder” button in the Asset Browser.",
    ],
  },
  {
    date: "July 9, 2026",
    title: "Your desktop game saves right into its own folder now",
    summary:
      "On the desktop app, your game now saves straight into its project folder — the game.rpgatlas file updates by itself as you work, exactly like the big game-makers. There's no more “save to a file” step to remember: your folder IS your game. Every save is written safely (so a crash mid-save can never scramble it), and the app quietly keeps the last few versions in a backup folder in case you ever want to step back. If your computer ever shuts down before a save finishes, RPGAtlas notices next time and offers to bring your unsaved changes back. And if you (or another program) change the game's file outside the editor, RPGAtlas spots it when you come back and offers to load the newer version. Playtest still works exactly as before, and “Export” still makes a shareable single-file copy with all its pictures and sounds baked in. (The web version is unchanged.)",
    items: [
      "New: on the desktop app, editing autosaves into your project folder's game.rpgatlas — no more first-time “Save As”. Ctrl+S still saves right now.",
      "Safe saves: each save is written atomically and the last few versions are kept in a backup folder, so a crash can't scramble your game.",
      "Crash recovery: if a save didn't finish last time, RPGAtlas offers to “Bring your changes back” when you reopen the game.",
      "Changed outside the editor? When the game's file changes on your computer, RPGAtlas offers to load the newer version — or keep yours.",
      "Export ▸ Export Project As File still makes a shareable single-file copy with pictures and sounds embedded; Playtest is unchanged.",
    ],
  },
  {
    date: "July 9, 2026",
    title: "RPGAtlas Desktop opens with a Project Manager — make or open a game",
    summary:
      "The desktop app now works like the big game-makers: instead of dropping you straight into the editor, it opens a friendly launcher where you make a brand-new game or open one you already have. Making a game asks for a name (and shows you the exact folder it will create — “My Game!!!” becomes “My Game” before your eyes), lets you pick where it lives, and lets you start from an Empty map, the Starter game, or the Atlas Quest sample. Your recent games are one click away, and if you ever move or delete a game's folder the launcher says so kindly instead of breaking. Once you pick a game, the editor opens just like before — and the window title now shows your game's name. (The web version is unchanged.)",
    items: [
      "New: a Project Manager launcher on the desktop app — big “New Project” and “Open Project” buttons plus your recent games.",
      "New Project: type a name and watch the live preview show the safe folder name; choose where to save it; start from Empty map, Starter game, or the Atlas Quest sample.",
      "Open Project: reopen a recent game in one click, or Browse to your game's folder.",
      "Friendly by design: “You already have a game with that name here”, “That folder isn't an RPGAtlas game”, and “We can't find this game anymore” (with a Remove button) replace any scary errors.",
      "File ▸ New Project / Open Project now take you back to the launcher, and the window title reads “<Your Game> — RPGAtlas”.",
    ],
  },
  {
    date: "July 9, 2026",
    title: "A damaged map can't lock you out of the editor anymore",
    summary:
      "A field report (fixed by community contributor baz — thank you!): a project holding a map that was missing one of its invisible layers (shadows, passability, heights, or regions) crashed the editor on every launch, and the only way back in was restoring the whole project. Now every project heals those layers automatically the moment it loads — saved projects, RPG Maker imports, and playtests alike. And if the editor ever does hit a startup problem, you get a plain-language recovery screen with Reload and Reset buttons instead of a blank window.",
    items: [
      "Fixed: a saved or imported map missing an under-the-hood layer crashed the editor at launch “until restored” — those maps now heal themselves on load and open fine.",
      "New: if the editor can't start, a friendly screen explains what happened and offers “Reload” and “Reset saved project & reload” — no more staring at a blank page.",
      "Imported RPG Maker maps now arrive carrying every Atlas layer from the start, including the HD-2D heights layer.",
      "The status bar's “✓ saved” indicator now appears only once the editor is actually ready, so it can never claim your project is saved while things are still loading.",
    ],
  },
  {
    date: "July 5, 2026",
    title: "RPG Maker add-ons now convert into Atlas plugins — credits included",
    summary:
      "Importing an RPG Maker game now runs a plugin converter: every add-on listed in your project becomes a real entry in Tools ▸ Plugin Manager, keeping its name, its original author's credit, its description, and every setting you had chosen. When the add-on's .js file is in your project folder, Atlas also reads its info card (the author, settings, and commands it declared) and carries the original code along as reference — clearly marked, never run. Honesty note: RPG Maker add-on code talks to RPG Maker's own insides, which Atlas doesn't have, so the converted plugin is a faithful shell — the import report still tells you which Atlas feature covers what each add-on did.",
    items: [
      "New: the RPG Maker import automatically converts each add-on from js/plugins.js into an Atlas plugin — no extra step, it happens during File ▸ Import from RPG Maker.",
      "Credits are sacred: the original author's name (from the add-on's own @author tag) shows in the Plugin Manager, in the generated plugin's header, and in the import report — converting never takes a name off someone's work.",
      "Every setting you picked in RPG Maker rides along, readable in the plugin and at atlas.rm.plugins for plugin writers.",
      "The original add-on code comes too (when it isn't huge) as clearly-marked reference text — Atlas never runs RPG Maker code, so nothing can break or misbehave.",
      "Converted add-ons keep their ON/OFF switch from RPG Maker and show a “from RPG Maker” badge in Tools ▸ Plugin Manager.",
      "The import report's add-ons section now names each author and says “now in your Plugin Manager.”",
    ],
  },
  {
    date: "July 5, 2026",
    title: "Five more things now come across: Luck, dual wield, autosave, and custom menus",
    summary:
      "The RPG Maker import report's “left out on purpose” list just got a lot shorter. Atlas grew a real Luck stat (the eighth battle number — it nudges how often ailments and stat drops land), two-weapon fighting (dual-wield heroes get a second weapon slot in the Equip menu), autosave (the game quietly saves after map moves and won battles), custom pause-menu commands (hide Items, Skills, Save, or any command you don't want), and item-menu categories with a proper Key Items tab — story items can't be used up by accident anymore. Every one of these imports automatically from MZ/MV projects and can be switched on for your own games in Database ▸ System. Projects that don't use them play byte-for-byte the same as before.",
    items: [
      "New Luck stat (LUK) on classes, enemies, and equipment — higher Luck makes your ailments land more and enemy ailments land less, exactly like RPG Maker. It only appears once your game actually uses it.",
      "Two-weapon fighting: give a class the “Two-weapon fighting” bonus (Classes ▸ Traits) and its heroes get a second weapon slot; both weapons' stats count.",
      "Autosave (Database ▸ System): the game writes a dedicated Autosave slot after map transfers and survived battles; players load it from the Load menu.",
      "Custom pause-menu commands (Database ▸ System): untick Items, Skills, Equip, Status, Formation, or Save to hide it from the pause menu.",
      "Item-menu categories (Database ▸ System): the item menu can open with Items / Weapons / Armor / Key Items tabs; mark story items as key items on the Items tab.",
      "Imports pick all five up automatically — Luck values, dual-wield heroes (their second weapon lands in the right slot now), autosave, hidden menu commands, and key items all convert instead of being “left out on purpose.”",
      "Damage formulas that read a.luk or b.luk now run for real instead of falling back.",
    ],
  },
  {
    date: "July 5, 2026",
    title: "Polish pass: sturdier imports and a tidier editor",
    summary:
      "A bug-hunting sweep right after 1.1, including a fix for a real imported-game report: bringing in an RPG Maker project whose first map had no shadows painted failed with a confusing “reading '0'” error. Clicking an imported read-only Script command in the event editor now opens a friendly read-only view instead of breaking the panel — and no command type, however unusual, can crash the inspector anymore. Importing a project folder that's missing its map files now lands you on a fresh starter map with an honest report line instead of failing halfway. And the import safety check got even stricter about which script snippets it vouches for.",
    items: [
      "Fixed: importing an RPG Maker game whose maps had empty shadow/region/passability layers failed with “Cannot read properties of undefined (reading '0')” — those maps now come in and play fine.",
      "Fixed: selecting or editing an imported “Script (from RPG Maker)” command could break the event editor — it now shows the script read-only, with advice on replacing it.",
      "Fixed: importing an RPG Maker folder with no readable map files now keeps a starter map and says so in the report, instead of failing after replacing your project.",
      "Imported script snippets using backtick text are now politely declined and listed in the report — Atlas only runs code it can fully check.",
      "Internal tidy-up: the last few code-style warnings are gone, so contributor builds are fully clean.",
    ],
  },
  {
    date: "July 5, 2026",
    title: "RPGAtlas 1.1 — the RPG Maker import update is complete",
    summary:
      "Project Compass has landed. Since 1.0, RPGAtlas learned to import RPG Maker MV and MZ games — and grew every engine feature those games actually use: pictures and screen effects, the full message toolkit, the whole trait book, real damage formulas, boss-fight battle events, living map tiles, jingles and background sounds, honest add-on guidance, and read-only script snippets that really run. Import your game, read the friendly report, press Playtest. Everything is additive: projects made in RPGAtlas 1.0 open and play exactly as before.",
    items: [
      "File ▸ Import from RPG Maker… turns an MV or MZ project folder (or .zip) into a playable RPGAtlas project, with a plain-language report of what came along.",
      "Seven updates' worth of new engine features shipped along the way — scroll down this list to see each one in detail.",
      "Re-import the same game any time: RPGAtlas keeps learning, and the report's banner tells you exactly what's newly supported.",
      "The wiki gained a full “Coming from RPG Maker” guide, with a term-by-term cheat sheet.",
      "Nothing about your existing projects changed: the project format, plugin API, and every 1.0 game stay exactly as they were.",
    ],
  },
  {
    date: "July 5, 2026",
    title: "Smoother RPG Maker imports: live progress, re-import, and a savable report",
    summary:
      "Bringing an RPG Maker MV or MZ game into RPGAtlas got friendlier. The importer now shows a live progress bar as it reads and converts your game, so a big project no longer looks frozen. You can save the import report as a text file or copy it, to keep a checklist of anything to touch up. And you can re-import the same game any time: RPGAtlas keeps learning to convert more, so a fresh import picks up whatever's newly supported — the report has a banner that tells you exactly how many things that were “coming later” now come across. There's also a new wiki guide, “Coming from RPG Maker.”",
    items: [
      "The import wizard shows a live, stage-by-stage progress bar (reading → converting → building → done) instead of a frozen “please wait.”",
      "Save your import report as a text file (“💾 Save as Text…”) or copy it (“📋 Copy”) — handy as a to-do list or to paste into a question.",
      "Re-import the same game any time to pick up newly supported conversions; the report's 🔁 banner celebrates how many “saved for later” things now come across.",
      "The Import from RPG Maker dialog nudges you toward re-importing when your project already came from an import.",
      "New wiki page “Coming from RPG Maker” walks through the whole move, with a term-by-term cheat sheet (Actor → Hero, Troop → Battle group, and so on).",
    ],
  },
  {
    date: "July 5, 2026",
    title: "Simple RPG Maker scripts now run: switches, variables & party checks",
    summary:
      "Some RPG Maker events use little JavaScript snippets — a “Script” command, or a Conditional Branch that asks a question in code. Atlas now understands the most common ones: anything that just reads your switches, variables, or party (how much gold you have, who's in the group, whether an item is owned) is converted and runs for real, so those branches decide the right way in your game. Scripts that change game data, or reach for things Atlas doesn't have yet, are still listed honestly in the import report and left out — your game keeps playing either way. For safety, imported scripts only ever read game data; they can't change anything.",
    items: [
      "Read-only “Script” commands and Conditional-Branch “Script” conditions that use $gameSwitches, $gameVariables, or $gameParty now convert and run in Atlas.",
      "Supported reads: $gameSwitches.value(n), $gameVariables.value(n), and $gameParty.size() / .gold() / .members() / .hasItem(id).",
      "A conditional branch that asks a code question (like “is switch 3 on and variable 1 above 5?”) now picks the correct path when you play.",
      "Scripts that write game data (setValue, gainGold…) or read other data ($gameActors, $gameMap…) are listed in the import report and don't run — nothing is silently dropped, and your game still plays.",
      "Your safety comes first: imported scripts run read-only — they can't change your game's data.",
    ],
  },
  {
    date: "July 5, 2026",
    title: "Import report now explains your RPG Maker add-ons (plugins)",
    summary:
      "RPG Maker games often use add-ons (plugins) — little programs Atlas can't run. When you import a game, the report now has an “Add-ons” section that names every plugin from your project, remembers whether it was on or off and how many settings it had, and tells you in plain words whether Atlas already does that thing, does something close, or doesn't do it — with a pointer to where to look. Popular add-ons like quest journals, message boxes, and battle systems are recognized by name; anything we don't know is kept safely with an honest note. No plugin code is ever run — Atlas only reads the list.",
    items: [
      "The import report gained an “🔌 Add-ons (plugins)” section listing each plugin from js/plugins.js.",
      "Each add-on gets an honest verdict: “Atlas already does this” (quest journals → the Quests panel), “Atlas has something close” (message and battle add-ons), “Atlas doesn't do this — your game still plays” (pixel movement, lighting, HUDs), or “kept your settings, but it won't run” for add-ons we don't recognize.",
      "The report remembers whether each add-on was switched on or off and how many settings it carried.",
      "Recognition covers the most common community add-on families (quest, message, battle, item/equip, movement, HUD, lighting, encounters, and more) across YEP_, VisuMZ_, MOG_, and Orange naming styles.",
      "Your safety comes first: plugin code is never executed — Atlas only reads the add-on list as text.",
    ],
  },
  {
    date: "July 5, 2026",
    title: "Imported animations & the full soundtrack: jingles, background sounds, pitch & pan",
    summary:
      "Imported RPG Maker games look and sound like themselves now. MV's sheet-based battle animations convert into real Atlas animations (add the sheet image and they play frame by frame), and MZ's Effekseer effects honestly borrow the closest Atlas animation while keeping your own flashes, sounds, and screen shakes. The soundtrack grew a whole channel rack: victory/defeat/game-over jingles, looping background sounds like rain, remember-and-replay music, and volume/pitch/pan on music and sounds. Atlas-made games play exactly as before — every new behavior stays off until something asks for it.",
    items: [
      "RPG Maker MV animations convert for real: frames become flipbook timelines over the animation sheet, flashes and sound timings come along — drop the sheet PNG into the Assets library as a picture and it plays.",
      "RPG Maker MZ animations can't bring their Effekseer particle files, so each one borrows the nearest Atlas animation by name and element (Fire → Fire Burst) and keeps its own flashes, sounds, and quakes — the import report lists every substitution.",
      "Victory, defeat, and game-over jingles: imported games play their own MEs at those moments, and the new Change Victory/Defeat Jingle command swaps them mid-game.",
      "Six new event commands: Background Sound (play/stop looping rain, waves…), Play Jingle (pauses the music and resumes it after — real ME behavior), Remember Music & Replay Remembered Music (picks up where it left off), Stop All Sounds, and Change Victory/Defeat Jingle.",
      "Play Music, Play Sound, and map background-sound layers now honor volume, pitch, and stereo pan — imported commands keep their RPG Maker mix, and the editor forms grew the same knobs.",
      "Replaying the music that's already playing with new settings retunes it in place instead of restarting it, just like MZ.",
      "A map whose RPG Maker settings auto-play a background sound (BGS) now starts that layer on entry, at its authored volume.",
    ],
  },
  {
    date: "July 5, 2026",
    title: "Living maps: bushes, ladders, counters, damage floors & looping worlds",
    summary:
      "Maps caught up with battles. Tiles can now behave: tall grass hides your hero's feet, ladders make you climb, shop counters let you talk across them, and lava floors hurt to walk on. Maps can wrap around at the edges like a little planet, scroll a background picture behind the tiles, and bring their own battle backdrop. Vehicles obey events too. Everything is off until you turn it on — Atlas-made games play exactly as before, and imported RPG Maker MV/MZ games get all of it automatically.",
    items: [
      "Tile behaviors are live: the Bush, Ladder, Counter, and Damage-floor flags in Database ▸ Tilesets (and imported RPG Maker tilesets) now do their thing in play.",
      "Damage floors follow RPG Maker's rules — 10 damage per step (heroes' Floor Damage trait scales it), never lethal unless the game says so.",
      "Terrain tags read for real: Get Location Info's “terrain” option returns the tile's tag instead of 0.",
      "Looping maps: check “Loop left↔right / top↕bottom” in Map Properties and walking off one edge brings you out the other.",
      "Parallax backgrounds: give a map a background picture (Map Properties ▸ General) — it can loop, drift, or lock to the map, and the Change Parallax event command swaps it mid-scene.",
      "Battle backgrounds: a map (or the whole game) can name floor + walls images for its battles, and Change Battle Back overrides them from an event.",
      "Region-scoped encounters: imported RPG Maker encounter lists tied to painted regions now roll only inside those regions (Atlas region pools already did this — now the importer fills them in).",
      "Three new event commands for vehicles: Set Vehicle Location, Get on/off Vehicle, and Change Vehicle Image.",
      "Poison on the go: with RPG Maker battle pacing on, walk-regen and slip-damage traits tick every 20 steps, just like MZ.",
    ],
  },
  {
    date: "July 5, 2026",
    title: "Boss-fight tools: mid-battle commands, loot drops & surprise rounds",
    summary:
      "Battles learned their last RPG Maker tricks. Battle events can now heal, poison, reveal, transform, or force-act enemies mid-fight; defeated enemies can drop loot; troops can hide a member until the story says “appear!”; and random encounters can open with a first strike or a surprise round. Win/escape/lose branches on Start Battle run for real, and party abilities like Double Gold work from any hero. Atlas-made games play exactly as before unless you turn these on; imported RPG Maker MV/MZ games get them automatically.",
    items: [
      "Eight new battle-event commands: Change Enemy HP/MP/State, Enemy Recover All, Enemy Appear, Enemy Transform, Force Action, and Abort Battle — plus battle animations aimed at enemies.",
      "Start Battle grew If-Win / If-Escape / If-Lose branches, edited right under the command like a conditional — imported RPG Maker battles bring their branches along.",
      "Enemies can drop loot: give an enemy “1 in N” drop rows (Enemies ▸ Stats & rewards) and victory rolls them with a “Found a Potion!” line.",
      "Troop members can start hidden and join mid-battle when a battle event runs Enemy Appear — classic boss-summons-minions staging.",
      "Party abilities work: Half/No random encounters, More first strikes, Never surprised, Double gold, and Double drops — carried by any hero's class or starting gear.",
      "New “RPG Maker battle pacing” toggle (System ▸ Battle): random encounters can open with a first strike or surprise round, and escaping uses RPG Maker's agility-ratio odds that improve after each failed try. Imported games turn it on automatically.",
      "Smoke-bomb escapes: a skill or item marked “Escapes the battle” lets the party slip away — and an enemy with one flees the fight (no rewards from it).",
      "Auto-battle and Covers-weak-allies traits act now: an auto-battler fights on its own, and a bodyguard steps in front of allies below a quarter of their health.",
      "Enemy AI conditions grew MP ≤ %, Party level ≥, and Switch ON kinds; battle-event pages can wait for the end of a turn.",
      "Victory EXP and gold now come from enemies you actually defeated — ones that fled or never appeared pay nothing.",
    ],
  },
  {
    date: "July 5, 2026",
    title: "Traits everywhere, buffs & debuffs, and the TP gauge",
    summary:
      "The battle system learned the whole RPG Maker trait book. Enemies and states can now carry traits (a Slime weak to Ice, a Silence that seals magic), skills and items can raise or lower stats for a few rounds, grow a stat forever, or teach a skill — and an optional TP gauge charges as heroes take hits and pays for special skills. Atlas-made games play exactly as before unless you turn these on; imported RPG Maker MV/MZ games get them automatically.",
    items: [
      "Traits moved into a shared editor and now live on Classes, Enemies, AND States — so a state can seal magic (Silence), blind a fighter (Hit chance down), or poison-proof a hero (Resist).",
      "Every RPG Maker trait converts now: counterattacks, magic reflection, magic evasion, critical dodge, HP/MP regen, attack elements (a fire sword really burns), on-attack states (a poison blade really poisons), extra attack hits, extra actions per round, attack speed, guard strength, healing received, physical/magic damage taken, EXP earned, how often enemies aim at you, always-guarding, and more.",
      "Skills grant and seal: a class (or state) can grant a whole skill type, seal one skill, or seal a type — sealed skills grey out in battle and in the menu.",
      "Buffs & debuffs: skills and items can raise or lower ATK/DEF/and friends by 25% a step (up to two steps) for a few rounds, with ↑/↓ pop-ups; Grow adds to a stat permanently and Teach hands over a new skill.",
      "TP: flip on “Show TP in battle” (System tab) or give a skill a TP cost — heroes build TP from damage taken and spend it on their big moves. New Change TP / Change Enemy TP event commands too.",
      "States got their full removal rules: walk them off after N steps, shake them off when hit, shed them when stunned, or clear them after battle.",
      "Items can cure and inflict states at last — the imported Antidote finally cures Poison.",
      "Fix: a state added by the Change State event command now actually shows up (and ticks) in battle.",
      "Equipment special effects from imported games (like the Cutlass's fire attacks) move onto the wearer's class, reported in plain language; re-import an RPG Maker MV/MZ game to switch everything on.",
    ],
  },
  {
    date: "July 5, 2026",
    title: "Real damage formulas — skills can now do the math themselves",
    summary:
      "Skills (and healing items) can carry a damage formula like a.atk * 4 - b.def * 2, and battles run it with the classic RPG Maker rules: variance wiggle, critical hits, guarding cutting damage in half, HP/MP draining attacks, and heals that restore a % of max HP. Games imported from RPG Maker MV/MZ get their custom formulas working automatically — and safely: formulas are read by Atlas's own checker, never run as raw code.",
    items: [
      "Skills have a new Advanced damage box (Effects & preview tab): an optional formula that replaces Power, plus Variance % and a Can critical toggle. a = the user, b = the target, v[n] = game variables, and Math helpers like Math.randomInt are allowed.",
      "Formula battles follow the RPG Maker order exactly: element rate, then critical (×3), then variance, then guard (half damage) — so imported games feel the way they did.",
      "Draining skills (HP Drain / MP Drain) give what they deal back to the attacker, and MP-damage skills hit the target's MP pool.",
      "Heals can restore a % of max HP on top of a flat amount — and items can too, including % of max MP.",
      "Accuracy and evasion from imported games now work: heroes with a Hit or Evade bonus can miss or dodge, with a MISS/EVADED pop-up. Atlas-made games are untouched — no bonuses, no misses, exactly as before.",
      "A formula Atlas can't run safely is kept, reported in plain language, and the skill falls back to its simple Power damage — nothing breaks, nothing is lost.",
      "Re-import an RPG Maker MV/MZ game to switch its formulas on.",
    ],
  },
  {
    date: "July 5, 2026",
    title: "Change a hero's stats, jump around your events, and lock the menu — new event commands",
    summary:
      "A big batch of classic event commands lands: change a hero's EXP, level, stats, skills, equipment, name, class, nickname, profile, or status right from an event; make your own loops with Labels and Jump to Label; turn the menu, saving, encounters, or party-arranging on and off; recolour the windows; and read map info into a variable. Games imported from RPG Maker MV/MZ bring all of these across.",
    items: [
      "Change-hero commands: Change EXP, Change Level, Change Parameters (a permanent stat bonus), Change Skills (learn / forget), Change Equipment, Change Name, Change Class, Change Actor Image, Change Nickname, Change Profile, and Change State — each can target one hero or the whole party.",
      "Labels & Jump to Label: drop a named Label in your command list and leap to it with Jump to Label — handy for building your own loops and skips.",
      "Change Access: turn the pause Menu, Saving, random Encounters, or the Formation option on or off (greyed out in the menu while locked) — remembered in your save file.",
      "Change Followers: show or hide the party members trailing behind the leader.",
      "Change Window Color: recolour the message and menu windows for the rest of the game.",
      "Get Location Info: read a map tile's region id, event id, or tile id into a variable.",
      "Importing an RPG Maker MV/MZ game now converts all of these — re-import an older import to pick them up.",
    ],
  },
  {
    date: "July 5, 2026",
    title: "Fancier messages: text codes, number & item prompts, and a name-entry screen",
    summary:
      "Show Text learned the classic message tricks, and three new commands let the player type things back. Make text \\{bigger\\} or \\}smaller\\}, pause the typing with \\. and \\|, show the current gold with \\$, and more — plus you can now ask the player for a number, let them pick an item, or let them name a hero. Games imported from RPG Maker MV/MZ bring all of this across.",
    items: [
      "New message text codes in Show Text and Show Choices: \\p[n] (a party member's name), \\$ (show the current gold), \\{ … \\} (bigger / smaller text), \\. and \\| (short pauses while typing), \\! (wait for a button), \\> … \\< (type the rest instantly), and \\^ (close without waiting). The little “Text codes” panel under the box lists them all.",
      "Show Text now has Window (Window / Dim / Transparent) and Position (Top / Middle / Bottom) options, so a message can sit at the top of the screen or fade into a dim backdrop.",
      "Input Number: pop up a little number pad the player dials in; the number is saved to a variable — great for “enter the code” puzzles.",
      "Select Item: let the player pick one of the items they're carrying; the item's id is saved to a variable.",
      "Name Input: open an on-screen keyboard so the player can name a hero (works with keyboard and gamepad).",
      "Importing an RPG Maker MV/MZ game now converts all of these — re-import an older import to pick them up.",
    ],
  },
  {
    date: "July 5, 2026",
    title: "Pictures, screen tint, a timer & more — new event commands for cutscenes",
    summary:
      "Ten new event commands land the classic “presentation” toolkit: show and move pictures on the screen, tint or fade the whole screen, run a count-down timer, scroll the map for a reveal, pop a speech-balloon over a character, and roll full-screen scrolling text. Games imported from RPG Maker MV/MZ that used these now bring them across automatically.",
    items: [
      "Pictures: Show Picture, Move Picture, Rotate Picture, Tint Picture, and Erase Picture — place an image (from your Assets library or an image URL) anywhere on screen, then slide, spin, recolour, or fade it. Point it at a slot number 1–100.",
      "Tint Screen: colour-wash the whole screen — pick a preset (Dark, Night, Sepia, Sunset) or dial in your own red/green/blue/gray. Fade-outs and fade-ins from imported games map to this too.",
      "Control Timer: a count-down clock shows at the top of the screen; when it hits 0 it can fire a common event — perfect for “escape before time runs out!” puzzles.",
      "Scroll Map: pan the camera in a direction for a cutscene reveal (it slides back when the player moves).",
      "Show Balloon Icon: pop a “!”, “?”, heart, music note and more over the player or any event.",
      "Show Scrolling Text: full-screen credits-style text the player can speed up by holding OK or skip with Cancel.",
      "Pictures, screen tint, and the timer are remembered in your save file, so a saved game looks exactly as you left it.",
      "Importing an RPG Maker MV/MZ game now converts all of these — re-import an older import to pick them up. (Picture art needs adding to your Assets library; the import report tells you which.)",
    ],
  },
  {
    date: "July 5, 2026",
    title: "Import from RPG Maker MZ / MV — bring your own game into RPGAtlas",
    summary:
      "Made a game in RPG Maker MV or MZ? File ▸ Import from RPG Maker… brings it in — maps, database, common events, and event pages all convert, and you get a friendly report of what came along and what didn't. Nothing is ever dropped silently.",
    items: [
      "New File ▸ Import from RPG Maker… wizard: pick your game's project folder (the one with a “data” folder) or a .zip of it, and RPGAtlas converts it into a playable project.",
      "Works with both RPG Maker MV and MZ, and unlocks your project's own encrypted artwork using its own key (only your own project is supported).",
      "Maps keep their shapes, layout, encounters, and events; the whole database — heroes, classes, skills, items, weapons, armor, enemies, battle groups, states, switches, variables, and common events — comes across.",
      "Anything that can't convert yet is kept, not thrown away: it appears as a plain-language “coming in a later update” note so you always know what happened.",
      "A plain-language Import Report opens when the import finishes — what came along, what changed a little, and what to do next. Reopen it any time from File ▸ Import Report.",
    ],
  },
  {
    date: "July 4, 2026",
    title: "Add art & sound by copying files into a folder — the Asset Browser picks them up",
    summary:
      "No more guessing where your pictures and sound files should go. On the desktop app the Asset Browser now has an import folder with a labelled sub-folder for each kind of asset — copy files in with Windows Explorer (or your file manager) and they show up in the editor on their own.",
    items: [
      "New “Add your own pictures & sounds” banner at the top of the Asset Browser with an “Open Folder” button that opens the import folder in Explorer/Finder, and the full folder path shown so you can find it yourself.",
      "Drop files into the matching sub-folder — characters, facesets, enemies, tilesets, or audio — and they import automatically: when you open the Asset Browser, when you switch back to the app after adding files, or when you click “Scan for New Files”.",
      "Imported pictures immediately appear in the same pickers and palettes as the built-in art, and sounds appear in the Audio Manager and event sound/music lists.",
      "Each file you add is copied into your library and then tucked into an “Imported” folder so the drop folders stay tidy — nothing is ever deleted, and adding the same file twice is harmless.",
      "A plain-language READ ME is created in the folder explaining what goes where.",
    ],
  },
  {
    date: "July 4, 2026",
    title: "Bring fallen heroes back: a Revive mechanic, the Phoenix Feather & four new states",
    summary:
      "When a party member's HP hits 0 they're out of the fight — and now you can bring them back. New projects start with a Revive skill and a Phoenix Feather item that raise a fallen ally, plus four fresh status effects to spice up battles. Ordinary Potions and heals still can't touch the fallen, so reviving means something.",
    items: [
      "Revive skill: a heal skill that targets a fallen ally and restores them to life (the Cleric and Sage learn it). Tick the new “Revives fallen ally” box on any heal skill in the Skills tab to make your own.",
      "Phoenix Feather item: sold at the village merchant, it revives one fallen ally with 80 HP and does nothing on the living. The Items tab has a matching “Revives fallen ally” box.",
      "Only revive items and revive skills can select a fallen ally — regular restoratives are refused, so the mechanic actually matters.",
      "Four new states: Burn and Bleed deal damage each round, Sleep makes a battler skip its turns, and Blessing steadily heals. They're wired into existing skills — Flame Slash/Inferno burn, Bone Crush bleeds, Moonbeam sleeps, and Sanctuary grants Blessing.",
    ],
  },
  {
    date: "July 4, 2026",
    title: "Six more Quick Events: Door, Save Point, Healing Crystal, Monster, Gift NPC & Quest Giver",
    summary:
      "The New Quick Event menu keeps growing. Right-click an empty tile in Event mode and six more RPG staples are one dialog away — answer a couple of plain questions and the finished, playable event drops onto the map. As always, open one afterwards in the event editor to see exactly how its pages and commands fit together.",
    items: [
      "Door: a press-to-open door — pick where it leads and it plays the door sound, then transfers the player (great alongside the walk-on Transfer).",
      "Save Point: a glowing crystal that opens the Save screen, and can fully heal the party first.",
      "Healing Crystal: touch it to restore the whole party's HP and MP, with your own message.",
      "Monster: a guardian that blocks the way and fights (no escape); beat it and it hands over an optional gold reward and vanishes for good.",
      "Gift NPC: hands the player an item, weapon, armor, or gold once — then only repeats its farewell line.",
      "Quest Giver: speaks, starts a quest you pick, and afterwards just repeats its follow-up line.",
    ],
  },
  {
    date: "July 4, 2026",
    title: "Four new Quick Events: Villager, Shopkeeper, Innkeeper & Locked Door",
    summary:
      "Right-click the map in Event mode and the New Quick Event menu now builds four more classics for you — answer two or three plain questions and the finished event appears, ready to play. Open it afterwards in the event editor to see exactly how it works: every template is made of ordinary pages and commands, so they double as little lessons.",
    items: [
      "Villager: pick a look, type what they say, and choose whether they wander — done.",
      "Shopkeeper: pick a look, a greeting, and the goods; talking to them opens a shop stocked with your wares.",
      "Innkeeper: set the price per night — they take the gold, the screen fades to black, and the party wakes up fully rested (and they politely turn you away if you can't afford it).",
      "Locked Door: choose the key item and the destination; the door blocks the way and says it's locked until the player has the key, then works like a normal door forever after. Optionally the key is used up.",
      "The Villager, Shopkeeper, and Innkeeper dialogs show a live preview of the chosen look, and their spoken lines automatically use that face.",
    ],
  },
  {
    date: "July 4, 2026",
    title: "Advanced Map Editor — polish, docs & a showcase village",
    summary:
      "The Advanced Map Editor is finished! A new Advanced menu on the menu bar gathers everything in one place, the sample game ships a showcase map built with the new tools, and the wiki has a full guide. The bundled sample game also got a repair: a recent update accidentally overwrote it — your adventure starts in Meridian Village again, and Driftwood Shore is back on the map.",
    items: [
      "New Advanced menu: the panel (F4), Terrain & Autotile Studio, Automap rules with Preview/Apply, brush flip/rotate, and stamps — every advanced action is now one click away (they're all in the command palette too).",
      "New sample map “Meridian Village — Advanced”: the familiar village rebuilt with extra layers (a lantern glow and an evening haze), one gameplay zone of every kind, two ready-to-run Automap rules, and a reusable stamp — open it and press F4 to explore.",
      "The Keyboard Shortcuts dialog now lists the Advanced editor's keys.",
      "New wiki guide: Advanced Map Editor — layers, terrain brushes, stamps, zones, and Automap rules, all in one page; the Plugin & Script API page now documents atlas.zonesAt(x, y).",
      "Sample game restored: start position back in Meridian Village, Driftwood Shore and the cave's shore passage back, the Cottage's cozy HD-2D interior back.",
      "Big maps stay fast: a new automated benchmark keeps a 64×64 map with 8 layers and 50 zones at a locked 60 fps.",
    ],
  },
  {
    date: "July 4, 2026",
    title: "Advanced Map Editor — automap rules",
    summary:
      "The Advanced tab gets a bottom Automap drawer: write simple IF/THEN rules that reshape your map with one click, no scripting. Say “IF this tile is grass AND it's next to water, THEN scatter reeds 35% of the time” and the editor fills in the detail for you. Press Preview to see exactly what will change (highlighted right on the map), then Apply — and it all undoes in a single step. Rules are an editor tool only; they're saved with the map but never run in the finished game, so exports are byte-for-byte the same.",
    items: [
      "Build a rule from plain conditions — terrain is / tile is / near / not near / region is / passable — all ANDed together, and actions that place a tile, drop a saved stamp, or set a region.",
      "Pick terrains and tiles straight from the palette (🎯) or from your terrain brushes; choose the layer, radius, and a percentage chance for scatter.",
      "Preview paints the pending changes as a green (tiles) / magenta (regions) overlay so you see the result before committing; Apply writes them as one undoable step.",
      "Every rule has an on/off switch and a 🎲 to reshuffle its random scatter; the same seed always previews and applies identically.",
      "Reach it from the Advanced panel's Automap drawer or the command palette (Automap Rules, Preview, Apply).",
    ],
  },
  {
    date: "July 4, 2026",
    title: "Terrain & Autotile Studio",
    summary:
      "Turn any tile sheet into a smart terrain brush with a five-step wizard (open it from the Advanced tab or the command palette). Pick your sheet, let the Studio guess how it's laid out, name the terrain, and paint — the tiles automatically pick the right edge, corner, and inside pieces for you. Water and lava can animate, and you can add extra sheets so the ground looks less repetitive. Old projects that don't use it are saved exactly as before.",
    items: [
      "Five steps — Source, Layout, Terrain Types, Rules, Preview — with a live preview that paints exactly like the real map.",
      "Auto-detection guesses the arrangement (A2 terrain, A1 animated, fences, corners, walls, roofs) from the sheet's size; change it any time.",
      "Animate a terrain by setting frames + speed — water and lava now flow in the editor, the HD-2D viewport, and play-testing.",
      "Add weighted variations: drop in alternate sheets and each cell randomly picks one, so large fields of grass stop tiling obviously.",
      "Pattern-completion flags fill in shapes you didn't draw by mirroring or rotating the ones you did.",
      "Save Draft keeps your work-in-progress; the classic one-click A2 import is still there as the Quick path.",
    ],
  },
  {
    date: "July 4, 2026",
    title: "Advanced Map Editor — stamps, flip & rotate, searchable tiles",
    summary:
      "The Advanced tab gets three big painting upgrades. Flip or rotate the tile you're painting (X, Y, and R keys, or the toolbar buttons) so one tile can face any direction. Save any selection as a reusable Stamp and drop it anywhere — with a random-scatter mode for quickly sprinkling grass, rocks, or props. And the new right-hand tile palette is searchable and sorted into simple categories (Terrain, Water, Floor, Walls, Nature, Objects). A map that uses none of this saves exactly as before.",
    items: [
      "Press X to flip the brush left-right, Y to flip up-down, R to rotate 90° — the little indicator by the zoom shows the current brush transform. Flipped and rotated tiles look right in the editor, in play-testing, and in exported games.",
      "Select an area in the Map view, then Save Selection as Stamp to add it to the Stamps tab; click 📌 and place it anywhere. Undo works on stamp placement like any other paint.",
      "Turn on 🎲 random scatter to sprinkle a stamp across your brush with an adjustable chance per spot — great for foliage and rubble.",
      "The Advanced editor's Tiles tab has a search box and category chips, so you can find the tile you want without scrolling the whole sheet.",
      "Autotile terrain brushes keep resolving their own shape — flip/rotate applies to ordinary tiles.",
    ],
  },
  {
    date: "July 4, 2026",
    title: "Advanced Map Editor — objects & gameplay zones",
    summary:
      "The Advanced tab gains an Objects palette: draw gameplay zones straight onto the map and give them behaviour. Fence off an area that spawns tougher monsters, a doorway that warps the player elsewhere, a grove that loops birdsong, a storm that only rains in one valley, or invisible walls and walkways — no scripting. Each zone kind has its own little inspector, and a map with no zones plays exactly as before.",
    items: [
      "Switch the right rail to Objects, pick a zone kind, and draw a Rectangle, Ellipse, Polygon, or Point on the canvas (double-click finishes a polygon). Select tool drags the corner handles to reshape a zone.",
      "Encounter zones replace the map's random-battle pool while you stand inside — with a one-click “Test Encounter in This Area” that playtests right there and forces a battle.",
      "Transfer zones warp the player on entry; Sound zones loop an ambience (with optional distance falloff); Weather zones apply weather while inside and restore it on exit.",
      "Collision zones make tiles solid and Navigation zones make them walkable — baked in at load, so movement stays fast.",
      "Custom zones do nothing on their own but are readable by plugins and Script through atlas.zonesAt(x, y) — build whatever you like on top.",
      "Everything round-trips through save/load and Undo (Ctrl+Z), and a map you never give a zone is byte-for-byte identical to before.",
    ],
  },
  {
    date: "July 4, 2026",
    title: "Advanced Map Editor — paintable layers",
    summary:
      "The Advanced tab's layer list is now fully editable. Add your own tile layers on top of the classic four, paint straight onto whichever layer is selected, and give each one an opacity, a blend mode (add / multiply / screen), or a colour tint. Everything you build shows up identically in the regular editor, in play-testing, and in exported games — and a map you never touch here is saved exactly as before.",
    items: [
      "Add Layer (＋) makes a new tile layer; paint it with the Pen, Eraser, Fill, or Rectangle tools using the same tile palette as the Map view.",
      "Set each layer's Opacity, Blend (Normal / Add / Multiply / Screen), and Tint in the properties box below the list.",
      "Group layers together, reorder with ▲ / ▼, toggle the 👁 eye to hide a layer or the lock to protect it, and double-click to rename.",
      "Tile layers draw below or above the characters — your pick — so you can build overhead canopies and ground overlays.",
      "The four base layers (Ground, Decor, Decor 2, Overhead) are always kept and shared with the regular editor; Undo (Ctrl+Z) works across both.",
    ],
  },
  {
    date: "July 4, 2026",
    title: "Advanced Map Editor — first look",
    summary:
      "A new Advanced tab opens next to the Map view (View menu or F4). It shows the same map as the regular editor — nothing moves or changes — with a map tree you can organize into folders, a layer list, and its own zoom. This is the foundation for terrain brushes, zones, stamps, and auto-mapping coming in the next updates.",
    items: [
      "View ▸ Advanced Map Editor (or press F4) opens the new tab beside Map.",
      "Map Tree: press ＋ to make folders, then drag maps onto a folder to file them. Double-click a folder to rename it.",
      "Folders only organize the tree — your maps and games are untouched.",
      "The Layers panel lists this map's layers top to bottom, with Events and Collision rows on top.",
      "Everything you paint in the regular editor shows up here instantly, and clicking a map here switches the regular editor too.",
    ],
  },
  {
    date: "July 3, 2026",
    title: "Map Properties gets tabs",
    summary:
      "The Map Properties window grew into one very long scroll as HD-2D picked up features. Its settings now live on four tabs — General, Encounters, HD-2D, and Effects — so each screen shows one topic at a time. Same settings, nothing removed.",
    items: [
      "General: name, size, tileset, music, ambience layers, minimap, and author notes.",
      "Encounters: encounter rate, the troop list, region pools, and the night pool together on one page.",
      "HD-2D: the on/off switch, camera tilt, lights, shadows, water, materials, and cliffs.",
      "Effects: bloom, depth of field, fog, weather, color grading, and the day/night cycle.",
      "The window remembers which tab you were on while the editor stays open.",
      "OK and Cancel still apply or discard everything at once, across all tabs — and one Undo reverts the whole edit, same as before.",
    ],
  },
  {
    date: "July 3, 2026",
    title: "Database list toolbar no longer overlaps the form",
    summary:
      "On the Database's Quests tab, the list toolbar had one button too many for its column — the Delete button slid under the Title box and the sub-tab strip. The toolbar now wraps neatly instead of overlapping.",
    items: [
      "Toolbar buttons that don't fit the list column wrap onto a second row instead of spilling under the form.",
      "The Quests tab's reorder buttons are now labeled \"↑ Move up\" and \"↓ Move down\" and sit together on their own row.",
      "Delete moved next to + New and Paste, so the main list actions stay grouped.",
    ],
  },
  {
    date: "July 3, 2026",
    title: "Exports start in your Downloads folder",
    summary:
      "Exporting a project file now opens the save window in your Downloads folder instead of Documents — the same place your browser puts every other download.",
    items: [
      "The browser editor's Export Project save window starts in Downloads (it follows your system's Downloads location, even if you've moved it to another drive).",
      "The desktop app's Save As / Export dialog starts in Downloads too.",
      "Standalone game exports (HTML, Windows EXE, web zip) are unchanged — they already go wherever your browser saves downloads.",
    ],
  },
  {
    date: "July 3, 2026",
    title: "Twice the icons, twice the starting database",
    summary:
      "The icon sheet doubles from 64 to 128 icons, and new projects now start with twice as many classes, skills, items, weapons, and armors — more ready-made pieces to build with before you add your own.",
    items: [
      "64 new icons (numbers 64–127): class emblems, elemental sigils, enchanted and tiered weapons, more armor, elemental scrolls, tomes, consumables, status marks, and treasure — derived from the original art so everything stays in one style.",
      "Four new starting classes: Paladin (stalwart defender), Ranger (swift archer), Dark Knight (all-out attacker), and Sage (magic and healing hybrid), each with their own stat curves, traits, and learned skills.",
      "Twelve new starting skills, including Blizzard, Inferno, Chain Lightning, Meteor, Holy Smite, Sanctuary, Regrowth (applies Regen), and Venom Volley.",
      "Four new starting items (Herbal Tonic, Golden Apple, Mega Ether, Life Elixir), weapons (Hunting Bow, Battle Axe, Flame Sword, Gale Bow), and armors (Iron Shield, Steel Helm, Golden Mail, Swift Boots).",
      "Reskinning note: img/system/icon_set.png is now 256×512 (8×16 grid of 32×32 cells). Existing projects keep their icon numbers — the original 64 icons are unchanged.",
      "Existing projects aren't touched: the new database entries only appear in newly created projects.",
    ],
  },
  {
    date: "July 3, 2026",
    title: "Database sub-tabs — big tabs, digestible pages",
    summary:
      "The Database's busiest tabs now split their settings across sub-tabs inside the main panel, so each screen shows one topic at a time. Nothing moved out of its tab and nothing was removed — same settings, better organized.",
    items: [
      "System is now five pages: General (title, start position, party, battle system), Map systems (followers, minimap, vehicles), Screen, Windows & fonts, and Audio (system sounds & music).",
      "Classes: Stats & curve, Traits, and Skills learned each get their own page; the name and icon stay on top.",
      "Skills: General on one page; the optional state effect and the live damage preview on Effects & preview.",
      "Enemies: Stats & rewards and Actions (AI) split, with the sprite preview always visible.",
      "Troops: Members and Battle events are now separate pages.",
      "Quests: General, Objectives, Requirements, Failure, and Rewards & next — with the live warnings list always visible above the sub-tabs.",
      "The editor remembers which sub-tab you were on: switching entries, hopping to another tab, or undoing an edit won't bounce you back to the first page.",
      "Compact tabs (Items, Weapons, Armors, Actors, States, and friends) stay exactly as they were — they already fit at a glance.",
    ],
  },
  {
    date: "July 3, 2026",
    title: "Seven new interface languages",
    summary:
      "The editor now speaks Japanese, Traditional Chinese, Simplified Chinese, Portuguese, Korean, Italian, and Russian — eleven languages in total. Pick yours in Help ▸ Interface Language.",
    items: [
      "New in the language selector: 日本語 (Japanese), 繁體中文 (Traditional Chinese), 简体中文 (Simplified Chinese), Português (Portuguese), 한국어 (Korean), Italiano (Italian), and Русский (Russian), joining English, Español, Français, and Deutsch.",
      "First launch now auto-detects these languages from your browser or system locale too — including picking the right Chinese script for zh-TW, zh-HK, and zh-Hant tags.",
      "Same scope as always: menus, panels, buttons, and status lines are translated; your project's content never is.",
    ],
  },
  {
    date: "July 3, 2026",
    title: "The Console — a command line for power users",
    summary:
      "A new Console tab sits beside the Map view: type commands to inspect, search, build, and steer playtests. Completely optional — everything it does also lives in the menus — but much faster once you know it.",
    items: [
      "New Console tab, first in the map area's tab strip (close it freely; View ▸ Console Panel brings it back). Type help to see everything; Tab completes command names and ↑ recalls history.",
      "validate checks the whole project for broken references (transfers to deleted maps, missing common events, troops, items, and assets) — problem lines are clickable and jump straight to the map.",
      "find searches maps, events, dialogue text, and every database table at once, with clickable results; stats sizes up the project at a glance.",
      "build web / build html / build exe export the game without touching a dialog.",
      "Playtest superpowers: playtest 2 5 7 starts the game directly on map 2 at (5,7) — no title screen; while a playtest runs, give potion 3, switch 5 on, var 2 100, and goto 3 10 8 act on the live game.",
      "data export/import moves database tables as JSON, assets import batch-loads images or audio into the library, i18n check audits the editor translations.",
      "For toolmakers: window.AtlasConsole.run(\"stats --json\") drives every command programmatically with structured results — the groundwork for future AI assistance.",
    ],
  },
  {
    date: "July 3, 2026",
    title: "Sample maps — a dozen ready-made maps, one click away",
    summary:
      "The Maps panel gains a 🗺 button that opens a library of twelve hand-crafted starter maps — villages, caves, castles, beaches, and more — each added to your project with a single click.",
    items: [
      "New 🗺 button in the Maps panel (next to ＋, −, and 🎲) opens the Sample Maps browser.",
      "Twelve themed layouts: Cozy Cottage, Village Square, Sunny Cove, Deep Forest Clearing, Desert Oasis, Snowy Outpost, Crystal Cavern, Lava Depths, Murky Swamp, Castle Great Hall, General Store, and Mountain Pass.",
      "Every card shows a live tile-rendered preview; Add to project drops a fresh copy into your map list (add the same one as often as you like) and selects it for editing.",
      "Sample maps arrive event-free on purpose — they're clean scenery, ready for your own stories.",
      "Under the hood: layouts are stored as readable ASCII art, and an automated test keeps every layout rectangular, every tile reference real, and every map shaped exactly like a hand-made one.",
    ],
  },
  {
    date: "July 3, 2026",
    title: "RPGAtlas 1.0 — the Atlas HD overhaul is complete",
    summary:
      "Eight phases, one goal: a modern HD-2D RPG maker that stays true to what made RPGAtlas special. Version 1.0 caps it with a documentation site, an API reference, a migration guide, and a full release QA pass.",
    items: [
      "New docs site: the whole manual rendered as a fast static site (docs-site/, GitHub Pages-ready), generated straight from the project wiki — including two new reference pages: the frozen Plugin & Script API and the Migration Guide.",
      "The 1.0 promise: every project ever saved by RPGAtlas (Driftwood included) opens and auto-migrates; the plugin/script API is frozen for 1.x; exported games are forever self-contained.",
      "The overhaul in one breath — modern toolchain and test safety net; the engine split into typed modules; a three.js HD-2D renderer with shadows, water, materials, day/night, weather, and a full post stack; a dockable editor with live viewport, autotiles, world view, and command palette; Atlas Graph node scripting; animation, ATB/CTB battles, pathfinding, followers, vehicles, minimap; a real asset pipeline with importers, streamed audio, and starter packs; and this release's performance, accessibility, translation, showcase, and export work.",
      "Thank you for making games with RPGAtlas. Chart your world. Tell your story.",
    ],
  },
  {
    date: "July 3, 2026",
    title: "Export upgrades — itch.io-ready zip, installable offline PWA & native EXE packaging",
    summary:
      "Publishing gets three big upgrades: a one-click web zip shaped for itch.io that doubles as an installable offline app, and a repo script that packages any game as a real native desktop executable.",
    items: [
      "File ▸ Export Standalone Game… ▸ Web / itch.io (.zip): your game as index.html at the zip root (exactly what itch.io's HTML5 uploader wants) plus a web-app manifest, generated icons, and a service worker — players on any static host can install the game like an app and replay it fully offline.",
      "The offline promise is machine-checked: an automated test exports the zip through the real menu, installs the service worker, cuts the network, and replays the game.",
      "node scripts/package-game-exe.mjs <project.json> builds a true native desktop EXE (own window, no browser) from any exported project, reusing the same desktop shell as RPGAtlas itself. Needs the Rust toolchain; the classic no-toolchain launcher EXE remains.",
      "Under the hood the standalone HTML template moved to a module shared by the editor export and the native packager, so the formats can never drift apart.",
    ],
  },
  {
    date: "July 3, 2026",
    title: "Atlas Quest HD — the sample game becomes the showcase",
    summary:
      "The bundled sample game now shows off the whole HD-2D toolbox, capped by a brand-new dusk map: Driftwood Shore.",
    items: [
      "New map — Driftwood Shore: a golden-hour beach with a day/night dusk sun and long soft shadows, animated water with a lantern-lit wooden dock, auto-textured cliffs, bloom, ACES + warm color grade, vignette, SSAO, and FXAA all on at once. Find the back passage on the Whispering Cave's east wall.",
      "The Cottage interior gets the HD-2D treatment: firelight and window light, auto materials, and a cozy vignette.",
      "The Whispering Cave gains two more crystal glows plus SSAO and ACES tone mapping.",
      "Rebuildable by design: scripts/build-atlas-quest-hd.mjs regenerates the showcase deterministically (Meridian Village is intentionally untouched — it anchors the renderer's golden-image tests).",
      "A new automated check keeps the showcase loading with its full feature set.",
    ],
  },
  {
    date: "July 3, 2026",
    title: "Editor translations catch up — Spanish, French & German cover everything",
    summary:
      "The editor's Spanish, French, and German translations now cover every menu, panel, and tool added since the overhaul began — and an automated check keeps them complete from here on.",
    items: [
      "Newly translated chrome: the View menu, World View, HD-2D Viewport, Region Mode, Command Palette, Asset Browser, autotile import, keyboard-shortcut dialog, dock panel tabs and layout commands, the autotile palette section, and the updated status-bar hints.",
      "Dock tabs (Maps / Tiles / Map / HD-2D / World) now localize like the rest of the interface.",
      "Help ▸ Interface Language… gained the UI Font Size row in all languages.",
      "Under the hood: a locale-parity test extracts the chrome key set from the editor source and fails the build if any language is missing a translation (or carries a stale one).",
    ],
  },
  {
    date: "July 3, 2026",
    title: "Accessibility — reduced motion, colorblind assist & text scaling",
    summary:
      "Every RPGAtlas game now ships with player-side accessibility options, and the editor gains an adjustable UI font size.",
    items: [
      "Options ▸ Reduced Motion (Auto/On/Off): stills screen shake, battle sprite bobbing and lunges, and HUD flashes, halves full-screen flash intensity, and thins weather particles. Auto follows the player's system-wide reduce-motion setting live.",
      "Options ▸ Text Size (Small/Normal/Large/Huge): scales dialogue and menu text over the game's authored base size.",
      "Options ▸ Colorblind Assist: HP/MP gauges switch to a colorblind-safe orange/sky-blue palette; damage and heal popups already carry explicit −/+ signs so color is never the only signal.",
      "Editor: Help ▸ Interface Language… now also sets a UI Font Size (90–125%) for the editor on this device.",
      "All three options persist per player, per game, like the volume sliders.",
    ],
  },
  {
    date: "July 3, 2026",
    title: "Performance pass — perf overlay, load budgets & a leak-free bill of health",
    summary:
      "The engine gets an in-game performance overlay and the project gains automated load-time, big-map stress, and memory-stability gates, keeping RPGAtlas fast as 1.0 approaches.",
    items: [
      "Press F3 during play (or add ?perf=1 to the player URL) to toggle the new performance overlay: fps, frame time (average and p95), per-frame work time, HD-2D draw calls/triangles, live GPU resource counts, and JS heap use where the browser reports it.",
      "New automated budgets: editor and player boot-to-interactive times, a 160×160-map / 200-event / 16-light stress scene, and a map-transfer memory canary that fails if the renderer ever starts leaking GPU resources.",
      "Audit result: repeated map transfers hold GPU geometry/texture counts exactly at their baseline — no disposal leaks.",
    ],
  },
  {
    date: "July 3, 2026",
    title: "Starter packs — one-click asset bundles in the Asset Browser",
    summary:
      "The Asset Browser gains a Packs tab: install curated asset bundles into your library with one click, starting with the bundled CC0 “Driftwood Starter” pack (terrain recolors, villagers, battlers, and a small chiptune soundtrack).",
    items: [
      "Asset Browser ▸ Packs: browse packs with license and size info, Install/Reinstall (downloads are content-deduped, so retrying or reinstalling is always safe), and Uninstall (with in-use warnings).",
      "Driftwood Starter (bundled, CC0): 12 recolored terrain tiles, 4 generated villagers, 3 battlers, 2 music loops, rain ambience, a victory fanfare, and a chime — generated from RPGAtlas's own procedural art, no attribution needed.",
      "Add your own registries: point the Packs tab at any hosted index.json to install third-party packs; the registry list is a device setting.",
      "Pack assets are tagged pack:<id> in the library, so they're easy to filter, audit, and remove as a set.",
    ],
  },
  {
    date: "July 3, 2026",
    title: "Audio v2 — streamed music, ambience layers, jingles & positional sound",
    summary:
      "Imported OGG/MP3/WAV files now play everywhere the procedural chiptunes do: maps can stream real music with crossfades, layer looping ambience, duck for victory jingles, and pan sound effects by distance.",
    items: [
      "Imported music appears in every music picker (Map Properties, System themes, the Change Music command) and crossfades between tracks — set the fade length on the Change Music command.",
      "Ambience layers: Map Properties gains looping background-sound layers (rain, crowds, surf…) with per-layer volume, crossfaded seamlessly across map transfers.",
      "Jingles: audio imported as ME (victory fanfares etc.) automatically ducks the music while it plays and restores it after.",
      "Positional sound: the Play Sound command's new Positional toggle pans and fades an imported sound by the event's distance from the player.",
      "Options ▸ Ambience Volume: a new mixer slider for the ambience bus, saved per player like the rest.",
      "The Audio Manager previews your imported audio next to the procedural sets; system sounds and animation Sound items can use imported effects too.",
      "Game exports embed the imported audio your game actually uses — procedural audio remains zero-file, zero-copyright.",
    ],
  },
  {
    date: "July 2, 2026",
    title: "Importers — tileset slicer, sprite sheets with frame tags, Aseprite",
    summary:
      "The Asset Browser learned to slice: any-grid tilesets become 48px tiles, odd-shaped sprite images become tagged flipbook sheets for battle animations, and Aseprite JSON exports import with their animation tags intact.",
    items: [
      "Tileset slicer: drop a tileset image on the Asset Browser's Tiles tab and pick the source grid (16/24/32/48px + offset/gap) — click cells to choose which become 48px tiles, with passable/terrain naming applied per batch.",
      "Sprite-sheet importer: images that aren't 3×4 walking charsets can import as flipbook sheets with named frame ranges (walk 0–3, cast 4–7…).",
      "Aseprite support: import a .json + .png export pair and its frame tags arrive as ready-to-use animation ranges (frame rate derived from your frame durations); non-uniform (trimmed) exports are repacked automatically.",
      "Animations tab: the Flipbook item's Sheet field is now a picker — built-in icons, your imported sheets (with a Frame tag dropdown that fills From/To/FPS), or a custom URL.",
      "Game exports now embed animation flipbook sheets, plus faces shown by common events and troop battle events.",
      "RPG-Maker A2 autotile blocks keep their dedicated importer under Tools ▸ Import Autotile Sheet…",
    ],
  },
  {
    date: "July 2, 2026",
    title: "Asset library & Asset Browser — import your own art and audio",
    summary:
      "RPGAtlas gains a real asset pipeline: drop PNG and OGG/MP3/WAV files into the new Asset Browser and they join the same pickers as the built-in procedural sets, stored in a per-device library that escapes the browser storage ceiling.",
    items: [
      "Tools ▸ Asset Browser: drag-drop or pick files to import; browse by type with search, tags, and thumbnails; rename (project references update automatically), retag, export, and delete with in-use warnings.",
      "Used/unused audit: every asset shows whether the current project references it, with an “Unused only” filter and a size summary.",
      "Per-device asset library: imports persist in IndexedDB in the browser and in the app-data folder on the desktop app — no more project-size ceiling for art.",
      "Project files carry their assets: saving/exporting a .json embeds the imported assets it uses, and opening it on another machine imports them into that machine's library automatically.",
      "Imported character sheets, facesets, battlers, and tiles appear everywhere the img/ folder assets do; audio imports land in the library ready for the upcoming audio update.",
    ],
  },
  {
    date: "July 2, 2026",
    title: "Player HUD & day/night — minimap, quest tracker, fullscreen, time gates",
    summary:
      "Games get a player-facing polish pass: a corner minimap with a live quest tracker, a fullscreen toggle in Options, and day/night gameplay — event pages and encounter pools that change with the in-game clock.",
    items: [
      "Minimap (Database ▸ System ▸ Map systems): a corner map rendered from the real map art with live dots for the player, NPCs, and parked vehicles. Maps can opt out individually in Map Properties.",
      "Quest tracker: the HUD lists up to three active quests with live objective progress, flashing when anything advances. The new Minimap/HUD action (default M, gamepad Select — rebindable like everything else) toggles the whole HUD.",
      "Options ▸ Fullscreen: players can toggle fullscreen from the pause menu.",
      "Day/night gameplay: event pages gain a Time of day condition (morning/day/evening/night) — a shop that closes at night is just a night page; the Conditional Branch command and graphs gain a Time of Day clock-window condition; Map Properties gains a night encounter pool (21:00–5:00).",
      "The in-game clock still only moves when you move it (scripts, the HD-2D day/night pin) — these are the gameplay hooks for it.",
    ],
  },
  {
    date: "July 2, 2026",
    title: "Movement & world — click-to-move, followers, vehicles, jumps & regions",
    summary:
      "The map got a movement overhaul: click/tap anywhere to pathfind there, party members can follow the leader, boats/ships/airships sail and fly, characters jump ledges, and paintable region tags drive zoned encounters and event conditions.",
    items: [
      "Click or tap the map to walk there — A* pathfinding routes around obstacles (and walks up to blocked targets); clicking an NPC walks over and talks to it. Any arrow press cancels the route.",
      "Party followers (Database ▸ System ▸ Map systems): the rest of the party trails the leader across the map and through transfers.",
      "Vehicles: configure a boat (shallow water), ship (all water), and airship (flies anywhere) with sprites and starting docks in Database ▸ System. Face one and press the action key to board; press it again to land. Three new built-in object sprites: Boat, Ship, Airship.",
      "Jumping: the new “jump” move-route step hops 2 tiles with an arc, and ledge tiles (the new ⌒ value in Passability mode's click cycle) auto-jump the player across cliff edges.",
      "Regions: a new Region paint mode tags tiles with numbered zones (0–63). Zones drive per-region encounter pools (Map Properties) and the new “Player Region” event condition — zone your world map without invisible event walls.",
    ],
  },
  {
    date: "July 2, 2026",
    title: "Battle systems — ATB, CTB, battle events, smarter enemies & rows",
    summary:
      "Choose your battle flow: beside the classic turn-based rounds, battles can now run as ATB (active-time gauges) or CTB (a turn-order timeline). Troops gain mid-battle event pages, enemies gain conditional AI, and the party gains front/back rows.",
    items: [
      "Database ▸ System ▸ Battle system: Turn-based (unchanged default), ATB — agility fills each battler's gauge and they act when it's full (gauges shown on party rows and under enemies), or CTB — one battler acts at a time in an agility-driven order previewed in a strip at the top of the battle.",
      "Troop battle events (Database ▸ Troops): pages of ordinary event commands that run mid-battle when their condition hits — on a turn (a + b·x), when an enemy's or actor's HP drops below a threshold, or while a switch is ON; spans control refiring (once per battle / per turn / each time it becomes true). Perfect for boss dialogue and phase changes.",
      "Smarter enemy AI: each action row can carry a condition (turn pattern, own HP above/below %, random chance, has-state) — invalid rows drop out of the weighted pick that turn.",
      "Formation: a new pause-menu entry toggles each member between front and back row. Back row deals and takes 25% less physical damage and is targeted less often (▽ marks back-row members in battle).",
      "Skills can now run a common event after resolving in battle (Database ▸ Skills ▸ After-use common event) — the action-sequence hook, graph-authorable.",
    ],
  },
  {
    date: "July 2, 2026",
    title: "Battle animations — keyframed skill FX with a timeline editor",
    summary:
      "A new animation engine: author keyframed particle/flash/shake/projectile/flipbook animations on a timeline in Database ▸ Animations, assign them to skills and weapons, and play them on the map with the new Play Animation event command.",
    items: [
      "Database ▸ Animations: build animations from timed items — particle bursts (plus ring/rain/spiral emitters), target or screen flashes, screen shake, sounds, source→target projectiles, and icon/sheet flipbooks — with a draggable timeline strip and a live preview arena that runs the real player.",
      "Skills and weapons gain a Battle animation picker; a skill with an animation plays it in battle instead of the default effects (skills without one look exactly as before). Skills can also strike multiple times via the new Hits field.",
      "New event command: Play Animation — show any battle animation over the player, this event, or the screen center on the map (works in graphs too).",
      "Sample project: Fireball, Heal, and Power Strike now ship with showcase animations (Fire Burst, Healing Light, Slash).",
      "Multi-target skills fan the animation out over every target; enemy skills with animations use them as well.",
    ],
  },
  {
    date: "July 2, 2026",
    title: "Atlas Graph — node-based visual scripting",
    summary:
      "Event pages can now be authored as node graphs: a full visual-scripting canvas that compiles into the exact same event commands your game already runs, so graphs work everywhere — playtest, saves, plugins, and exported games — with zero runtime cost.",
    items: [
      "Open any event and press the new Graph toggle above the command list to convert the page to a graph (lossless, and reversible with Convert to list…). Wire nodes by dragging from output ports; drop a wire on empty canvas to add-and-connect a new node in one motion.",
      "Every event command is a node — the same Add Command picker, edit dialogs, and inline inspector work on nodes, including your saved Script command buttons (which is also how plugin commands become nodes).",
      "Branching flows visually: Conditional Branch and Show Choices nodes expose one output per branch plus an After port for what runs once the branch completes.",
      "New Loop and Break Loop commands (usable in classic lists too): Loop repeats its body until Break Loop fires — the graph's cycle answer, and a long-requested command in its own right.",
      "Comments, resizable frames, and reroute dots keep big graphs tidy; a minimap in the corner jumps around large canvases; pan with drag, zoom with the mouse wheel.",
      "Live validation flags cycles, unreachable nodes, and disconnected Starts as you edit — errors keep the last good compile, so your page never breaks mid-edit.",
      "Ctrl+Z / Ctrl+Y inside the event editor undo graph edits and their compiled commands together.",
    ],
  },
  {
    date: "July 2, 2026",
    title: "Unified undo & UI polish",
    summary:
      "Undo now spans everything: map painting, event edits, Map Properties, and every Database change share one Ctrl+Z history, and the editor got a consistency pass — labeled undo steps, keyboard list navigation, visible focus rings, and a unified dark palette.",
    items: [
      "Database edits are undoable: typing, New/Delete/Duplicate, bulk edits, and pastes commit to the same history as map painting. Ctrl+Z / Ctrl+Y work inside the Database and Map Properties dialogs too (text boxes keep the browser's native text undo while you type).",
      "Map Properties changes (name, size, HD-2D settings, notes) undo as a single step, including resizes.",
      "The Edit menu, command palette, and toolbar tooltips now name the next step — e.g. \"Undo — Paint\", \"Redo — Database edit\".",
      "Database lists: press ↑/↓ in the search box to walk the (filtered) list without touching the mouse.",
      "UI polish: one shared dark-theme palette and type scale across every panel and dialog, visible gold focus rings when tabbing through controls, and thin themed scrollbars everywhere.",
    ],
  },
  {
    date: "July 2, 2026",
    title: "World View & database upgrades",
    summary:
      "A new bird's-eye World View draws your whole game as a map-connection graph parsed live from Transfer commands, and every Database list gains search, multi-select bulk editing, and cross-project copy/paste.",
    items: [
      "View ▸ World View (F3) opens a dockable map graph: each map is a node, each Transfer-Player command an arrow. Drag maps to arrange them (positions are saved per map), click to select, double-click to open, and add per-map notes in the inspector. Drag the ↻ handle on an arrow onto another map to re-link every transfer behind that connection. Broken links to deleted maps are flagged.",
      "Every Database list (Actors, Items, Skills, Enemies, …) now has a search box, per-row checkboxes for multi-select, and a bulk bar: Bulk Edit a shared numeric field (set / add / multiply), Duplicate, and Delete across the whole selection.",
      "Copy and Paste move entries between projects through a shared clipboard — copy your enemies in one project, open another, and paste them in.",
      "The Classes tab shows a live stat-curve preview (levels 1/25/50/99) and the Skills tab an interactive damage preview, both using the exact engine formulas — purely editor-side, no change to how the game runs.",
    ],
  },
  {
    date: "July 2, 2026",
    title: "Cliff auto-texturing — sculpted rock faces in HD-2D",
    summary:
      "Raised terrain blocks can now render as proper cliffs in the HD-2D scene: their exposed walls get a top-down light gradient, a sunlit crest, and shaded vertical corners instead of a single flat tint. Off by default, per map.",
    items: [
      "Map Properties ▸ HD-2D ▸ Cliff auto-texturing turns it on for a map. Any tile you raise in Height mode now reads as a carved cliff — darker toward the base, brighter along the top edge, with chiselled corners where the wall turns.",
      "The look is derived from the same neighbour connectivity as the floor autotiles, and updates live in the HD-2D Viewport as you paint heights.",
      "Purely a rendering option: it changes no map data, and leaving it off keeps the exact previous flat-shaded walls.",
    ],
  },
  {
    date: "July 2, 2026",
    title: "Autotiles — paint connected terrain with RPG-Maker sheets",
    summary:
      "Terrain now autotiles: import an RPG-Maker A2 autotile sheet and paint whole regions of grass, water, or path that automatically pick the right edges and corners as you draw. Comes with resizable terrain brushes.",
    items: [
      "Tiles panel ▸ Autotiles ▸ Import… (or Tools ▸ Import Autotile Sheet…) brings in a standard RPG-Maker A2 sheet — each 2×3 block becomes a terrain brush swatch. Click a swatch, then paint like any tile; the 47-blob engine resolves borders and inner corners from the neighbours automatically.",
      "Brush sizes: pick 1×1, 3×3, or 5×5 in the Tiles panel (or press [ and ] ) to paint broad strokes of terrain at once.",
      "Autotiles resolve live everywhere — the 2D map, the HD-2D viewport, and playtest — and right-clicking a swatch deletes the group. Maps stay plain tile data, so existing projects and saves are unchanged.",
    ],
  },
  {
    date: "July 2, 2026",
    title: "Live HD-2D viewport — edit your map inside the 3D scene",
    summary:
      "The HD-2D preview is now a full dockable viewport panel: the game's three.js renderer runs live inside the editor, with its own camera you can fly around and drag-to-place point lights right in the 3D scene.",
    items: [
      "Press F2 (or use View ▸ HD-2D Viewport) to dock the live renderer as a panel — split it beside the map, tab it, or float it like any other panel; it updates instantly as you paint tiles, edit heights, or change Map Properties.",
      "A viewport camera decoupled from the game: drag to pan across the map, scroll the wheel to zoom toward the cursor, and Shift-drag (or right-drag) to change the camera tilt — none of it touches the map's own HD-2D settings.",
      "Point lights are now editable with drag gizmos: double-click empty space to drop a light, drag its handle to reposition it in the scene, and tweak its colour and radius live — the first way to place per-map lights without light-named events.",
    ],
  },
  {
    date: "July 2, 2026",
    title: "Dockable workspace — arrange the editor your way",
    summary:
      "The editor's panels (Maps, Tiles, Map) are now a fully dockable workspace: drag panels by their tabs to re-dock, split, tab, or float them, resize with draggable dividers, and save named layouts.",
    items: [
      "Drag any panel's tab to rearrange it: drop on the center of a region to add it as a tab, drop near an edge to split, or drag it out to float it in its own window (floating windows move and resize).",
      "Drag the dividers between panels to resize; your arrangement is remembered automatically between sessions.",
      "New View menu: show/hide the Maps and Tiles panels, Focus Map, Focus Next Panel (F6), Reset Panel Layout, and Save/Load named layouts — every one also reachable from the Command Palette.",
      "The map and tile-palette views now live inside dockable panels while keeping all their existing behavior.",
    ],
  },
  {
    date: "July 2, 2026",
    title: "Command Palette — press Ctrl+P and type what you want",
    summary:
      "Phase 3 of the Atlas overhaul (the editor platform) begins: a fuzzy-searching Command Palette puts every editor action one keystroke away, backed by a new command registry and a declarative keyboard map.",
    items: [
      "New Command Palette — open with Ctrl+P, Ctrl+Shift+P, or Tools ▸ Command Palette…, type a few letters of any command (save, playtest, database, height mode, zoom…), and press Enter to run it.",
      "Every palette entry shows where the command lives in the menus and its keyboard shortcut; commands that can't run right now (like Undo with nothing to undo) are hidden.",
      "All existing shortcuts behave exactly as before; under the hood they now run through one declarative key map that upcoming editor features (dockable panels, live HD-2D viewport) will extend.",
    ],
  },
  {
    date: "July 2, 2026",
    title: "Weather, stairs, drop shadows — and the HD-2D overhaul is complete",
    summary:
      "Phase 2 of the Atlas HD overhaul wraps up: GPU weather particles fall inside the 3D scene, stairs tiles become real ramps, characters get soft drop shadows, and the renderer is tuned to hold 60 fps at 1080p with every effect enabled.",
    items: [
      "New 'Weather particles' setting in Map Properties: Rain, Snow, or floating Ambient motes, rendered inside the HD-2D scene (they fall behind buildings and in front of the ground, not as a flat overlay).",
      "New 'Soft character drop shadows' toggle: a gentle blob grounds every character even without sun shadows.",
      "Stairs tiles now render as real sloped ramps between terrain heights in HD-2D.",
      "Performance: chunk-level view culling plus a CI-enforced frame budget — the sample map with every feature on (shadows, water, materials, rain, day/night, full post stack) holds 60 fps at 1080p on ordinary hardware.",
      "The Whispering Cave in the sample project is now an HD-2D showcase: point-light shadows off the rock formations, glowing lava and crystal, dust motes, night color grade.",
      "The old pre-three.js renderer has been retired (?renderer=classic no longer switches); two driver-strict shader bugs found on real GPUs (water at dusk, weather particles) were fixed on the way out.",
    ],
  },
  {
    date: "July 2, 2026",
    title: "Cinematic post stack and a day/night cycle",
    summary:
      "HD-2D maps gain a film-grade finishing stack — ACES tone mapping, color grades, vignette, ambient occlusion, FXAA — plus a real day/night cycle where the sun arcs across the sky, shadows stretch and fade, and windows light up after dark.",
    items: [
      "New Map Properties toggles: ACES filmic tone mapping, FXAA anti-aliasing, SSAO ambient occlusion, vignette, and a color-grade preset (Warm, Cool, Night, Sepia, Noir) — all per map, combinable with bloom/depth-of-field/fog.",
      "New 'Day/night cycle' toggle: the map's lighting follows an in-game clock — golden dawns and dusks, blue moonlit nights, the sun (and its shadows) sweeping east to west, and emissive windows/torches igniting at night with Auto materials.",
      "Set each map's 'Time of day on entry', and drive the clock from scripts/plugins with game.setTimeOfDay(hours) / game.getTimeOfDay(); the clock is saved with the game.",
      "All effects render in the editor's HD-2D preview and in exported games.",
    ],
  },
  {
    date: "July 2, 2026",
    title: "Living water and auto materials for HD-2D maps",
    summary:
      "Ponds, rivers, and swamps come alive with animated waves, real reflections, and shore foam — and a new auto-material system gives tiles light-reactive relief, specular sparkle, and windows that glow at night.",
    items: [
      "New 'Water surface' toggle in Map Properties: water/deep-water/swamp tiles get an animated surface with planar reflections (characters and terrain mirror in the water), refraction ripples, sun glints, and foam along shores.",
      "New 'Auto materials' toggle: normal maps are auto-generated from every tile's artwork so point lights reveal relief; wet/icy/crystal tiles get specular highlights; windows, torches, lava, and crystals glow as ambient light drops (they ignite automatically with the upcoming day/night cycle).",
      "Both effects are per-map, off by default, and cost nothing when disabled.",
      "Works in the editor's live HD-2D preview and in exported games.",
    ],
  },
  {
    date: "July 2, 2026",
    title: "Point lights now cast shadows on HD-2D maps",
    summary:
      "Torches, lamps, and any other point light can now cast real-time shadows: walls block lamplight and characters throw flickering shadows away from nearby flames.",
    items: [
      "New 'Point-light shadows' toggle in Map Properties (HD-2D section); off by default, existing maps are unchanged.",
      "The 4 lights nearest the camera cast omnidirectional soft shadows (raised terrain, overhead tiles, and characters all occlude).",
      "Advanced: map.hd2d.pointShadows accepts a 0–1 strength for partially-soft occlusion instead of full darkness.",
      "Works in the editor's live HD-2D preview and in exported games.",
    ],
  },
  {
    date: "July 1, 2026",
    title: "Real-time sun shadows for HD-2D maps",
    summary:
      "HD-2D maps can now cast real-time shadows: terrain blocks, overhead tiles, and characters all cast and receive soft sun shadows — the first new rendering capability unlocked by the three.js port.",
    items: [
      "New 'Sun shadows' toggle in Map Properties (HD-2D section); off by default, so existing maps look exactly as before.",
      "Characters cast soft moving drop shadows; buildings, cliffs, and trees shade the ground realistically (3×3 PCF soft edges).",
      "Advanced: map.hd2d.shadows accepts a 0–1 strength, and map.hd2d.sun { azimuth, elevation } aims the sun (defaults: NE sky, 55° up) — groundwork for the upcoming day/night cycle.",
      "Shadows render in the editor's live HD-2D preview too.",
    ],
  },
  {
    date: "July 1, 2026",
    title: "Atlas HD Phase 2 begins — HD-2D renderer now runs on three.js",
    summary:
      "The HD-2D renderer has been ported to the three.js engine with strict visual parity — games look identical (golden-image tests prove it), and the new scene graph is the foundation for upcoming real-time shadows, water, weather, and richer lighting.",
    items: [
      "HD-2D maps and the editor's live HD-2D preview now render through three.js by default; visuals, per-map settings (tilt, bloom, depth of field, fog, lights, ambient), and performance are unchanged.",
      "Temporary escape hatch: add ?renderer=classic to the player URL to run the previous raw-WebGL2 renderer until the parity sign-off retires it.",
      "New golden-image tests pin the bloom / depth-of-field / fog post-processing stack so both renderers provably match.",
    ],
  },
  {
    date: "July 1, 2026",
    title: "Standalone Export Fix",
    summary:
      "Exported games (Standalone HTML and Windows EXE) work again — a long-standing packaging gap made every exported game crash on startup before showing the title screen.",
    items: [
      "Exports now include the quest runtime, quest journal view, and input system the engine requires at startup; exported games boot to the title screen and play normally.",
      "An automated export smoke test now boots a freshly exported game on every change, so exports can't silently break again.",
    ],
  },
  {
    date: "July 1, 2026",
    title: "Atlas HD Phase 0 — Stability & Foundations",
    summary:
      "First phase of the Atlas HD overhaul: several crash fixes players could hit in normal use, versioned project files, and a modern engine-development toolchain (using and playing RPGAtlas still needs no install).",
    items: [
      "Fixed a battle crash when a troop contained a deleted enemy before a surviving one — attacks and enemy AI now target correctly.",
      "Deleting a map now reassigns the game's starting map if needed and lists any events whose Transfer Player commands still point at the deleted map.",
      "Continue and Load no longer crash on saves that reference a deleted map — the game falls back to an existing map and keeps the player inside its bounds.",
      "In-game saving now shows 'Could not save — storage is full or unavailable.' instead of freezing the event that opened the save menu.",
      "HD-2D now survives a lost graphics context: the game falls back to classic 2D rendering and automatically rebuilds and resumes HD-2D when the browser restores the GPU.",
      "Alt-tabbing or losing window focus while holding a key no longer leaves the player walking on their own.",
      "Project files now carry a formatVersion with a proper migration registry, protecting projects opened across engine versions (newer projects are left untouched by older engines).",
      "New contributor toolchain: Vite dev server, TypeScript, ESLint, Vitest, Playwright smoke and golden-image render tests, and CI — see the README's 'Developing the engine' section. Exports and the zero-install workflow are unchanged.",
    ],
  },
  {
    date: "June 29, 2026",
    title: "Plugin Metadata Foundation",
    summary: "Plugins now have formal metadata fields, clearer validation, and a more flexible Plugin Manager layout.",
    items: [
      "Plugin Manager now exposes plugin ID, version, author, description, and dependency fields above the code editor.",
      "The Plugin Manager window and plugin list divider can now be resized.",
      "Bundled plugins now carry metadata, and older projects are migrated with safe defaults for custom plugins.",
      "Playtests now record plugin load status in window.AtlasPluginStatus and skip duplicate or missing-dependency plugins with console warnings.",
    ],
  },
  {
    date: "June 28, 2026",
    title: "Project Export Save As",
    summary: "Export Project As File now opens a Save As destination picker when the editor is running in a capable desktop browser or desktop app.",
    items: [
      "File -> Export Project As File opens a native Save As picker so the project file can be named and saved to a chosen folder.",
      "Browsers without the save-picker API still fall back to the standard .json download.",
    ],
  },
  {
    date: "June 28, 2026",
    title: "Action Combat Chase Spacing",
    summary: "Chasing action-combat enemies now avoid stacking on each other unless their event page has Through enabled.",
    items: [
      "Enemy chase AI now treats another same-priority event's current tile or reserved movement destination as blocked.",
      "Turning on Through for an event still allows that chaser to overlap other events when the project needs pass-through behavior.",
    ],
  },
  {
    date: "June 28, 2026",
    title: "Playtest and Event Marker Sync",
    summary: "Editor event markers now stay visible while painting, and browser playtests launch from a fresh player URL.",
    items: [
      "Events remain visible as faint map pins outside Event mode, so they no longer look deleted when switching back to tile painting.",
      "The Playtest command now opens browser playtests with a cache-busting play.html URL while still saving the current project first.",
    ],
  },
  {
    date: "June 28, 2026",
    title: "Action Combat AI Picker",
    summary: "Action Combat events now expose enemy AI directly and the default Attack binding includes F again.",
    items: [
      "The Action Combat section now has an Enemy AI picker with None and Chase player options.",
      "Existing random touch-damage enemies keep their chase behavior through migration, but new enemies choose it explicitly.",
      "The default Attack action now responds to F as well as J unless the project has a custom attack binding.",
    ],
  },
  {
    date: "June 28, 2026",
    title: "HD-2D Toggle Respects Map Properties",
    summary: "Maps now return to the flat 2D renderer when HD-2D is switched off in Map Properties.",
    items: [
      "The Map Properties Enabled checkbox now controls the runtime renderer even when camera tilt, ambient light, fog, bloom, point lights, or saved map lights remain configured.",
      "Older projects that had HD-2D settings before the explicit toggle still opt into HD-2D until the map is saved with the checkbox off.",
    ],
  },
  {
    date: "June 28, 2026",
    title: "Action Combat Follow-Up",
    summary: "Map action combat now reliably hits the adjacent tile and gives touch-damage enemies a simple way to pressure the player.",
    items: [
      "Sword swings now check the tile in front of the player as well as the visual slash collider, so adjacent enemies are hit and knocked back reliably.",
      "Touch damage now works as an adjacent melee strike for action-combat enemies instead of requiring an impossible same-tile overlap.",
      "Random-moving action-combat enemies with Touch damage now chase nearby players before resuming random wandering.",
    ],
  },
  {
    date: "June 28, 2026",
    title: "True 3D HD-2D Rendering",
    summary: "HD-2D now renders through a real perspective camera again, so the Camera tilt control actually tilts the view. The PIXI dependency was removed in favor of a dependency-free WebGL renderer.",
    items: [
      "Camera tilt (25–89 degrees) leans the camera back through a genuine 3D perspective: raised blocks reveal their walls and the world foreshortens, instead of the slider doing nothing.",
      "Restored the full HD-2D feature set on the 3D path — height-extruded blocks with shaded cliff faces, billboard characters that stand at their elevation, 3D point lights with ambient, plus bloom, depth of field, and distance fog.",
      "Removed the bundled PIXI library; the renderer is now raw WebGL2 with no third-party dependency and a smaller download.",
      "The in-editor HD-2D Preview and exported games use the same renderer, so what you see while editing matches the game.",
    ],
  },
  {
    date: "June 22, 2026",
    title: "Live HD-2D Editor Preview",
    summary: "The HD-2D Preview now uses the current PIXI renderer directly and stays synchronized with map edits.",
    items: [
      "Game -> HD-2D Preview opens a working draggable preview panel again, including elevation, map characters, ambient lighting, event lights, and map lights.",
      "Blocked and elevated tiles cast bounded point-light shadows in both the preview and game runtime.",
      "The Map Properties Point lights toggle now consistently controls event and map lights during playtests and previews.",
      "Closing and reopening the preview reuses its renderer safely without accumulating per-frame lighting graphics.",
    ],
  },
  {
    date: "June 19, 2026",
    title: "HD-2D Height Extrusion",
    summary: "Elevation painted with the map editor's Height tool now renders as raised blocks with shaded cliff faces in the HD-2D view, instead of being ignored.",
    items: [
      "Tiles with a non-zero height paint as raised platforms — the tile's own art lifts into a top, with a shaded south-facing wall showing the exposed step over lower terrain.",
      "Taller terrain correctly hides what stands behind it, and characters pass in front of or behind elevation based on where their feet are.",
      "Block height scales with the painted 0–9 value (about a third of a tile per step), so stepped ridges, plateaus, and pillars read as real depth.",
      "Replaces the previous placeholder that simply nudged the overhead layer up by a few pixels and otherwise discarded the height layer at render time.",
    ],
  },
  {
    date: "June 19, 2026",
    title: "Fixed Message Windows in Exported Games",
    summary: "Standalone HTML/EXE exports now load the message system correctly, so Show Text boxes and other dialog work in exported games.",
    items: [
      "The standalone export now ships runtime/messages.js as a regular script (matching the editor and playtest), instead of an unused import map that left createMessageSystem undefined.",
      "Added a continuous-integration test workflow and an npm test script so the full test suite runs automatically on every change.",
    ],
  },
  {
    date: "June 18, 2026",
    title: "Reusable Common Events",
    summary: "The Database now includes Common Events for reusable command sequences, explicit calls, and switch-controlled automatic processing.",
    items: [
      "Added Database -> Common Events with Name, Trigger, Activation switch, and the full event-command list editor.",
      "Added the Call Common Event command to event content lists and game.callCommonEvent(id) to the Script API.",
      "Common Events support None, Autorun, and Parallel triggers, with optional switch gating for automatic execution.",
      "Recursive common-event calls are safely skipped to prevent an immediate infinite call loop.",
    ],
  },
  {
    date: "June 18, 2026",
    title: "Custom Window Colors",
    summary: "Projects can now set a shared window color for Show Text boxes, menus, and battle information panels from the System tab.",
    items: [
      "Added a Window color picker beside the existing font size and opacity settings in Database -> System.",
      "The selected color is applied to message boxes, speaker-name labels, standard menus, and battle log and party panels.",
      "Existing projects receive the original dark-blue window color automatically, while custom colors persist through saves and exports.",
    ],
  },
  {
    date: "June 18, 2026",
    title: "Remappable Map Attack Prompts",
    summary: "Map action combat and its guidance now consistently use the remappable Attack action instead of assuming the default J key.",
    items: [
      "Map sword attacks are covered by a regression test that verifies a replacement Attack binding works and the old key no longer triggers it.",
      "The Action Combat editor hint now points authors to the remappable Attack action and the \\input[attack] message prompt.",
      "Action Combat and message text-code documentation now show input-aware attack instructions for keyboard and gamepad players.",
    ],
  },
  {
    date: "June 17, 2026",
    title: "Options: Audio Mixer & Game Settings",
    summary: "The in-game Options menu is now a full settings screen with separate volume sliders and gameplay/accessibility toggles.",
    items: [
      "Independent Master, Music, and Sound Effects volume sliders replace the old single Music on/off toggle.",
      "New Text Speed setting (Slow / Normal / Fast / Instant) controls how quickly message text reveals.",
      "New Dash setting: Hold to run, Toggle to latch running on/off, or Always On.",
      "New Screen Shake setting (Off / Reduced / Full) scales combat and event camera shake.",
      "Adjust any option with the mouse (click the arrows, or click along a volume bar), keyboard, or gamepad; settings persist per game.",
    ],
  },
  {
    date: "June 16, 2026",
    title: "Quest Editor Validation Warnings",
    summary: "The Quests database tab now warns authors about broken quest references and other common setup mistakes while editing.",
    items: [
      "Quest warnings now flag missing next quests, duplicate follow-up links, and self-referencing quest chains.",
      "Objective warnings catch missing enemies, missing fetch items, and invalid turn-in map or event targets.",
      "Requirement and failure warnings catch missing referenced quests, troops, enemies, and quest lock/unlock targets.",
    ],
  },
   {
     date: "June 17, 2026",
     title: "Gamepad Support & Remappable Controls",
     summary: "Full gamepad support with a unified keyboard/gamepad input layer, in-game and in-editor rebinding, and input-prompt glyphs you can drop into messages.",
     items: [
       "Play with a gamepad: movement, Confirm/Cancel, dash, and attack map to the W3C Standard Gamepad, including left-stick movement with a configurable stick deadzone.",
       "In-game Options -> Controls lets players rebind keyboard and gamepad inputs, with conflict detection and a guard that stops Confirm/Cancel from being left unbound.",
       "The in-game Controls menu now shows the same procedural glyphs as the editor, auto-skinned to the controller in your hands, instead of plain text labels.",
       "New dedicated \"Controls\" tab in the editor sets the default key/gamepad bindings a new player starts with, shown as button/key glyphs (no more console snippet).",
       "Gamepad glyphs auto-detect the player's controller and relabel for Xbox (A/B/X/Y), PlayStation (Cross/Circle/Square/Triangle), and Nintendo Switch (B/A/Y/X); the editor Controls tab has a per-brand preview.",
       "Distinct procedural icons for the D-Pad, analog stick, and stick-clicks (L3/R3), so on-screen directions no longer all look the same.",
       "New \\input[action] message code shows the glyph for a bound control (e.g. \"Press \\input[ok] to continue\"), matching keyboard or gamepad to the device in use when the message opens.",
       "Show Text and Show Choices now include a built-in \"Text codes\" reference, so you can recall every code (including \\input[...]) without leaving the message editor.",
       "Input-prompt glyphs are generated procedurally, so they need no extra art and carry into standalone exports automatically.",
     ],
   },
   {
     date: "June 16, 2026",
     title: "Map Action Combat",
     summary: "Events can now become Zelda-style map enemies that take sword damage, flash, knock back, and update kill quests on defeat.",
     items: [
       "Added an Action Combat section to event pages for enabling map enemies, choosing an enemy, and tuning HP, touch damage, knockback, invulnerability frames, and defeat self-switches.",
       "Press J during map play to swing the player's sword with a directional hit collider.",
       "Sword hits damage each enemy once per swing, show slash and damage feedback, and apply tile knockback when space is available.",
       "Defeated action-combat enemies erase or flip their configured self-switch and count toward matching Kill quest objectives.",
     ],
   },
   {
     date: "June 15, 2026",
     title: "Abandoned Quest Tracking",
     summary: "The Journal now separates abandoned quests from failed ones so players can review dropped quests independently.",
     items: [
       "Added an Abandoned Quests tab to the Journal.",
       "Player-abandoned quests now use their own abandoned state instead of being mixed into Failed Quests.",
       "Quest status pickers now include abandoned for page conditions and quest prerequisites.",
     ],
   },
   {
     date: "June 15, 2026",
     title: "Split-Panel Quest Journal",
     summary: "The in-game Journal now opens as a full-size split panel with quest browsing on the left and live details on the right.",
     items: [
       "Replaced the old Journal popup flow with a dedicated full-screen-style panel.",
       "Browse Active, Completed, and Failed quests from tabs across the top of the Journal.",
       "See the selected quest's title, description, objectives, and failure outcome in a persistent detail pane.",
       "Opening the Journal now hides the party panel so the quest screen has room to breathe.",
     ],
   },
   {
     date: "June 15, 2026",
     title: "Built-In Quest System",
     summary: "Added a built-in quest framework with editor tools, runtime tracking, objective progress, branching outcomes, and an in-game Journal.",
     items: [
       "New Database -> Quests tab for creating and editing quests, objectives, rewards, prerequisites, failure rules, and follow-up quest chains.",
       "Added Event, Kill, and Fetch objectives with progress tracking, optional fetch item turn-in consumption, and objective-aware event page conditions.",
       "New event commands: Start Quest, Complete Quest, Fail Quest, Advance Quest Objective, and Set Quest Objective Progress.",
       "Added an in-game Journal with Active, Completed, and Failed quest lists, objective progress display, outcome text, and optional quest abandonment.",
       "Quest rewards now support XP, gold, and items, with save/load support, restart/abandon policies, branching failures, and automatic follow-up quest unlocking.",
     ],
   },
  {
    date: "June 14, 2026",
    title: "Event editor: 3-pane layout + live command inspector",
    summary:
      "Reorganized the event editor into a three-pane workspace and added an inline inspector that edits the selected command without opening a dialog.",
    items: [
      "Event editor now uses a 3-pane layout: Conditions, Appearance, and Behaviour on the left; the command list in the center; and a command inspector on the right.",
      "The Conditions section shows an \"N active\" badge when page conditions are set.",
      "Single-click a Show Text command to edit its speaker, face, and message live in the right-hand inspector; double-click any command to open the full editor dialog as before.",
      "Command list is easier to scan with alternating row shading and a running command count next to the \"Commands\" heading.",
      "Event name and page tabs moved into a single header bar; the map position now sits in the footer beside OK / Cancel.",
    ],
  },
  {
    date: "June 14, 2026",
    title: "Lighting polish: smoother lights, shadows disabled",
    summary:
      "Improve radial light visuals and temporarily disable shadow generation while debugging.",
    items: [
      "Smoothed radial gradient for more natural light falloff (less burnt centers).",
      "Removed the ambient overlay sprite in favor of a single ambient background color.",
      "Temporarily disabled per-tile shadow generation to prevent visual artifacts.",
      "Fixed PIXI v8 compatibility: string blend modes and linear scaleMode usage.",
      "Credits: Kiro (Dirgefall Studio) — PIXI integration and lighting polish",
    ],
  },
  {
    date: "June 14, 2026",
    title: "PIXI v8 HD-2D Lighting System",
    summary:
      "Replaced basic circle-based light rendering with a GPU-efficient radial gradient light map for PIXI v8.",
    items: [
      "Lights now use radial gradient sprites with smooth falloff instead of hard-edged circles.",
      "Ambient darkness overlay darkens unlit areas; lights pierce through via ADD blend mode.",
      "Fixed TILE size mismatch (32 to 48) for correct sprite and light positioning.",
      "Camera zoom is now applied to the PIXI scene container.",
      "Light sprites are pooled and reused each frame (zero GC pressure).",
      "Editor GLRender alias added for HD-2D preview compatibility.",
      "Credits: Kiro (Dirgefall Studio) — PIXI integration and lighting polish",
    ],
  },
  {
    date: "June 14, 2026",
    title: "Desktop App (Tauri)",
    summary: "RPGAtlas can now be packaged as a lightweight cross-platform desktop application using the system WebView, alongside the existing local-server build.",
    items: [
      "Added a Tauri wrapper (src-tauri/) that runs the editor in a native window on Windows, macOS, and Linux.",
      "RPGAtlas-Desktop.exe opens the editor directly in the desktop app; the original RPGAtlas.exe still opens it in your browser.",
      "Playtest opens in its own dedicated desktop window instead of a browser tab.",
      "Project export uses a native Save dialog when running as a desktop app.",
      "Build with: npm install, then npm run dev (live) or npm run build (installer). Requires the Rust toolchain.",
    ],
  },
  {
    date: "June 14, 2026",
    title: "Name & Manage Event Pages",
    summary: "Name an event's pages and reorder, duplicate, or jump between them by drag, right-click menu, or number keys.",
    items: [
      "Name a page: double-click its tab (or right-click → Rename) to label it, e.g. “Greeting” instead of “Page 3”. Clear the name to return to the default.",
      "Drag a page tab left or right to reorder it.",
      "Right-click a page tab for Add page, Rename, Move, Copy, Paste, and Delete.",
      "Copy a page and paste it — within an event or into another event — as a full duplicate.",
      "Press 1–9 to jump straight to that page.",
    ],
  },
  {
    date: "June 14, 2026",
    title: "Undo, Redo & Delete-Key for Event Commands",
    summary: "The event editor gains its own undo/redo and Delete-key shortcuts — conveniences RPG Maker never offered inside event editing.",
    items: [
      "Undo and redo adding, editing, deleting, moving, copy/cut/paste, and drag-reordering of commands, including multi-selected blocks and commands nested inside If/Choices branches.",
      "Ctrl+Z undoes; Ctrl+Y or Ctrl+Shift+Z redoes — anywhere in the event editor, not only when the list is focused.",
      "Each event page keeps its own command history, so undo never disturbs another page or your page condition/appearance settings.",
      "Press Delete to remove the selected command(s) from the Commands list — and Ctrl+Z brings them back.",
      "Press Delete to remove the highlighted page, or use the − button; pages that still hold commands ask to confirm first.",
      "Command history lasts while the event editor is open; clicking OK still commits the whole event as a single undo step on the map.",
    ],
  },
  {
    date: "June 14, 2026",
    title: "Multilingual Editor Interface",
    summary: "Added a persistent interface-language module so creators can use the editor chrome in English, Spanish, French, or German.",
    items: [
      "Added Help → Interface Language for switching languages without reloading the editor.",
      "Translated the main menus, toolbar labels, map sidebar, status text, and common dialog controls.",
      "Language selection follows the browser by default, is saved locally, and never changes project-authored names or content.",
    ],
  },
  {
    date: "June 13, 2026",
    title: "Smoother Movement",
    summary: "Reworked the play-test movement loop so walking is fluid and runs at a consistent speed on every display.",
    items: [
      "Removed the brief pause that occurred at each tile during grid movement, for both the player and NPCs.",
      "Game logic now runs on a fixed timestep, so movement speed is identical on 60 Hz, 120 Hz, and high-refresh screens (no more fast-forward on fast monitors).",
      "Added frame interpolation so motion stays smooth on high-refresh displays.",
      "Event 'Wait' and camera-zoom timing is now frame-rate independent, matching real time even when the frame rate dips.",
    ],
  },
  {
    date: "June 13, 2026",
    title: "Select Multiple Event Commands",
    summary: "Shift+click a range of commands in the event editor and copy, cut, paste, delete, move, or drag them as one block.",
    items: [
      "Click a command, then Shift+click another to select the whole run between them.",
      "Copy/Cut/Paste/Delete and the ↑/↓ buttons act on the entire selection at once.",
      "Drag a selected block to a new spot, including into another branch.",
      "Selection stays within one branch level; selecting across an If/Choices carries the whole block along.",
    ],
  },
  {
    date: "June 13, 2026",
    title: "Copy & Paste Event Commands",
    summary: "Copy, cut, and paste commands in the event editor — within an event or from one event to another.",
    items: [
      "Select a command and use Ctrl+C / Ctrl+X / Ctrl+V (or the Copy/Cut/Paste buttons) in the Commands list.",
      "Paste works across events, so you can copy a command in one event and paste it into another.",
      "Container commands (If / Choices) copy with everything nested inside them.",
      "Right-click a command for a menu with all the list actions (add, edit, cut, copy, paste, move, delete).",
    ],
  },
  {
    date: "June 13, 2026",
    title: "Drag-to-Reorder Event Commands",
    summary: "Reorder commands in the event editor by dragging them, not just the ↑/↓ buttons.",
    items: [
      "Click and drag a command in the Commands list to move it anywhere in the event.",
      "Drag commands into or out of If/Choices branches, not just within a single list.",
      "A drop line shows where the command will land; the ↑/↓ buttons still work too, and now keep the command selected so you can tap them repeatedly.",
    ],
  },
  {
    date: "June 13, 2026",
    title: "Cinematic and Control Event Command Expansion",
    summary: "Added new visual effects commands and advanced branching controls to map events.",
    items: [
      "Shake Screen - shakes the game viewport horizontally and vertically in both 2D and HD-2D modes.",
      "Flash Screen - overlays a fading color overlay for thunder strikes, hit impacts, or magical bursts.",
      "Change Weather - triggers map weather changes visually without requiring JavaScript Script blocks.",
      "Actor Conditional Branch - checks party membership and specific weapon/armor equipment in event branches.",
    ],
  },
  {
    date: "June 13, 2026",
    title: "Faster Event Command Navigation",
    summary: "Increased the Add Command menu from 12 to 24 buttons per page and added direct numbered page tabs.",
    items: [
      "Each Event Command page now displays up to 24 buttons.",
      "Page tabs appear above the command grid for one-click access without cycling through pages.",
      "Saved custom command buttons and +Add New remain at the end of the picker.",
    ],
  },
  {
    date: "June 13, 2026",
    title: "Patch Notes",
    summary: "Added an easily digestible Patch Notes menu under Help so players and creators can review feature updates.",
    items: [
      "Patch notes are shown newest-first and older entries remain available by scrolling.",
      "Added a project instruction requiring future AI-assisted features and major changes to include a short patch note.",
    ],
  },
  {
    date: "June 13, 2026",
    title: "Event Command Expansion",
    summary: "Expanded Event Commands into multiple pages with 12 buttons per page and the ability to add reusable event buttons on demand.",
    items: [
      "Camera Zoom - zoom the player camera in or out immediately or over time.",
      "+Add New - create project-saved JavaScript command buttons for reusable event flow and scene-management tasks.",
      "Saved command buttons can be inserted with one click, or edited and deleted with right-click.",
    ],
  },
];
