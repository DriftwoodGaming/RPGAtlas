/* RPGAtlas — scripts/build-atlas-quest.mjs
   Builds the sample game, Atlas_Quest.json, made only from art and sound that
   ships with the app and from pieces on the Studio's own shelf:
     chapter one, "The Light of Driftwood Shore", is in this file;
     chapter two, "The Silent Bell" (a boat and a sea to sail it on), is in
     scripts/atlas-quest-chapter-two.mjs.

       node scripts/build-atlas-quest.mjs

   Same input, same output: running it again changes nothing. It keeps the
   database (classes, skills, items…) that is already in Atlas_Quest.json and
   rewrites the maps, events, quests and the few entries the story adds.
   tests-unit/atlas-quest.test.ts walks every map to prove the game can be
   finished. The older five-map sample lives on as a test fixture in
   tests-e2e/fixtures/atlas-quest.json.
   GPL-3.0-or-later (see LICENSE). */

import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { TILES, T, copy, DOWN, LEFT, RIGHT, UP, MapMaker, when, page, gone, step, FIT, say, tell, se, wait, sw, self, go, give, gold, ask, iff, on, flash, shake, balloon, steps, fight, savePoint, chest, sign, lever as pulled, barrier, VOICES, DOOR, UNLIT, dark, creature, stock, icon, read, root, print, numberTiles } from "./sample-kit.mjs";
import { chapterTwo } from "./atlas-quest-chapter-two.mjs";

const file = join(root, "Atlas_Quest.json");
const project = JSON.parse(read("Atlas_Quest.json"));

// ------------------------------- the stock database -------------------------------
// Skills, states, animations, classes, weapons and armor are the ones every new project starts with:
// each class learns from level 1 to 99 and is given traits along the way.
for (const list of ["skills", "states", "animations", "classes", "weapons", "armors"]) project[list] = stock[list];
Object.assign(project.system.types, { weaponTypes: stock.system.types.weaponTypes, armorTypes: stock.system.types.armorTypes });
Object.assign(project.meta, { animLibrary: stock.meta.animLibrary, stateLibrary: stock.meta.stateLibrary });
const gearNamed = (list, name) => project[list].find((x) => x.name === name).id;
// ------------------------------- story numbers -------------------------------
const S = { intro: 1, runes: 2, flames: 3, crystal: 4, gloom: 5, lit: 6, cat: 7, wolves: 8, ending: 9, curtain: 10, boat: 11, marnie: 12, tide: 13, grotto: 14, tongue: 15, ready: 16, calm: 17 };
const V = { runes: 1, levers: 2, lanterns: 3, silk: 4 };
const Q = { light: 1, tonic: 2, wolves: 3, cat: 4, bell: 5, jelly: 6, soup: 7 };
const M = { village: 1, inn: 2, cottage: 3, woods: 4, cave: 5, shore: 6, dawn: 7, lesson: 8, ground: 9, stairwell: 10, loft: 11, top: 12, topDawn: 13, sea: 14, bell: 15, gull: 16, grotto: 17, palm: 18 };
const ITEM = { potion: 1, hiPotion: 2, ether: 3, tonic: 5, apple: 6, megaEther: 7, life: 8, crystal: 9, silk: 10, tongue: 11, clam: 12 };
const TROOP = { slimes: 1, bats: 2, ghosts: 4, wasps: 5, wolf: 12, caps: 13, shards: 14, guardian: 15, gloom: 16, slime: 17, imps: 18, crabs: 19, twoBats: 20, wisp: 21, wisps: 22, shade: 23, jelly: 24, jellies: 25, snappers: 26, sailors: 27, serpent: 28, spirits: 29, barnacle: 30, inky: 31 };

// Everyone has a sound of their own while their words appear.
const small = (voicePitch) => ({ voice: "talk_small", voicePitch }), deep = (voicePitch) => ({ voice: "talk_deep", voicePitch }), old = (voicePitch) => ({ voice: "talk_old", voicePitch }), soft = (voicePitch) => ({ voicePitch });
Object.assign(VOICES, {
  "": { voice: "talk_type", voiceVary: 6 },
  Mira: { voicePitch: 128, voiceVary: 18 }, Bren: soft(86), Lark: { voicePitch: 112, voiceVary: 26 },
  "Elder Rowan": old(88), "Keeper Isolde": old(120), "Grandpa Finn": old(80), "Grandma Wren": old(124), "Old Salt": old(70), "Old Fisherman": old(76),
  Dot: small(96), Nell: small(108), Pip: small(88), Olly: deep(104), "Captain Jory": deep(94), "Guard Tam": deep(116), Marnie: deep(128),
  Barnaby: soft(80), "Hunter Vale": soft(94), Fenn: soft(90), Odell: soft(76), Kell: soft(84), Slip: soft(106),
  Marlow: deep(98), Pearl: soft(102), Poppy: soft(134), Tilda: soft(118), Hake: soft(110), Coral: soft(124), Lani: soft(130), Sorrel: { voicePitch: 116, voiceVary: 4 },
  "Stone Guardian": { voice: "talk_monster", voicePitch: 66, voiceVary: 6 }, "The Gloom": { voice: "talk_monster", voicePitch: 84, voiceVary: 30 }, "Old Barnacle": { voice: "talk_bubble", voicePitch: 58, voiceVary: 24 },
});

// ============================== 1. Meridian Village ==============================
function village() {
  const m = new MapMaker(M.village, "Meridian Village", 40, 32, "grass", {
    music: "ost:morning-at-millbrook", ambience: [{ key: "builtin:forest", vol: 0.35 }],
  }).look("morning", { tilt: 35, bloom: 0.35, materials: true, ssao: 0.45, pointShadows: 0.5, vignette: 0.25, weather: "motes" });
  m.blob("clover", 9, 13, 6, 4).blob("meadow", 30, 14, 6, 4).blob("flowers", 26, 27, 5, 3).blob("meadow", 12, 27, 4, 3).blob("tallgrass", 35, 24, 3, 4);

  // Roads: north to the woods, a square in the middle, a lane to each door.
  m.road("cobblestone", [[19, 0], [19, 30]], 2);
  m.road("path", [[7, 9], [7, 11]], 2).road("path", [[7, 11], [18, 11]], 1).road("path", [[17, 11], [17, 13]], 1);
  m.road("path", [[31, 9], [31, 16]], 2).road("path", [[26, 16], [31, 16]], 2);
  m.road("path", [[5, 18], [14, 18]], 2);
  m.road("path", [[26, 19], [33, 19]], 1).road("path", [[33, 19], [33, 21]], 1);
  m.ground("plaza", 14, 13, 12, 8).keep(14, 13, 12, 8);

  // Homes.
  m.put("house-family", 5, 4);
  m.event("Elder's door", 7, 7, page("", [se("knock"), tell("Nobody answers. Elder Rowan is out in the square.")], { trigger: "touch", priority: "below", through: true }));
  m.put("inn", 28, 4);
  m.event("Inn door", 31, 7, page("", [se("door"), go(M.inn, 9, 12, UP)], { trigger: "touch", priority: "below", through: true }));
  m.put("house-small", 4, 14);
  m.event("Cottage door", 5, 16, page("", [se("door"), go(M.cottage, 9, 12, UP)], { trigger: "touch", priority: "below", through: true }));
  m.put("church", 13, 2);
  for (const x of [14, 15]) m.event("Chapel door", x, 9, page("", [tell("It is quiet inside. Bren must be out for a walk.")], { trigger: "touch", priority: "below", through: true }));

  // The windmill on its hill.
  m.block("grass", "cliff", 32, 22, 6, 7, 1).ramp("stairs", "stonefloor", "wall_stone", 33, 20, 2, 2, 1, DOWN);
  m.put("windmill-house", 34, 23, { z: 1 });
  chest(m, 37, 27, give(ITEM.potion, 2));

  // The square.
  m.prop("fountain", 19, 16);
  m.props("lamp_post", [14, 13, UNLIT], [25, 13, UNLIT], [14, 20, UNLIT], [25, 20, UNLIT]);
  m.put("lantern-pair", 16, 12, { change: dark });
  m.prop("market_stall", 21, 13).prop("crate_apples", 23, 13).prop("stall_bread", 15, 14).prop("barrel", 24, 14);
  m.prop("notice_board", 17, 13).props("bench_wood", [15, 19], [23, 19]);
  m.props("bush_rose", [18, 17], [21, 17]);
  m.event("Notice Board", 17, 13, page("", [tell("\\c[2]VILLAGE NEWS\\c[0]", "The lighthouse at Driftwood Shore is still dark.", "Boats are asked to stay in harbour."),
    tell("Lost: one ginger cat. Answers to Biscuit.", "Or to the sound of a biscuit tin.")]));

  // The pond, with a little pier.
  m.blob("beach", 8, 25, 6.5, 5, "grass").blob("water", 8, 25, 5, 3.6);
  m.ground("water", 5, 23, 6, 4);
  m.block("woodfloor", "wall_log", 11, 24, 3, 1, 0.5).block("woodfloor", "wall_log", 9, 24, 2, 1, 0.5);
  m.ground("beach", 13, 23, 2, 3).road("path", [[14, 24], [18, 24]], 1);
  m.props("cattails", [3, 22], [4, 28], [12, 27]).prop("rowboat", 6, 26);
  m.event("Angler", 9, 24, page("villager_m", [say("Fenn", "Fish bite better when the lighthouse is lit.", "They like to see what they're eating.")], { dir: LEFT }));

  // The farm.
  m.put("bed-crops", 24, 23).put("bed-tilled", 24, 26).prop("scarecrow", 28, 24).props("pumpkin", [28, 27], [29, 26]).prop("hay_roll", 29, 28);
  m.event("Hen", 23, 25, page("chicken", [se("chirp"), tell("Cluck.")], { move: "random", stay: 2 }));
  m.event("Farmer", 23, 28, page("farmer", [say("Odell", "Big pumpkins this year. Small carrots.", "The rabbits and I have an understanding.")]));

  // ---- people ----
  const R = "Elder Rowan";
  m.event("Opening", 0, 0,
    page("", [
      { t: "access", kind: "menu", enabled: false },
      wait(30),
      { t: "text", ...FIT, name: "", background: 1, position: 1, text: "For a hundred years, one lamp has watched over\n\\c[2]Driftwood Shore\\c[0] and guided every boat home." },
      { t: "text", ...FIT, name: "", background: 1, position: 1, text: "Last night, for the first time,\nthe lighthouse went dark." },
      steps("player", "up", "up", "up"),
      say(R, "\\n[1]! Good, you're awake.", "The lighthouse has lost its crystal, and a fog", "is creeping inland. Nobody dares to sail."),
      say(R, "There is only one place to find another:", "\\c[2]Whispering Cave\\c[0], beyond the woods to the north.", "Bring back a crystal, and we can light the lamp."),
      say("Mira", "Then I'm coming too. You swing the sword,", "I'll bring the fireballs."),
      { t: "party", op: "add", actorId: 2 }, se("levelup"), tell("Mira joined the party!"),
      { t: "questStart", questId: Q.light },
      say(R, "Walk with \\input[up] \\input[down] \\input[left] \\input[right], and hold \\input[dash] to run.", "Press \\input[ok] to talk or look at things,", "and \\input[cancel] to open your menu."),
      say(R, "Speak to people before you set off.", "And ask Bren by the chapel to join you.", "Every party needs a healer."),
      { t: "access", kind: "menu", enabled: true },
      sw(S.intro),
    ], { trigger: "auto", priority: "below", through: true }),
    gone({ switchId: S.intro }));
  m.event(R, 19, 21,
    page("elder", [say(R, "The woods are straight up the north road.")]),
    page("elder", [say(R, "Follow the road north, through the woods.", "Three old \\c[2]rune stones\\c[0] keep the cave shut.", "Touch all three and it will open.")], { cond: { switchId: S.intro }, dir: UP }),
    page("elder", [say(R, "You found a crystal? Wonderful!", "Take it through the cave to the shore.", "The lighthouse stands on the eastern cliff.")], { cond: { switchId: S.crystal }, dir: UP }),
    gone({ switchId: S.lit }),
    page("elder", [say(R, "A boat of your own! Your grandmother would", "have been out of the door before breakfast.")], { cond: { switchId: S.boat }, dir: UP }));
  m.event("Mira", 20, 21, page("heroine", [], {}), gone({ switchId: S.intro }));
  m.event("Bren", 17, 9,
    page("cleric", [
      say("Bren", "Off to Whispering Cave? With no healer?", "That's brave. Or silly. Often it's both."),
      ask(["Come with us!", "Not yet"],
        [{ t: "party", op: "add", actorId: 3 }, se("levelup"), tell("Bren joined the party!", "Bren can \\c[2]Heal\\c[0] in battle and from the menu."), self()],
        [say("Bren", "I'll be right here. I packed sandwiches.")]),
    ]),
    gone({ selfSw: "A" }));
  const wares = [{ kind: "item", id: 1 }, { kind: "item", id: 3 }, { kind: "item", id: 5 }, { kind: "weapon", id: 5 }, { kind: "weapon", id: gearNamed("weapons", "Frying Pan") }, { kind: "armor", id: 5 }, { kind: "armor", id: 6 }];
  m.event("Merchant", 22, 14, page("merchant", [say("Poppy", "Potions, bread and one slightly dented shield!", "Everything an adventurer needs."), { t: "shop", goods: wares }]));
  m.event("Guard", 21, 4,
    page("guard", [say("Guard Tam", "There are slimes in the woods. You can see them", "coming, so walk around them if you're tired."), say("Guard Tam", "Or don't! Each fight makes you stronger.")], { dir: DOWN }),
    page("guard", [say("Guard Tam", "The fog has gone. I can see all the way", "to the hills. I didn't know we had hills!")], { cond: { switchId: S.lit } }));
  m.event("Hunter Vale", 23, 9,
    page("ranger", [say("Hunter Vale", "Two \\c[2]dusk wolves\\c[0] came down with the fog.", "They've made their den past the river,", "right beside a rune stone."),
      ask(["We'll chase them off", "Sounds scary"],
        [{ t: "questStart", questId: Q.wolves }, say("Hunter Vale", "Good. Come and see me when it's done.")],
        [say("Hunter Vale", "It is. Come back if you change your mind.")])]),
    page("ranger", [say("Hunter Vale", "Cross the bridge, then look to the south-east.", "Save your strength for them.")], { cond: { questId: Q.wolves } }),
    page("ranger", [say("Hunter Vale", "Not a howl all morning! Here, you earned this."), { t: "questComplete", questId: Q.wolves }], { cond: { questId: Q.wolves, objectiveQuestId: Q.wolves, objectiveIndex: 0 } }),
    page("ranger", [say("Hunter Vale", "The road is safe again. Good hunting.")], { cond: { questId: Q.wolves, questStatus: "completed" } }));
  m.event("Pip", 11, 19,
    page("kid", [say("Pip", "Have you seen my cat? He's ginger and round", "and his name is Biscuit."), say("Pip", "He chased a glowing bug into the woods", "and he won't come home!"), { t: "questStart", questId: Q.cat }, balloon("this", 6)], { move: "random", stay: 2 }),
    page("kid", [say("Pip", "Biscuit likes shiny things.", "And naps. Mostly naps.")], { cond: { questId: Q.cat }, move: "random", stay: 2 }),
    page("kid", [say("Pip", "BISCUIT! You're back!", "Thank you, thank you, thank you!"), { t: "questComplete", questId: Q.cat }, balloon("this", 4)], { cond: { questId: Q.cat, objectiveQuestId: Q.cat, objectiveIndex: 0 } }),
    page("kid", [say("Pip", "Biscuit says thank you too.", "He says it by sitting on my head.")], { cond: { questId: Q.cat, questStatus: "completed" }, move: "random", stay: 2 }));
  // Everyone who walks to the shore to see the lamp is away from home until the boat sails.
  for (const name of ["Hunter Vale", "Pip"]) {
    const { pages } = m.map.events.find((e) => e.name === name);
    pages.push(gone({ switchId: S.lit }), ...copy(pages).map((p) => ({ ...p, cond: { ...p.cond, switchId: S.boat } })));
  }
  m.event("Biscuit", 10, 20, gone(), page("cat", [se("chirp"), tell("Purrrrr.")], { cond: { questId: Q.cat, questStatus: "completed" }, move: "random", stay: 2 }), gone({ switchId: S.lit }), page("cat", [se("chirp"), tell("Purrrrr.")], { cond: { switchId: S.boat, questId: Q.cat, questStatus: "completed" }, move: "random", stay: 2 }));
  m.event("Grandma Wren", 23, 20, page("grandma", [say("Grandma Wren", "When I was a girl I sailed by that lamp.", "Bring it back, dears. Some of us have boats.")]));
  m.event("Dog", 27, 21, page("dog", [se("chirp"), tell("Woof! It wags its whole body.")], { move: "random", stay: 3 }));
  savePoint(m, 17, 22);
  sign(m, 18, 3, "North: the Whispering Woods", "Watch your step in the fog.");
  for (const x of [19, 20]) m.event("To the woods", x, 0, step([iff(on(S.intro), [go(M.woods, x - 10, 34, UP)])]));

  for (const x of [19, 20]) m.event("South road", x, 31, step([iff(on(S.boat), [go(M.sea, 5, 25, DOWN)],
    [tell("The south road only goes to the sea,", "and nobody is sailing today."), steps("player", "up")])]));
  sign(m, 18, 29, "South: the coast road", "It is a long walk. Bring sandwiches.");

  // Greenery wherever nothing else is.
  m.keep(17, 23, 6, 9).keep(13, 10, 6, 2);
  m.hem(["tree", "oak", "birch", "tree_fruit", "tree"]);
  m.scatter(["bush_flower", "tulips", "daisies", "poppies", "bush", "rock_small", "birch", "oak", "sunflowers", "bluebells"], 3, 3, 34, 26, 0.13, ["grass", "clover", "meadow", "flowers", "tallgrass"]);
  return m.map;
}

// ============================== 2. The inn, 3. Tilda's cottage ==============================
function room(id, name, w, d, floor, wall, hang, more) {
  const m = new MapMaker(id, name, w, d, floor, more).look("cosy", { tilt: 46, water: false });
  const paint = Object.fromEntries(Object.entries(hang).map(([x, key]) => ["s:" + x + ",1", T(key)]));
  m.block(wall, wall, 0, 0, w, 1, 2, { paint });
  m.block(wall, wall, 0, 1, 1, d - 1, 1).block(wall, wall, w - 1, 1, 1, d - 1, 1);
  return m;
}
function inn() {
  const m = room(M.inn, "The Sleepy Lantern", 19, 15, "woodfloor", "wall_plaster", { 1: "wall_lantern", 3: "painting", 5: "window_lit", 8: "wall_shelf", 10: "wall_shelf", 12: "wall_clock", 14: "window_lit", 16: "painting" }, { music: "ost:lanterns-on-market-street" });
  m.block("darkwood", "wall_log", 1, 14, 8, 1, 1).block("darkwood", "wall_log", 10, 14, 8, 1, 1).ground("carpet", 9, 5, 1, 10).ground("parquet", 1, 2, 6, 5).ground("carpet", 13, 2, 5, 3);
  m.prop("fireplace", 3, 1).prop("rug_bear", 3, 3).prop("armchair", 2, 3).prop("armchair", 5, 3).prop("bookshelf", 1, 1).prop("bookcase_tall", 5, 1);
  for (const x of [7, 8, 9, 10, 11]) m.prop("counter", x, 3);
  m.prop("keg_tap", 8, 1).prop("wine_rack", 10, 1).prop("barrel_stack", 11, 1).prop("cupboard", 7, 1).prop("piano", 14, 1).prop("harp", 16, 1);
  m.props("table_round", [4, 8], [4, 11], [14, 8], [14, 11]).props("stool", [3, 8], [5, 8], [3, 11], [5, 11], [13, 8], [15, 8], [13, 11], [15, 11]);
  m.props("potted_palm", [17, 1], [1, 12], [17, 12]).props("floor_lamp", [1, 6], [17, 6]).prop("barrel", 1, 9).prop("barrel_open", 17, 9).prop("crate_bottles", 6, 1).prop("fruit_bowl", 12, 1);
  m.light(3.5, 2, "#ff9a4a", 300).light(4.5, 8, "#ffc87a", 190).light(4.5, 11, "#ffc87a", 190).light(14.5, 8, "#ffc87a", 190).light(14.5, 11, "#ffc87a", 190).light(9.5, 2, "#ffc87a", 240).light(15, 3, "#ffd9a0", 200);
  m.event("Innkeeper", 9, 2, page("innkeeper", []));
  m.event("Counter", 9, 3, page("", innCounter("Marlow", "Welcome to the Sleepy Lantern!", "The door is always open. The hinges are broken.")));
  m.event("Bard", 15, 4, page("bard", [say("Lark", "I'm writing a song about the lighthouse.", "It needs a better ending. No pressure.")]),
    page("bard", [say("Lark", "\"And the lamp was lit, and the boats came home!\"", "See? Much better ending.")], { cond: { switchId: S.lit } }),
    page("bard", [say("Lark", "A bell that stills the sea? Oh, that's good.", "That's a second verse!")], { cond: { switchId: S.calm } }));
  m.event("Sailor", 4, 7, page("sailor", [say("Captain Jory", "I heard something in the fog last night.", "Not the wind. Something \\c[2]hungry\\c[0], that eats light."), say("Captain Jory", "It didn't like Mira's lantern one bit.", "Fire and holy light, that's what I'd use.")]), gone({ switchId: S.lit }));
  m.event("Exit", 9, 14, step([se("door"), go(M.village, 31, 8, DOWN)]));
  return m.map;
}
/** A night at an inn: ten gold, or nothing for an empty purse. */
function innCounter(name, hello, bye) {
  return [
    say(name, hello, "A warm bed is 10 \\g, and breakfast is free."),
    ask(["Stay the night (10 G)", "No, thank you"],
      [iff({ kind: "gold", val: 10, cmp: ">=" },
        [{ t: "gold", op: "sub", val: 10 }, { t: "tint", tone: [-255, -255, -255, 0], frames: 40, wait: true }, se("sleep"), wait(50), { t: "heal", full: true }, { t: "tint", tone: [0, 0, 0, 0], frames: 40, wait: true }, tell("You slept well. HP and MP are full again!")],
        [say(name, "Short of coins? Then the first night is on me."), se("sleep"), { t: "heal", full: true }, tell("HP and MP are full again!")])],
      [say(name, bye)]),
  ];
}
function cottage() {
  const m = room(M.cottage, "Tilda's Cottage", 19, 15, "wood_pale", "wall_plaster_white", { 2: "wall_shelf", 4: "window_white", 7: "portrait", 9: "window_white", 13: "painting", 15: "window_white" }, { music: "ost:morning-at-millbrook" });
  m.block("wood_pale", "wall_boards_white", 1, 14, 8, 1, 1).block("wood_pale", "wall_boards_white", 10, 14, 8, 1, 1);
  m.block("darkwood", "wall_boards_white", 11, 1, 1, 6, 1).ground("carpet_green", 3, 7, 6, 4).ground("carpet_rose", 13, 3, 4, 3).ground("tiles_kitchen", 1, 2, 5, 3);
  m.prop("stove", 1, 1).prop("kitchen_sink", 2, 1).prop("cupboard", 3, 1).prop("bookcase_tall", 7, 1).prop("clock", 9, 1).prop("bed_blue", 14, 2).prop("nightstand", 15, 1).prop("wardrobe", 17, 1).prop("dresser", 12, 1);
  m.prop("spinning_wheel", 14, 8).prop("loom", 16, 8).prop("table_cloth", 5, 8).prop("vase_flowers", 6, 8).props("stool", [4, 9], [7, 9]).props("potted_palm", [1, 12], [17, 12]).prop("sofa_blue", 3, 12).prop("rug_square", 14, 11).prop("laundry", 15, 12).prop("planter", 1, 8).prop("birdcage", 1, 6);
  m.light(1.5, 2, "#ff9a4a", 240).light(15.5, 2, "#ffd9a0", 230).light(5.5, 8, "#ffc87a", 240).light(15, 9, "#ffd9a0", 200);
  const bring = { cond: { questId: Q.tonic } };
  m.event("Tilda", 8, 8,
    page("villager_f", [say("Tilda", "Oh, hello! Forgive me if I don't get up.", "This fog has given me a terrible cough."), say("Tilda", "Could you bring me a \\c[2]Potion\\c[0]?", "Poppy sells them in the square."), { t: "questStart", questId: Q.tonic }]),
    page("villager_f", [iff({ kind: "item", itemKind: "item", id: ITEM.potion, count: 1, cmp: ">=" },
      [say("Tilda", "Is that for me? You're very kind.", "Ahh. I can breathe again!"), { t: "questComplete", questId: Q.tonic }, say("Tilda", "Take these. My sister was a mage,", "and I only use them as paperweights.")],
      [say("Tilda", "One Potion, if you please. Poppy sells them", "at her stall in the square.")])], bring),
    page("villager_f", [say("Tilda", "Good as new! Go carefully out there.")], { cond: { questId: Q.tonic, questStatus: "completed" } }));
  m.event("Bed", 14, 2, page("", [tell("A soft bed with a patchwork quilt.")]));
  m.event("Exit", 9, 14, step([se("door"), go(M.village, 5, 17, DOWN)]));
  return m.map;
}

// ============================== 4. The Whispering Woods ==============================
function woods() {
  const m = new MapMaker(M.woods, "Whispering Woods", 46, 36, "forest_floor", {
    music: "ost:the-long-way-home", ambience: [{ key: "builtin:forest", vol: 0.5 }], battleback: { back1: "atlas:scene/forest" },
  }).look("forest", { tilt: 48 });
  m.blob("grass", 10, 26, 8, 6).blob("moss_ground", 8, 9, 7, 5).blob("grass", 33, 20, 7, 5).blob("leaf_litter", 15, 14, 4, 4).blob("moss_ground", 38, 30, 6, 4).blob("magic_grass", 38, 13, 6, 4);

  // The river, a waterfall at its head, and one way across.
  m.ground("water", 21, 0, 4, 36);
  m.ground("beach", 20, 0, 1, 36).ground("beach", 25, 0, 1, 36);
  m.put("waterfall", 20, 0).keep(20, 0, 6, 36);
  m.put("bridge-wood", 20, 21);

  // Roads.
  m.road("dirt", [[9, 24], [9, 35]], 2).road("dirt", [[9, 21], [19, 21]], 2).road("dirt", [[9, 21], [9, 24]], 2);
  m.road("dirt", [[9, 13], [9, 21]], 1);
  m.road("dirt", [[26, 21], [32, 21]], 2).road("dirt", [[32, 7], [32, 21]], 2);
  m.road("dirt", [[33, 22], [33, 29]], 1).road("dirt", [[33, 29], [37, 29]], 1);
  m.road("magic_grass", [[34, 15], [42, 15]], 1).keep(38, 16, 4, 1);

  // Camp.
  m.put("scene-camp", 12, 15);
  m.event("Ranger", 14, 18, page("elf", [say("Sorrel", "Rest at my fire if you like. The crystal there", "will remember how far you've come."), say("Sorrel", "Three rune stones: one on the mossy cliff,", "one in the fairy glade, one by the wolves' den.")]));
  savePoint(m, 11, 19);

  // First stone: up the ladder on the mossy cliff.
  m.block("moss_ground", "cavewall_moss", 5, 5, 9, 7, 2);
  m.put("vines", 9, 12, { change: (p) => { p.h = 2; } });
  m.keep(9, 12);
  m.props("rock_moss", [6, 6], [12, 6]).prop("tree_silver", 5, 9).prop("bush_blueberry", 12, 10);
  const rune = (x, y, line) => {
    m.prop("rune_stone", x, y, { z: 0, walk: "through", light: { color: "#7af0ff", radius: 120 } });
    return m.event("Rune Stone", x, y,
      page("", [tell(...line), se("magic"), flash("#8ff0ff", 24), { t: "var", id: V.runes, op: "add", val: 1 }, { t: "questAdvanceObj", questId: Q.light, objIndex: 0, amount: 1 }, self(),
        iff({ kind: "var", id: V.runes, cmp: ">=", val: 3 },
          [sw(S.runes), shake(4, 50), se("rumble"), tell("Far away, something heavy moves.", "\\c[2]Whispering Cave\\c[0] is open!")],
          [tell("The rune glows. \\v[1] of 3 are awake.")])]),
      page("sparkle", [tell("The rune hums happily.")], { cond: { selfSw: "A" } }));
  };
  const lift = (z) => { const p = m.map.build.pieces.at(-1); p.z = z; };
  rune(9, 7, ["Moss has grown over the letters.", "You brush it away."]); lift(2);
  chest(m, 6, 7, give(ITEM.hiPotion));

  // Second stone: the fairy glade, where a certain cat is napping.
  m.put("scene-fairy", 37, 10);
  m.prop("fairy_ring", 40, 15).props("mushrooms_glow", [37, 16], [43, 12]);
  rune(41, 14, ["Tiny lights dance around the stone.", "They seem to be waiting for you."]);
  m.event("Biscuit", 39, 16,
    page("cat", [tell("A round ginger cat is asleep on the moss.", "It looks far too comfortable to move.")]),
    page("cat", [balloon("this", 4), tell("\"Biscuit?\" The cat opens one eye."), se("chirp"), tell("Biscuit climbs into your backpack", "and goes straight back to sleep."), { t: "questAdvanceObj", questId: Q.cat, objIndex: 0, amount: 1 }, self()], { cond: { questId: Q.cat } }),
    gone({ selfSw: "A" }));

  // Third stone: the wolves' den.
  m.put("scene-stones", 36, 25);
  m.block("rocky", "cliff_gray", 41, 31, 4, 3, 2);
  rune(39, 31, ["Claw marks cover the stone,", "but the letters still shine."]);
  creature(m, "Dusk Wolf", "wolf_wild", 37, 30, TROOP.wolf, 2);
  creature(m, "Dusk Wolf", "wolf_wild", 39, 29, TROOP.wolf, 2);
  chest(m, 42, 29, give(2, 1, "weapon"));

  // The cave, and what keeps it shut.
  m.put("cave-entrance", 30, 2);
  m.block("moss_ground", "cavewall_moss", 26, 2, 4, 5, 2).block("moss_ground", "cavewall_moss", 35, 2, 5, 5, 2);
  m.event("Cave mouth", 32, 4, page("", [se("step"), go(M.cave, 7, 27, UP)], { trigger: "touch", priority: "below", through: true }));
  const seal = [tell("A curtain of pale light hums across the path.", "Three empty circles are carved into the ground.", "\\v[1] of them are glowing.")];
  for (const x of [32, 33]) m.event("Seal", x, 6, page("orb", seal, { trigger: "touch" }), gone({ switchId: S.runes }));
  m.keep(30, 5, 5, 2);
  for (const x of [30, 31, 34]) m.prop(x % 2 ? "rock_moss" : "thorns", x, 6);
  sign(m, 34, 8, "WHISPERING CAVE", "Please wake the stones before entering.");

  // Other company.
  creature(m, "Slime", "slime_blob", 11, 28, TROOP.slime);
  creature(m, "Slime", "slime_blob", 15, 22, TROOP.slimes);
  creature(m, "Bats", "bat_flying", 28, 20, TROOP.twoBats);
  creature(m, "Slime", "slime_blob", 34, 17, TROOP.slimes);
  creature(m, "Gloomcap", "mon_shroom", 36, 14, TROOP.caps, 2);
  creature(m, "Ghost", "ghost_floating", 33, 10, TROOP.ghosts, 2);
  chest(m, 16, 30, give(ITEM.tonic, 3));
  chest(m, 28, 27, give(ITEM.ether, 2));
  sign(m, 12, 32, "South: Meridian Village", "North: the old camp", "East: over the river to Whispering Cave");
  for (const x of [9, 10]) m.event("To the village", x, 35, step([go(M.village, x + 10, 1, DOWN)]));

  m.keep(35, 28, 9, 4).keep(11, 18, 7, 3).keep(10, 28, 7, 3).keep(26, 26, 4, 3).keep(32, 8, 3, 13);
  m.hem(["pine_dark", "oak", "pine", "tree_silver", "oak"], 2);
  m.scatter(["oak", "pine", "pine_dark", "fern", "bush", "bush_dark", "mushrooms_red", "rock_moss", "stump", "birch", "fern", "oak", "tree_hollow", "log"], 4, 3, 38, 30, 0.34, ["forest_floor", "grass", "moss_ground", "leaf_litter", "magic_grass"]);
  return m.map;
}

// ============================== 5. Whispering Cave ==============================
function cave() {
  const W = 32, H = 30;
  const m = new MapMaker(M.cave, "Whispering Cave", W, H, "gravel", {
    music: "ost:torches-down", ambience: [{ key: "builtin:cave", vol: 0.5 }], battleback: { back1: "atlas:scene/crystal" },
  }).look("cave", { tilt: 52, ambient: 0.5 });
  const open = new Set();
  const carve = (x, y, w, d) => { for (let j = y; j < y + d; j++) for (let i = x; i < x + w; i++) open.add(i + "," + j); };
  carve(6, 24, 4, 5); carve(7, 28, 2, 2);            // way in
  carve(7, 20, 2, 4); carve(7, 20, 7, 2);            // passage
  carve(12, 15, 10, 8);                              // the lake hall
  carve(3, 13, 6, 5); carve(9, 16, 3, 2);            // west room: a lever
  carve(24, 17, 6, 6); carve(22, 19, 2, 2);          // east room: a lever
  carve(16, 12, 2, 3); carve(13, 9, 8, 3);           // the gate, then a resting place
  carve(16, 7, 2, 2); carve(10, 1, 14, 6);           // the crystal chamber
  carve(24, 3, 7, 2);                                // out to the shore
  const isOpen = (x, y) => open.has(x + "," + y);

  // Everything else is rock, laid down in as few blocks as will cover it.
  m.cover((x, y) => !isOpen(x, y), (x, y) => ({ top: "cavefloor", front: y < 9 ? "cavewall_crystal" : "cavewall", h: 1.5, name: "Cave Rock" }));

  m.ground("water_magic", 14, 17, 5, 4).ground("crystal_sand", 13, 16, 1, 6).ground("crystal_sand", 14, 16, 6, 1).ground("crystal_sand", 14, 21, 6, 1).ground("crystal_sand", 19, 17, 1, 4);
  m.ground("crystalfloor", 13, 1, 8, 6).ground("crystalfloor", 16, 12, 2, 3);
  const glow = (color) => ({ light: { color, radius: 210 }, glow: true });
  m.prop("floating_crystal", 16, 18, glow("#7fe0ff"));
  m.prop("crystals", 12, 15, glow("#8ab8ff")).prop("crystals_pink", 21, 15, glow("#ff9ad8")).prop("crystals_green", 21, 22, glow("#8affb0")).prop("mushrooms_glow", 12, 22, glow("#7af0ff"));
  m.prop("torch", 6, 24, { light: { color: "#ff9a4a", radius: 240 }, walk: "block" }).prop("brazier", 9, 24, glow("#ff9a4a"));
  m.prop("crystals_yellow", 3, 13, glow("#ffe08a")).prop("mushrooms_glow", 8, 17, glow("#7af0ff")).prop("stalagmite", 4, 16).prop("bone_pile", 6, 13);
  m.prop("crystals_red", 29, 17, glow("#ff8a7a")).prop("mushrooms_violet", 24, 22, glow("#c89aff")).prop("minecart_gold", 27, 21).prop("rock_pile", 25, 17);
  m.prop("crystals", 13, 9, glow("#8ab8ff")).prop("crystals_ice", 20, 9, glow("#bff0ff"));
  m.prop("crystals_pink", 10, 1, glow("#ff9ad8")).prop("crystals", 23, 1, glow("#8ab8ff")).prop("crystals_ice", 10, 6, glow("#bff0ff")).prop("crystals_yellow", 23, 6, glow("#ffe08a"));
  m.prop("geode", 12, 2).prop("geode", 21, 2).light(29.5, 3.5, "#ffd9a0", 260);

  // Two levers put out two flames.
  const lever = (x, y) => pulled(m, x, y, [{ t: "var", id: 2, op: "add", val: 1 }, self(), iff({ kind: "var", id: 2, cmp: ">=", val: 2 },
      [sw(S.flames), se("fire"), tell("With a long hiss, the flames go out.", "The way north is open!")], [se("fire"), tell("One of the flames grows smaller.", "There must be another lever.")])], { selfSw: "A" }, "The lever is already down.");
  lever(4, 14); lever(28, 18);
  barrier(m, "Flame", "flame", [[16, 13], [17, 13]], S.flames, ["Much too hot to walk through.", "Two pipes lead away, one west and one east."], { play: "fade" });

  creature(m, "Bats", "bat_flying", 8, 22, TROOP.bats, 2);
  creature(m, "Shardling", "mon_crystal", 6, 15, TROOP.shards, 2);
  creature(m, "Skeleton", "skeleton", 13, 16, 8, 2);
  creature(m, "Cinder Imps", "mon_imp", 26, 20, TROOP.imps, 2);
  chest(m, 7, 13, give(4, 1, "weapon"));
  chest(m, 29, 22, give(2, 1, "armor"), gold(80));
  savePoint(m, 18, 10);
  sign(m, 15, 10, "Whoever carved this was in a hurry:", "\"It wakes when you touch the crystal.\"");

  // The crystal and its guardian.
  m.prop("orb_pedestal", 16, 3, { light: { color: "#bff6ff", radius: 320 }, walk: "through", glow: true });
  m.event("The Whispering Crystal", 16, 3,
    page("crystal", [
      tell("The crystal sings, very softly.", "It sounds like the sea."),
      ask(["Take the crystal", "Get ready first"], [
        { t: "music", theme: "none" }, shake(6, 60), se("roar"),
        say("Stone Guardian", "W H O   T A K E S   T H E   L I G H T ?"),
        say("Mira", "It's only borrowing! For a lighthouse!"),
        fight(TROOP.guardian, [
          say("Stone Guardian", "A lamp. For the lost.", "Then take it, little ones, and keep it bright."),
          se("holy"), flash("#ffffff", 40), give(ITEM.crystal), sw(S.crystal), { t: "questSetObj", questId: Q.light, objIndex: 1, value: 1 },
          tell("You hold the \\c[2]\\item[9]\\c[0]!"), { t: "music", theme: "ost:torches-down" },
          say("Mira", "I can smell the sea. There's a way out,", "to the east!"),
        ], { escape: false }),
      ], [])]),
    page("", [tell("An empty stone bowl. It still feels warm.")], { cond: { switchId: S.crystal } }));

  for (const x of [7, 8]) m.event("To the woods", x, 29, step([go(M.woods, x + 25, 5, DOWN)]));
  for (const y of [3, 4]) m.event("To the shore", 30, y,
    step([tell("Fog rolls in from the sea. It feels cold.", "Better find that crystal before going on."), steps("player", "left")]),
    step([go(M.shore, 4, 8 + (y - 3), DOWN)], { switchId: S.crystal }),
    step([go(M.dawn, 4, 8 + (y - 3), DOWN)], { switchId: S.lit }));
  return m.map;
}

// ============================== 6. Driftwood Shore, by night and at dawn ==============================
function shore(id, dawn) {
  const m = new MapMaker(id, dawn ? "Driftwood Shore at Dawn" : "Driftwood Shore", 46, 32, "beach", {
    music: dawn ? "ost:the-promise-we-kept" : "night", ambience: [{ key: "builtin:ocean", vol: 0.6 }], battleback: { back1: dawn ? "atlas:scene/beach" : "atlas:scene/night" },
  }).look(dawn ? "morning" : "night", dawn ? { tilt: 47, sun: { azimuth: 100, elevation: 20 }, bloom: 0.22, ambient: 0.6, timeOfDay: 6.5 } : { tilt: 47, ambient: 0.5 });
  m.ground("grass", 0, 0, 46, 11).blob("grass", 8, 11, 9, 4).blob("grass", 24, 11, 8, 3);
  // The sea: shallow, then deep.
  for (let x = 0; x < 46; x++) {
    const edge = 22 + Math.round(Math.sin(x / 5) * 1.3 + Math.sin(x / 2.3) * 0.6);
    m.ground("shallows", x, edge, 1, 2).ground("water", x, edge + 1, 1, 3).ground("deepwater", x, edge + 4, 1, 32 - edge);
    m.keep(x, edge, 1, 32 - edge);
  }
  m.ground("path", 4, 7, 2, 5).keep(4, 7, 2, 5);
  m.road("path", [[4, 11], [27, 11]], 2).road("path", [[18, 12], [18, 19]], 2).road("path", [[27, 11], [27, 16]], 2).road("path", [[27, 15], [32, 15]], 2);

  // The cave we came from, under a ridge.
  m.put("cave-entrance", 2, 4);
  m.block("grass", "cliff", 7, 3, 21, 3, 2).block("grass", "cliff", 0, 2, 2, 6, 2);
  m.event("Cave mouth", 4, 6, page("", [go(M.cave, 29, 3, LEFT)], { trigger: "touch", priority: "below", through: true }));

  // The lighthouse on its cliff.
  const lit = dawn;
  m.block("grass", "cliff_gray", 30, 2, 15, 11, 2);
  m.ramp("stairs", "stonefloor", "wall_stone", 32, 13, 2, 3, 2, UP);
  m.put("lighthouse-tower", 37, 5, { z: 2, change: (p) => { if (!lit && p.light) { delete p.light; delete p.glow; p.front = T("window_stone"); } } });
  m.put("fence-white", 30, 12, { z: 2, change: (p) => { p.w = 2; } }).put("fence-white", 34, 12, { z: 2, change: (p) => { p.w = 11; } });
  m.props("thorns", [37, 8, { z: 2 }], [39, 8, { z: 2 }]);
  if (lit) m.light(38.5, 6.5, "#fff0a0", 700);

  // The fishing village.
  m.put("house-log", 8, 7).put("scene-harbor", 10, 19).put("house-family", 20, 6);
  m.block("woodfloor", "wall_log", 18, 20, 2, 8, 0.5);
  const lamp = dawn ? UNLIT : { light: { color: "#ffc87a", radius: 200 }, glow: true };
  m.props("lantern_post", [17, 13, lamp], [26, 13, lamp], [31, 17, lamp]);
  m.prop("beach_umbrella", 22, 17).prop("sandcastle", 24, 18).prop("driftwood", 29, 19).prop("anchor", 9, 14).prop("fishing_net", 14, 13).prop("shipwreck", 36, 18).props("giant_shell", [6, 18], [33, 20]).props("coconut_palm", [2, 15], [40, 16], [28, 18]).prop("life_ring", 20, 19);
  m.props("rowboat", [15, 23], [21, 24]);
  if (dawn) m.props("sailboat", [9, 26], [25, 27], [33, 26], [40, 28]);
  m.event("Cabin door", 10, 9, page("", [tell("A sign reads: GONE FISHING.")], { trigger: "touch", priority: "below", through: true }));
  m.event("House door", 22, 9, page("", [se("knock"), tell(dawn ? "They've all run down to the beach!" : "\"We're not coming out until it's light!\"")], { trigger: "touch", priority: "below", through: true }));

  if (!dawn) night(m); else morning(m);

  m.scatter(["bush", "grass_clump", "bush_flower", "rock_small", "birch", "daisies"], 0, 7, 30, 7, 0.12, ["grass"]);
  m.scatter(["rock_sand", "starfish", "conch", "driftwood", "seaweed", "rock_small"], 1, 13, 44, 9, 0.05, ["beach"]);
  for (let x = 7; x < 27; x += 2) if (m.rnd() < 0.8) m.prop(m.rnd() < 0.5 ? "oak" : "birch", x, 4, { z: 2 });
  return m.map;
}
function night(m) {
  const I = "Keeper Isolde";
  m.event("Arrival", 0, 0, page("", [
    wait(20), say("Mira", "There it is. No light at all."),
    { t: "scrollMap", dir: "right", distance: 22, speed: 5, wait: true }, wait(30), se("ghost"), { t: "scrollMap", dir: "left", distance: 22, speed: 6, wait: true },
    say("Mira", "Something is waiting at the top of that tower.", "Let's talk to whoever is still outside."), self(),
  ], { trigger: "auto", priority: "below", through: true }), gone({ selfSw: "A" }));
  m.event(I, 28, 14, page("sage", [
    say(I, "You carry a crystal! Oh, thank the tides.", "I am Isolde. I kept that lamp for thirty years."),
    say(I, "The \\c[2]Gloom\\c[0] came up out of the deep and drank", "the light. Now it sits at the very top,", "curled around my empty lamp."),
    say(I, "My door is open. Climb the tower, and rest at", "the crystal in my loft before the last stairs.", "It hates fire and holy light."),
  ]));
  m.event("Merchant", 24, 13, page("merchant", [say("Poppy", "Surprised to see me? I took the long way round.", "A good merchant goes where the trouble is."),
    { t: "shop", goods: [{ kind: "item", id: 1 }, { kind: "item", id: 2 }, { kind: "item", id: 3 }, { kind: "item", id: 6 }, { kind: "weapon", id: 6 }, { kind: "weapon", id: 4 }, { kind: "armor", id: 2 }, { kind: "armor", id: 4 }] }]));
  m.event("Old Fisherman", 18, 24, page("sailor", [say("Old Fisherman", "Forty years, and never a night this dark.", "Even the fish are bumping into things.")], { dir: DOWN }));
  m.event("Child", 16, 14, page("girl", [say("Nell", "I'm not scared. I'm just standing", "very close to this lantern.")]));
  savePoint(m, 30, 17);
  creature(m, "Crabs", "mon_crab", 25, 20, TROOP.crabs, 3);
  creature(m, "Ghosts", "ghost_floating", 35, 16, TROOP.ghosts, 3);
  chest(m, 43, 17, give(ITEM.apple));
  chest(m, 3, 19, give(7, 1, "weapon"));
  chest(m, 43, 4, give(ITEM.hiPotion, 2));
  m.event("Lighthouse door", 38, 8, page("", [se("door"), go(M.ground, 10, 12, UP)], DOOR));
}
function morning(m) {
  const R = "Elder Rowan", I = "Keeper Isolde";
  m.event("Ending", 0, 0,
    page("", [
      { t: "access", kind: "menu", enabled: false }, { t: "music", theme: "ost:the-long-way-home" }, wait(60),
      say(I, "It's lit. Look at it. It's \\{lit\\}!"),
      say("Old Fisherman", "Boats! There, on the water!", "They're coming home!"), balloon("player", 1),
      { t: "scrollMap", dir: "right", distance: 9, speed: 3, wait: true }, wait(70), { t: "scrollMap", dir: "left", distance: 9, speed: 4, wait: true },
      say(R, "A hundred years from now, someone will ask", "who lit the lamp again. And they'll be told:"),
      say(R, "It was \\c[2]\\n[1]\\c[0], and Mira, and their friends."),
      { t: "questComplete", questId: Q.light },
      { t: "scrollText", speed: 2, text: [
        "ATLAS QUEST", "The Light of Driftwood Shore", "", "", "The boats came home that morning,", "every single one.", "",
        "Tilda baked. Pip brought Biscuit.", "Lark finally finished the song.", "", "And the Gloom?", "Some say a scrap of it is still down there,", "in the deep, afraid of one small lamp.", "", "", "END OF CHAPTER ONE"].join("\n") },
      { t: "music", theme: "none" }, wait(30), shake(5, 70), se("rumble"), balloon("player", 1),
      say("Old Fisherman", "What was THAT?"),
      { t: "scrollMap", dir: "down", distance: 5, speed: 4, wait: true }, se("water"), wait(80), { t: "scrollMap", dir: "up", distance: 5, speed: 5, wait: true },
      say(I, "Whirlpools! Out past the boats!", "The lamp is lit, but the sea has not settled."),
      say("Mira", "So. Breakfast first, or adventure first?"),
      ask(["Breakfast", "Adventure"], [say("Mira", "Best idea you've had all day.", "Bring the toast. We're going to the pier.")], [say("Mira", "I'll eat on the way.")]),
      say(R, "Captain Jory is down on the \\c[2]pier\\c[0].", "If anyone understands this sea, it's Jory."),
      { t: "access", kind: "menu", enabled: true }, sw(S.ending), { t: "music", theme: "ost:the-promise-we-kept" }, { t: "save" },
    ], { trigger: "auto", priority: "below", through: true }),
    gone({ switchId: S.ending }));
  captainJory(m);
  m.event(I, 28, 16, page("sage", [say(I, "I'll polish that crystal every day.", "Come and climb the stairs any time.")], { dir: LEFT }));
  m.event(R, 26, 16, page("elder", [say(R, "I walked all night to see this.", "My knees will complain. My eyes won't.")], { dir: RIGHT }), gone({ switchId: S.boat }));
  m.event("Old Fisherman", 25, 18, page("sailor", [say("Old Fisherman", "Best morning in forty years.")], { dir: UP }));
  m.event("Child", 29, 18, page("girl", [say("Nell", "I wasn't scared at all.", "Well. Only until I saw you.")], { dir: UP }));
  m.event("Merchant", 24, 13, page("merchant", [say("Poppy", "Everything is half price today!", "No, sorry. Everything is the same price.", "But I'm smiling."), { t: "shop", goods: [{ kind: "item", id: 1 }, { kind: "item", id: 2 }, { kind: "item", id: 3 }] }]));
  m.event("Hunter Vale", 23, 15, page("ranger", [say("Hunter Vale", "No fog, no wolves. I might take up fishing.")]), gone({ switchId: S.boat }));
  const cat = { questId: Q.cat, questStatus: "completed" };
  m.event("Pip", 21, 15, gone(), page("kid", [say("Pip", "Can Biscuit live in the lighthouse?", "He's very good at sitting near lamps.")], { cond: cat, move: "random", stay: 2 }), gone({ switchId: S.boat }));
  m.event("Cat", 22, 14, gone(), page("cat", [se("chirp"), tell("Purrrrr.")], { cond: cat, move: "random", stay: 2 }), gone({ switchId: S.boat }));
  m.event("Lighthouse door", 38, 8, page("", [se("door"), go(M.ground, 10, 12, UP)], DOOR));
  savePoint(m, 30, 17);
}

// ============================== Inside the lighthouse ==============================
/** One round floor. The stairs run up inside the wall: the left door goes down,
 *  the right one, at the head of the steps, goes up. */
function floor(id, name, kinds, { down, up, hang = {}, wayOut }, more) {
  const m = new MapMaker(id, name, 21, 16, kinds.floor, more).look("cosy", { tilt: 46, water: false, ambient: 0.5 });
  const paint = Object.fromEntries(Object.entries(hang).map(([x, key]) => ["s:" + (x - 5) + ",1", T(key)]));
  if (down) paint["s:2,0"] = T("doorway");
  if (up) paint["s:8,1"] = T("doorway");
  m.block("slate_floor", kinds.wall, 5, 2, 11, 1, 2, { name: "Back Wall", paint });
  const open = (x, y) => (Math.abs(x - 10) <= 7 && y >= 3 && y <= 13 && Math.abs(x - 10) + Math.abs(y - 8) <= 10) || (wayOut && x === 10 && y > 13);
  m.cover((x, y) => !open(x, y) && !(y === 2 && x >= 5 && x <= 15), (x, y) => ({ top: "slate_floor", front: kinds.wall, h: y <= 4 ? 2 : 1, name: "Tower Wall" }));
  if (up) m.ramp("stairs", "stairs_wood", "wall_log", 13, 3, 1, 2, 1, UP);
  if (down) m.event("Stairs down", 7, 2, page("", [se("stairs"), go(down, 13, 4, DOWN)], DOOR));
  if (up) m.event("Stairs up", 13, 2, page("", [se("stairs"), ...up], DOOR));
  return m;
}
const FIRE = "#ff9a4a", LAMP = "#ffc87a", GLOOMY = "#8a7ad8";
function groundFloor() {
  const m = floor(M.ground, "Lighthouse: Ground Floor", { floor: "stonefloor", wall: "wall_stone" },
    { up: [go(M.stairwell, 7, 3, DOWN)], wayOut: true, hang: { 6: "wall_map", 9: "window_round", 11: "window_round", 15: "wall_clock" } },
    { music: "ost:torches-down", ambience: [{ key: "builtin:ocean", vol: 0.3 }], battleback: { back1: "atlas:scene/dungeon" } });
  m.ground("carpet_blue", 10, 6, 1, 10).ground("cobble_dark", 3, 9, 3, 2);
  m.props("barrel", [4, 6], [5, 5]).prop("barrel_stack", 6, 3).prop("crate_stack", 15, 5).prop("crate", 16, 6).prop("anchor", 4, 11).prop("fishing_net", 5, 12).prop("ship_wheel", 9, 3).prop("life_ring", 11, 3).prop("desk", 14, 11).prop("stool", 14, 12);
  m.prop("stove", 16, 8, { light: { color: FIRE, radius: 230 }, glow: true }).prop("lantern_stone", 8, 11, { light: { color: LAMP, radius: 200 }, glow: true }).prop("rowboat", 4, 8);
  m.light(10.5, 5, GLOOMY, 260).light(13.5, 3, LAMP, 170);
  m.event("Desk", 14, 11, page("", [tell("The keeper's notebook lies open."), tell("\"Ground floor: keep it swept.\"", "\"Stairwell: keep ALL THREE lanterns burning.", "Shadows gather on the steps if you don't.\""), tell("\"Loft: tea.\"")]));
  creature(m, "Lost Light", "mon_wisp", 6, 8, TROOP.wisp, 2);
  chest(m, 16, 10, give(ITEM.potion, 3));
  m.event("Way out", 10, 14, step([se("door"), iff(on(S.lit), [go(M.dawn, 38, 9, DOWN)], [go(M.shore, 38, 9, DOWN)])]));
  return m.map;
}
function stairwell() {
  const m = floor(M.stairwell, "Lighthouse: The Stairwell", { floor: "brickfloor", wall: "wall_brick_dark" },
    { down: M.ground, up: [go(M.loft, 7, 3, DOWN)], hang: { 5: "window_arrow", 9: "wall_chains", 11: "window_arrow", 15: "window_arrow" } },
    { music: "ost:torches-down", ambience: [{ key: "builtin:wind", vol: 0.45 }], battleback: { back1: "atlas:scene/dungeon" } });
  // Crates and shelves make it a short walk between the three lanterns.
  m.block("woodfloor", "wall_wood", 9, 6, 1, 5, 1, { name: "Stacked Crates" }).block("woodfloor", "wall_wood", 13, 8, 4, 1, 1, { name: "Stacked Crates" });
  m.props("crate", [8, 6], [12, 8]).props("barrel", [8, 10], [17, 8]).prop("crate_broken", 6, 6).prop("cobweb", 15, 3).prop("cobweb", 5, 3).prop("rubble", 11, 12).prop("chain_ball", 5, 11).prop("bookshelf", 10, 3);
  m.light(7.5, 3, LAMP, 170).light(10.5, 8, GLOOMY, 300);
  const lantern = (x, y, line) => m.event("Lantern", x, y,
    page("", [tell("A cold storm lantern."), se("fire"), flash("#ffd890", 16), { t: "var", id: V.lanterns, op: "add", val: 1 }, self(), say("Mira", line),
      iff({ kind: "var", id: V.lanterns, cmp: ">=", val: 3 },
        [se("holy"), sw(S.curtain), tell("All three lanterns burn.", "The curtain of shadow on the stairs melts away!")],
        [tell("The shadow on the stairs shivers.", "\\v[3] of 3 lanterns are lit.")])]),
    page("flame", [tell("The lantern burns bright and steady.")], { cond: { selfSw: "A" } }));
  m.props("empty_pedestal", [4, 8], [11, 10], [16, 10]);
  lantern(4, 8, "One little spark is all it takes."); lantern(11, 10, "There. Much friendlier."); lantern(16, 10, "Fire is my favourite, you know.");
  m.event("Shadow Curtain", 13, 3, page("portal", [tell("A curtain of shadow hangs over the stairs.", "It is so cold that your breath freezes."), tell("Three lanterns stand unlit around the room.")], { trigger: "touch" }), gone({ switchId: S.curtain }));
  creature(m, "Lost Lights", "mon_wisp", 6, 9, TROOP.wisps, 2);
  creature(m, "Shade", "ghost_floating", 14, 10, TROOP.shade, 2);
  chest(m, 14, 12, give(ITEM.ether, 2), gold(60));
  return m.map;
}
function loft() {
  const m = floor(M.loft, "Lighthouse: Keeper's Loft", { floor: "woodfloor", wall: "wall_boards_white" },
    { down: M.stairwell, up: [iff(on(S.lit), [go(M.topDawn, 13, 22, UP)], [go(M.top, 13, 22, UP)])], hang: { 5: "window_round", 9: "wall_shelf", 10: "painting", 11: "window_round", 15: "wall_shelf" } },
    { music: "ost:the-promise-we-kept", ambience: [{ key: "builtin:ocean", vol: 0.35 }, { key: "builtin:wind", vol: 0.25 }] });
  m.ground("carpet_blue", 8, 7, 5, 4);
  m.prop("bed_blue", 4, 6).prop("nightstand", 5, 5).prop("bookcase_tall", 9, 3).prop("bookshelf", 10, 3).prop("bookcase_tall", 11, 3).prop("telescope", 16, 6).prop("globe", 15, 5).prop("table_round", 10, 8).prop("teapot", 11, 8).props("stool", [9, 8], [10, 10]).prop("stove", 17, 8, { light: { color: FIRE, radius: 240 }, glow: true }).prop("sofa_blue", 4, 10).prop("potted_palm", 5, 12).prop("chess_table", 7, 12).prop("floor_lamp", 15, 12).prop("rug_square", 10, 12);
  m.light(10.5, 8, LAMP, 280).light(7.5, 3, LAMP, 170).light(5, 6, LAMP, 200);
  m.event("Log", 10, 3, page("", [tell("The keeper's log, thirty years of it.", "The last page is in a hurry:"), tell("\"It has gone to the top. It is drinking the lamp.\"", "\"FIRE makes it flinch. Holy light does too.\"", "\"If you are reading this: rest first. Then climb.\"")]));
  m.event("Keeper Isolde", 8, 10, gone(), page("sage", [say("Keeper Isolde", "Tea? The kettle has been busy all week.", "The whole coast wants to see the lamp.")], { cond: { switchId: S.ending } }));
  m.event("Bed", 4, 6, page("", [tell("Neatly made. The blanket has little boats on it.")]));
  chest(m, 14, 12, give(ITEM.hiPotion, 2));
  savePoint(m, 13, 7);
  return m.map;
}
/** The very top: a railed deck over a long drop, by night or at sunrise. */
function gallery(id, dawn) {
  const m = new MapMaker(id, dawn ? "Lighthouse: The Lamp at Sunrise" : "Lighthouse: The Lamp", 27, 27, "deepwater", {
    music: dawn ? "ost:the-promise-we-kept" : "ost:torches-down", ambience: [{ key: "builtin:wind", vol: 0.5 }, { key: "builtin:ocean", vol: 0.3 }], battleback: { back1: "atlas:scene/night" },
  }).look(dawn ? "morning" : "night", dawn ? { tilt: 48, sun: { azimuth: 100, elevation: 20 }, bloom: 0.25, ambient: 0.65, timeOfDay: 6.5 } : { tilt: 48, ambient: 0.5 });
  const UPHIGH = 5;
  const deck = (x, y) => Math.abs(x - 13) <= 8 && Math.abs(y - 16) <= 7 && Math.abs(x - 13) + Math.abs(y - 16) <= 11;
  m.cover(deck, () => ({ top: "flagstone", front: "wall_boards_white", h: UPHIGH, name: "Tower Top" }));
  m.railing("fence_iron", deck, UPHIGH);
  m.block("marble", "wall_marble", 11, 12, 5, 5, 0.5, { z: UPHIGH, name: "Lamp Room" });
  const high = UPHIGH + 0.5;
  m.props("pillar_marble", [11, 12, { z: high }], [15, 12, { z: high }], [11, 16, { z: high }], [15, 16, { z: high }]);
  m.prop("empty_pedestal", 13, 14, { z: high, walk: "block", ...(dawn ? { light: { color: "#e8c870", radius: 420 }, glow: true } : UNLIT) });
  m.prop("trapdoor", 13, 23, { z: UPHIGH });
  m.props("telescope", [20, 16, { z: UPHIGH }]).props("barrel", [6, 14, { z: UPHIGH }]).props("crate", [6, 18, { z: UPHIGH }], [7, 19, { z: UPHIGH }]).prop("lantern_stone", 17, 21, { z: UPHIGH, ...(dawn ? UNLIT : { light: { color: LAMP, radius: 220 }, glow: true }) }).prop("lantern_stone", 9, 21, { z: UPHIGH, ...(dawn ? UNLIT : { light: { color: LAMP, radius: 220 }, glow: true }) });
  if (!dawn) m.light(13.5, 15, GLOOMY, 420);
  m.event("Way down", 13, 23, step([se("stairs"), go(M.loft, 13, 4, DOWN)]));
  if (dawn) {
    m.event("Sunrise", 0, 0, page("", [
      { t: "access", kind: "menu", enabled: false }, wait(50), se("magic"), say("Mira", "It works. Look how far it reaches!"),
      steps("player", "down", "down"), wait(20), say("Mira", "And there's the sun. Right on time."),
      balloon("player", 4), tell("Down on the beach, tiny people are waving."), say("Mira", "Come on. A hundred and twelve steps.", "Last one down makes breakfast!"),
      { t: "access", kind: "menu", enabled: true }, self(), se("stairs"), go(M.dawn, 27, 17, UP),
    ], { trigger: "auto", priority: "below", through: true }), gone({ selfSw: "A" }), gone({ switchId: S.ending }));
    m.event("The Lamp", 13, 14, page("crystal", [tell("The Whispering Crystal hums in its cradle,", "warm and steady.")]));
    m.event("Telescope", 20, 16,
      page("", [tell("Far to the east, white water turns in circles.", "Beyond it, islands. Lots of islands.")]),
      page("", [tell("The sea lies flat and blue, all the way out.", "You can count the islands now.")], { cond: { switchId: S.calm } }));
    return m.map;
  }
  m.event("Telescope", 20, 16, page("", [tell("Fog, fog, and more fog.")]));
  m.event("The Gloom", 13, 17, page("mon_demon", [
    { t: "music", theme: "none" }, shake(5, 40), se("dark"),
    say("The Gloom", "Another little light...", "How \\c[3]delicious\\c[0]."),
    say("Mira", "That is a LOT of teeth."),
    fight(TROOP.gloom, [
      se("holy"), flash("#ffffff", 60), say("The Gloom", "Too... bright..."), sw(S.gloom), { t: "questSetObj", questId: Q.light, objIndex: 2, value: 1 },
      tell("The Gloom tears apart like mist", "and pours away over the railing, into the sea."), say("Mira", "The lamp! Quick, while it's gone!"),
    ], { escape: false }),
  ], { trigger: "touch" }), gone({ switchId: S.gloom }));
  m.event("The Lamp", 13, 14,
    page("", [tell("The Gloom is wrapped around the empty lamp.", "You can't reach it.")]),
    page("", [
      tell("The great lamp is empty and cold."), { t: "item", kind: "item", id: ITEM.crystal, op: "sub", val: 1 }, se("magic"), wait(30),
      say("Mira", "It fits! Ready? Together. One, two..."), { t: "music", theme: "none" }, se("holy"), flash("#fff6c8", 90),
      sw(S.lit), { t: "questSetObj", questId: Q.light, objIndex: 3, value: 1 }, go(M.topDawn, 13, 18, UP),
    ], { cond: { switchId: S.gloom } }));
  return m.map;
}

// ============================== 8. The layers-and-zones lesson map ==============================
/** The map the guides use to explain layers, zones and automap rules. Nobody
 *  visits it while playing, so its doors only talk. */
function lesson() {
  const map = copy(JSON.parse(read("tests-e2e/fixtures/atlas-quest.json")).maps[4]);
  map.id = M.lesson;
  map.name = "Lesson: Layers and Zones";
  map.folderId = 1;
  map.music = "ost:morning-at-millbrook";
  map.events = map.events.map((e) => ({ ...e, pages: [{ ...e.pages[0], cond: when(),
    commands: e.name === "Sign" || /sign/i.test(e.name) ? e.pages[0].commands : [say("", "This map is a lesson. Open it in the editor", "to see how its layers and zones are made.")] }] }));
  for (const z of map.zones || []) if (z.transfer) z.transfer = { mapId: M.village, x: 19, y: 25, dir: UP };
  for (const z of map.zones || []) if (z.encounter) z.encounter = { troops: [TROOP.slime], rate: 14 };
  return map;
}

// ------------------------------- database additions -------------------------------

const put = (list, entry) => { const i = list.findIndex((e) => e.id === entry.id); if (i < 0) list.push(entry); else list[i] = entry; };
const stats = (mhp, atk, def, mat, mdf, agi) => ({ mhp, atk, def, mat, mdf, agi });
put(project.items, { id: ITEM.crystal, name: "Whispering Crystal", icon: 52, price: 0, hp: 0, mp: 0, keyItem: true, desc: "It sings, very softly. It belongs in a lighthouse." });
put(project.enemies, { id: 13, name: "Stone Guardian", boss: true, sprite: "golem", color: "#7f9fc0", stats: stats(190, 13, 13, 8, 9, 5), exp: 90, gold: 120, actions: [{ skillId: 0, weight: 5 }, { skillId: 10, weight: 3 }] });
put(project.enemies, { id: 14, name: "The Gloom", boss: true, sprite: "demon", color: "#5a4a9a", stats: stats(460, 18, 13, 16, 12, 11), exp: 200, gold: 0, actions: [{ skillId: 0, weight: 4 }, { skillId: 12, weight: 3 }, { skillId: 9, weight: 2 }],
  traits: [{ type: "element", key: "fire", value: 150 }] });
put(project.enemies, { id: 15, name: "Shore Crab", sprite: "crab", color: "#d8714f", stats: stats(60, 16, 14, 4, 6, 8), exp: 24, gold: 30, actions: [{ skillId: 0, weight: 5 }] });
// The spell-casters stand behind the fighters.
for (const [id, row] of [[1, "front"], [2, "back"], [3, "back"], [4, "front"]]) project.actors.find((a) => a.id === id).row = row;
// Who they are, and what stays with them in any class (the Status menu shows it).
for (const [id, nickname, profile, trait] of [
  [1, "Keeper of the Shore", "Grew up beside the lighthouse and knows every rock on the beach.", ["state", "1", 75]],
  [2, "Storm Watcher", "Counts the seconds between lightning and thunder, just for fun.", ["element", "thunder", 80]],
  [3, "Village Healer", "Has a cure for everything, and most of them taste of mint.", ["special", "recovery", 110]],
  [4, "Quick Fingers", "Always gone a moment before the trouble starts.", ["special", "evadeChance", 4]],
]) Object.assign(project.actors.find((a) => a.id === id), { nickname, profile, traits: [{ type: trait[0], key: trait[1], value: trait[2] }] });
put(project.states, { id: 8, name: "Float", icon: 15, color: "#a8dcff", restrict: "none", hpTurn: 0, minTurns: 3, maxTurns: 5, removeAtEnd: true, motion: "float", traits: [{ type: "special", key: "evadeChance", value: 20 }] });
const troop = (id, name, enemies, pages = [], more = {}) => put(project.troops, { id, name, enemies, pages, ...more });
const BOSS = { music: "ost:the-iron-regent" }, LAST_BOSS = { music: "ost:crown-of-the-last-hour" };
// Gentle enough for a first game: no single hit can knock out a hero who is
// at full health. The woods come first, then the cave's spell-casters.
for (const [id, mat] of [[4, 5], [10, 12], [11, 12]]) project.enemies.find((e) => e.id === id).stats.mat = mat;
project.enemies.find((e) => e.id === 2).stats.atk = 9;
const wolf = project.enemies.find((e) => e.id === 7);
wolf.stats.atk = 13;
wolf.actions = [{ skillId: 0, weight: 5 }];
troop(TROOP.twoBats, "Two Bats", [2, 2]);
troop(TROOP.wolf, "Dusk Wolf", [7]);
troop(TROOP.caps, "Gloomcaps", [8, 1]);
troop(TROOP.shards, "Shardling", [11]);
troop(TROOP.guardian, "Stone Guardian", [13], [{ cond: { enemyHpBelow: { index: 0, pct: 50 } }, span: "battle", commands: [say("Stone Guardian", "Y O U   A R E   S T R O N G .", "G O O D .")] }], BOSS);
troop(TROOP.gloom, "The Gloom", [14], [{ cond: { enemyHpBelow: { index: 0, pct: 50 } }, span: "battle", commands: [say("The Gloom", "Put... that... out!"), say("Mira", "It's shrinking! Keep going!")] }], LAST_BOSS);
troop(TROOP.slime, "Slime", [1]);
troop(TROOP.imps, "Cinder Imps", [10, 2]);
troop(TROOP.crabs, "Shore Crabs", [15, 15]);

const blankQuest = { visible: true, startReqs: [], failConditions: [], rewards: [], failEffects: [], failText: "", nextQuestIds: [], autoStartNext: false, allowRestartOnFail: false, canAbandon: false };
const goal = (label, count = 1) => ({ kind: "event", label, count, enemyId: 0, itemKind: "item", id: 0, targetMapId: 0, targetEventId: 0, consumeOnComplete: false });
project.quests = [
  { ...blankQuest, id: Q.light, name: "The Dark Lighthouse", category: "main", shortDesc: "Bring a new light to Driftwood Shore.",
    desc: "The lighthouse has lost its crystal. Wake the three rune stones in the woods, find another crystal in Whispering Cave, and carry it to the shore.",
    objectives: [goal("Wake the rune stones", 3), goal("Find the Whispering Crystal"), goal("Defeat the Gloom"), goal("Light the lighthouse")], rewards: [{ kind: "gold", amount: 500 }] },
  { ...blankQuest, id: Q.tonic, name: "Tilda's Cough", category: "side", shortDesc: "Bring Tilda a Potion.",
    desc: "The fog has given Tilda a cough. Poppy sells Potions at her stall in the square.",
    objectives: [{ kind: "fetch", label: "Bring Tilda a Potion", count: 1, enemyId: 0, itemKind: "item", id: ITEM.potion, targetMapId: 0, targetEventId: 0, consumeOnComplete: true }],
    rewards: [{ kind: "exp", amount: 20 }, { kind: "item", itemKind: "item", id: ITEM.ether, count: 2 }] },
  { ...blankQuest, id: Q.wolves, name: "Wolves in the Fog", category: "side", shortDesc: "Chase off two dusk wolves.",
    desc: "Two dusk wolves have made a den in the south-east of the woods, beside a rune stone. Hunter Vale will pay to see them gone.",
    objectives: [{ ...goal("Defeat dusk wolves", 2), kind: "kill", enemyId: 7 }], rewards: [{ kind: "exp", amount: 45 }, { kind: "gold", amount: 100 }] },
  { ...blankQuest, id: Q.cat, name: "Come Home, Biscuit", category: "side", shortDesc: "Find Pip's cat in the woods.",
    desc: "Pip's cat Biscuit ran into the woods after a glowing bug. He is ginger, round and fond of naps.",
    objectives: [goal("Find Biscuit")], rewards: [{ kind: "exp", amount: 20 }, { kind: "item", itemKind: "item", id: ITEM.apple, count: 1 }] },
];

// ------------------------------- chapter two -------------------------------
const two = chapterTwo({ lever: pulled, barrier, MapMaker, project, T, S, V, Q, M, ITEM, TROOP, DOWN, LEFT, RIGHT, UP, DOOR, UNLIT, room, innCounter,
  page, gone, step, say, tell, se, wait, sw, self, go, give, gold, ask, iff, on, flash, shake, balloon, steps, fight, savePoint, chest, sign, creature,
  put, stats, troop, blankQuest, goal, icon, BOSS, LAST_BOSS });
function captainJory(m) { two.captainJory(m); }
two.database();
// Gear that does more than add numbers.
for (const [id, type, key, value] of [[8, "special", "evadeChance", 3], [10, "element", "thunder", 80], [11, "element", "ice", 80]])
  project.armors.find((a) => a.id === id).traits = [{ type, key, value }];
for (const list of ["weapons", "armors"]) project[list].sort((a, b) => a.id - b.id);
project.quests.push(...two.quests);

// ------------------------------- the whole game -------------------------------
const named = (names, size = 50) => { const out = new Array(size).fill(""); for (const [i, n] of Object.entries(names)) out[i - 1] = n; return out; };
Object.assign(project.system, {
  title: "Atlas Quest", startMapId: M.village, startX: 19, startY: 25, startDir: UP, party: [1], startGold: 150,
  followers: true, autosave: true, battleView: "side",
  // Large widescreen, and flat pictures that face the screen so nobody looks squashed.
  screenWidth: 1280, screenHeight: 720, billboard: { characters: "screen", props: "screen" },
  vehicles: { ...(project.system.vehicles || {}), boat: { charset: "boat", mapId: 0, x: 0, y: 0, music: "ost:above-the-weather" } },
  switches: named({ [S.intro]: "Story has begun", [S.runes]: "Cave is open", [S.flames]: "Cave flames are out", [S.crystal]: "Have the crystal", [S.gloom]: "Gloom defeated", [S.lit]: "Lighthouse is lit", [S.ending]: "Ending seen",
    [S.curtain]: "Stairwell lanterns lit", [S.boat]: "Have the boat", [S.marnie]: "Met Marnie", [S.tide]: "Tide wheel turned", [S.grotto]: "Grotto gate is open", [S.tongue]: "Have the bell's tongue", [S.ready]: "Bell is mended", [S.calm]: "Whirlpools are gone" }),
  variables: named({ [V.runes]: "Rune stones awake", [V.levers]: "Levers pulled", [V.lanterns]: "Lanterns lit", [V.silk]: "Sea silk found" }),
});
project.system.textSound = { se: "talk", pitch: 100, vary: 14, vol: 60 };
project.system.music = { title: "ost:where-the-map-ends", battle: "ost:crossed-blades" };
// No minimap in this game, so the quest list takes its corner.
project.system.hudDesign = { enabled: true, widgets: [{ id: "quests", type: "quests", x: 70, y: 2, w: 28, h: 32, visible: true, label: "", questLimit: 3 }] };
project.assets = { ...project.assets, tiles: Object.fromEntries(TILES.slice(59 - 1).map((t, i) => [t && t.key, i + 58]).filter(([k]) => k && k.startsWith("atlas:"))) };
project.mapFolders = [{ id: 1, name: "Lessons", parentId: null }];
project.maps = [village(), inn(), cottage(), woods(), cave(), shore(M.shore, false), shore(M.dawn, true), lesson(),
  groundFloor(), stairwell(), loft(), gallery(M.top, false), gallery(M.topDawn, true), ...two.maps()];
project.commonEvents = [];
// Some creatures are bigger than a person.
project.assets.charSizes = { mon_turtle: 2.2, mon_demon: 1.5, mon_serpent: 1.3 };

numberTiles(project);
writeFileSync(file, print(project, "") + "\n");
const count = (f) => project.maps.reduce((n, map) => n + f(map), 0);
console.log(`[atlas-quest] wrote ${project.maps.length} maps, ${count((x) => x.events.length)} events and ${count((x) => (x.build ? x.build.pieces.length : 0))} 3D pieces`);
