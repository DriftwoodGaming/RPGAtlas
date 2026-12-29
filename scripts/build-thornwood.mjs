/* RPGAtlas — scripts/build-thornwood.mjs
   Builds the second sample game, Thornwood.json: a short adventure that is fought right on
   the map (Action Combat). Every place teaches one or two things: striking, guarding,
   dodging, a bow that reaches over water, enemies of every character, and a boss who
   changes as he weakens.

       node scripts/build-thornwood.mjs

   Same input, same output. Only art, sound and database entries that ship with the app are
   used. tests-unit/thornwood.test.ts walks its maps. GPL-3.0-or-later (see LICENSE). */

import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { MapMaker, page, gone, step, say, tell, se, wait, sw, self, go, give, ask, iff, flash, shake, balloon, steps, savePoint, chest, sign, lever, barrier, lockedDoor, VOICES, copy, stock, root, print, numberTiles, DOWN, LEFT, RIGHT, UP } from "./sample-kit.mjs";

const project = copy(stock);
const S = { intro: 1, dummies: 2, popper: 3, fern: 4, bridge: 5, pepper: 6, forest: 7, lever: 8, key: 9, talk: 10, won: 11, ending: 12, keep: 13, hint: 14, withered: 15 };
const V = { dummies: 1, hearts: 2 };
const M = { yard: 1, meadow: 2, wood: 3, keep: 4, throne: 5, dawn: 6 };
const Q = { king: 1 };
const HILDA = "Captain Hilda", KING = "The Thorn King";
const GATE = ["gate_left", "gate_right"];

// Everyone has a sound of their own while their words appear.
Object.assign(VOICES, {
  "": { voice: "talk_type", voiceVary: 6 },
  [HILDA]: { voicePitch: 84, voiceVary: 8 }, Fern: { voicePitch: 122 }, Pepper: { voicePitch: 142, voiceVary: 24 },
  Bo: { voice: "talk_deep", voicePitch: 105 }, Bram: { voicePitch: 72, voiceVary: 6 }, Farmer: { voicePitch: 90 }, Girl: { voice: "talk_small", voicePitch: 104 },
  Dog: { voice: "off" }, Grandma: { voice: "talk_old", voicePitch: 112 }, [KING]: { voice: "talk_monster", voicePitch: 74, voiceVary: 18 },
});

// ------------------------------- the database -------------------------------
const named = (list, name) => {
  const found = project[list].find((x) => x.name === name);
  if (!found) throw new Error("Nothing called " + name + " in " + list);
  return found;
};
/** One more enemy, made from a built-in one. */
function foe(from, name, more) {
  const id = Math.max(...project.enemies.map((e) => e.id)) + 1;
  const base = copy(named("enemies", from));
  delete base.drops;
  project.enemies.push({ ...base, traits: [], actions: [{ skillId: 0, weight: 5 }], ...more, id, name, stats: { ...base.stats, ...(more.stats || {}) } });
  return id;
}
foe("Scarecrow", "Straw Dummy", { exp: 4, gold: 0, stats: { mhp: 70, atk: 1, def: 4 }, map: { kind: "dummy" } });
foe("Pumpkin Fiend", "Seed Popper", { exp: 10, gold: 10, stats: { mhp: 60, atk: 12, def: 5 }, map: { kind: "turret", attacks: ["shot"], pace: 1, sight: 7 } });
foe("Shardling", "Bridge Orb", { exp: 0, gold: 0, stats: { mhp: 1, atk: 1, def: 1 }, map: { kind: "dummy" } });
foe("Sewer Rat", "Pocket Rat", { exp: 12, gold: 150, stats: { mhp: 30 }, map: { kind: "coward", sight: 6 } });
foe("Snapping Plant", "Thorn Heart", { exp: 60, gold: 40, stats: { mhp: 120, atk: 17, def: 8 }, map: { kind: "turret", attacks: ["spread"], push: 0, steady: true, sight: 6 } });
foe("Goblin Sneak", "Goblin Archer", { exp: 18, gold: 24, map: { kind: "archer" } });
foe("Clockwork Guard", "Rusty Guard", { exp: 40, gold: 45, stats: { mhp: 110, atk: 24, def: 15 }, map: { kind: "patroller", push: 0, steady: true, pace: 1 } });
foe("Black Knight", "The Key Keeper", { exp: 90, gold: 100, stats: { mhp: 260, atk: 27, def: 16 }, map: { kind: "guard", attacks: ["strike", "charge"], sight: 6, leash: 8, steady: true } });
foe("Old Treant", "The Thorn King", {
  exp: 400, gold: 0, boss: true, stats: { mhp: 1250, atk: 27, def: 17, mat: 20, mdf: 14 }, traits: [{ type: "element", key: "fire", value: 140 }],
  map: { kind: "boss", attacks: ["slam", "spread"], speed: 2, music: "ost:crown-of-the-last-hour", phases: [
    { below: 70, say: "Grow, my little ones!", helper: named("enemies", "Snapping Plant").id, count: 2 },
    { below: 40, say: "ENOUGH! The wood is MINE!", attacks: ["charge", "ring", "slam"], speed: 4, pace: 3 },
  ] },
});

const cast = [
  { id: 1, name: "Robin", classId: 1, charset: "hero", weaponId: 1, armorId: 1, nickname: "Newest Warden", profile: "Passed the written exam at the third try. Better with a sword than with a pencil." },
  { id: 2, name: "Fern", classId: 6, charset: "ranger", weaponId: named("weapons", "Hunting Bow").id, armorId: 1, nickname: "Never Misses", profile: "Can hit an apple from sixty steps. Then eats the apple." },
  { id: 3, name: "Pepper", classId: 2, charset: "mage", weaponId: named("weapons", "Bronze Wand").id, armorId: 3, nickname: "Hot Head", profile: "Learned fire magic to toast marshmallows. It got out of hand." },
];
project.actors = cast.map((a) => ({ level: a.id === 1 ? 1 : a.id === 2 ? 2 : 4, ...a }));

const goal = (label, count = 1) => ({ kind: "event", label, count, enemyId: 0, itemKind: "item", id: 0, targetMapId: 0, targetEventId: 0, consumeOnComplete: false });
project.quests = [{
  id: Q.king, name: "The Warden's Trial", category: "main", visible: true, shortDesc: "Stop the Thorn King.",
  desc: "The Thornwood has woken up, and its thorns creep closer every night. Learn to fight in the yard, find the Thorn King in the old keep, and send him back to sleep.",
  startReqs: [], failConditions: [], failEffects: [], failText: "", nextQuestIds: [], autoStartNext: false, allowRestartOnFail: false, canAbandon: false,
  objectives: [goal("Finish the training yard"), goal("Cross the river"), goal("Destroy the Thorn Hearts", 3), goal("Open the old keep"), goal("Defeat the Thorn King")],
  rewards: [{ kind: "gold", amount: 500 }],
}];
const done = (objIndex) => ({ t: "questAdvanceObj", questId: Q.king, objIndex, amount: 1 });

// ------------------------------- event words -------------------------------
/** An enemy that is fought where it stands. `more.own` is what this one does differently
 *  from its entry under Database > Enemies > On the map. */
function enemy(m, name, x, y, { own, gone: after = "ever", back, commands = [], cond, label = name, charset, dir } = {}) {
  const e = named("enemies", name);
  const pg = page(charset || WALK[name] || "slime_blob", commands, { cond, dir });
  pg.combat = { enabled: true, enemyId: e.id, rewards: true, gone: after, ...(back ? { back } : {}), ...(own ? { own } : {}), ...(commands.length ? { runs: true } : {}) };
  return m.event(label, x, y, pg);
}
const WALK = {
  Slime: "slime_blob", Wasp: "mon_wasp", "Wild Boar": "mon_boar", Gloomcap: "mon_shroom", "Dusk Wolf": "wolf_wild", "Goblin Archer": "goblin", "Goblin Sneak": "goblin", "Web Spider": "mon_spider",
  Boneguard: "skeleton", Shardling: "mon_crystal", "Horned Beetle": "mon_beetle", "Straw Dummy": "mon_scarecrow", "Seed Popper": "mon_pumpkin", "Bridge Orb": "orb", "Pocket Rat": "mon_rat",
  "Thorn Heart": "mon_plant", "Rusty Guard": "mon_clockwork", "The Key Keeper": "dark_knight", "The Thorn King": "mon_treant",
};
/** Words for whoever opens the map in the editor. Nobody meets them while playing. */
const note = (m, ...lines) => m.event("NOTE: read me in the editor", 0, 0, page("", lines.map((l) => tell(l)), { priority: "below", through: true }));
const exit = (m, name, spots, mapId, x, y, dir, cond) => { for (const [ex, ey, dx = 0, dy = 0] of spots) m.event(name, ex, ey, step([go(mapId, x + dx, y + dy, dir)], cond)); };

// ============================== 1. The Wardens' Yard (and 6., the morning after) ==============================
function yard(id, dawn) {
  const m = new MapMaker(id, dawn ? "Wardens' Yard, the Morning After" : "Wardens' Yard", 36, 30, "grass", { music: dawn ? "ost:the-promise-we-kept" : "ost:morning-at-millbrook", ambience: [{ key: "builtin:forest", vol: 0.35 }] })
    .look(dawn ? "sunset" : "morning", { tilt: 42, bloom: 0.35, materials: true, ssao: 0.4, vignette: 0.2, weather: "motes" });
  m.blob("clover", 8, 13, 5, 3).blob("meadow", 28, 12, 5, 3).blob("flowers", 29, 26, 4, 2).blob("meadow", 8, 5, 5, 3).blob("clover", 28, 4, 5, 3);
  m.road("path", [[17, 0], [17, 29]], 2);
  m.ground("straw", 11, 19, 14, 4).keep(10, 18, 16, 6).ground("dirt", 13, 9, 10, 7).keep(12, 9, 12, 8).keep(15, 1, 6, 7);
  // A footpath to each front door, and nothing in front of them.
  m.road("path", [[4, 22], [4, 24], [16, 24]], 1).road("path", [[29, 21], [29, 24], [19, 24]], 1).keep(2, 22, 8, 3).keep(27, 21, 5, 3).keep(13, 28, 10, 2).keep(24, 28, 5, 2);

  // Three hedges cross the whole map, each with one gate.
  for (const y of [17, 8, 2]) m.block("wall_hedge", "wall_hedge", 0, y, 17, 1, 1, { name: "Hedge" }).block("wall_hedge", "wall_hedge", 19, y, 17, 1, 1, { name: "Hedge" });
  m.put("smithy", 3, 19).put("house-log", 27, 18);
  m.prop("weapon_rack", 12, 18).prop("armor_stand", 23, 18).prop("archery_target", 24, 18).prop("flagpole", 15, 25).prop("bunting", 20, 18).prop("bench_wood", 21, 26).prop("barrel", 10, 25).prop("crate_stack", 24, 25);
  lockedDoor(m, "Smithy door", 4, 21, "The door is firmly locked.", "\"Shop outside. Swords inside. Hands off.\"");
  lockedDoor(m, "Lodge door", 29, 20, "The door is firmly locked.", "Somebody inside is snoring.");
  m.props("hay_bale", [11, 18], [22, 18]).props("lantern_post", [16, 27], [19, 27], [16, 7], [19, 7]).props("fence_log", [12, 9], [23, 9]).prop("hay_roll", 13, 15).prop("pumpkin", 22, 15).prop("pumpkin", 21, 9).prop("pumpkin", 14, 9);

  if (dawn) {
    m.event("Homecoming", 0, 1, page("", [
      { t: "access", kind: "menu", enabled: false }, wait(30), steps("player", "up", "up"),
      say(HILDA, "Look at the wood! The thorns are gone.", "There are \\c[2]flowers\\c[0] on the old keep."),
      say("Pepper", "I may have burned some of the flowers.", "Sorry. Habit."),
      say("Fern", "And the King is an ordinary tree again.", "I left him an apple."),
      say(HILDA, "\\n[1], you finished the Warden's Trial.", "From today you may leave out the word \"newest\"."),
      se("levelup"), flash("#fff4c8", 40), { t: "questComplete", questId: Q.king },
      { t: "scrollText", text: "THORNWOOD\n\nA sample game made with RPGAtlas\n\n\nEverything in it was made with the tools you have:\nopen a map, double-click an enemy\nand see how it was set up.\n\n\nThank you for playing!" },
      ask(["Look around", "Back to the title"], [tell("Take your time. The slimes in the meadow would like a word.")], [{ t: "totitle" }]),
      { t: "access", kind: "menu", enabled: true }, sw(S.ending),
    ], { trigger: "auto", priority: "below", through: true }), gone({ switchId: S.ending }));
    m.event(HILDA, 17, 22, page("knight", [say(HILDA, "Rest a little, Warden. You earned it.")]));
    m.event("Bo", 14, 23, page("blacksmith", [say("Bo", "You bent my best sword on a TREE?", "...I'm so proud.")], { dir: RIGHT }));
    for (const [name, who, x, y, line] of [["Farmer", "farmer", 20, 23, "My cabbages have stopped biting! Thank you!"], ["Girl", "girl", 22, 22, "I want to be a Warden too!"], ["Dog", "dog", 13, 21, "Woof!"], ["Grandma", "grandma", 21, 25, "In my day we did it without dodging, dear."]])
      m.event(name, x, y, page(who, [say(name, line)], { dir: DOWN }));
    exit(m, "To the meadow", [[17, 0], [18, 0, 1]], M.meadow, 8, 28, UP);
  } else {
    note(m, "This yard teaches one thing at a time. Each gate waits for a switch.",
      "The dummies and the Seed Popper are ordinary events with \"Enemy on the map\" switched on. Their commands run when they are beaten: they count, and the last one opens the gate.",
      "How an enemy behaves everywhere is set in Database > Enemies > On the map. One event can still differ: open it and press \"Change what it does...\".");
    m.event("Opening", 0, 1, page("", [
      { t: "access", kind: "menu", enabled: false }, wait(30), steps("player", "up", "up"),
      say(HILDA, "\\n[1]! Late for your own trial.", "Never mind. The thorns won't wait, so neither will we."),
      say(HILDA, "The \\c[2]Thornwood\\c[0] has woken up. Every night", "it creeps closer, and there's a King in the middle of it."),
      say(HILDA, "But first, the basics. Those three straw dummies", "said something rude about your boots."),
      say(HILDA, "Press \\input[attack] to strike. Press it again and again", "for more strokes, and \\c[2]hold it\\c[0] for a strong one."),
      { t: "questStart", questId: Q.king }, { t: "access", kind: "menu", enabled: true }, sw(S.intro),
    ], { trigger: "auto", priority: "below", through: true }), gone({ switchId: S.intro }));
    m.event(HILDA, 20, 24,
      page("knight", [say(HILDA, "Strike with \\input[attack]. Hold it for a strong attack.", "Three dummies. Off you go!")], { dir: LEFT }),
      page("knight", [say(HILDA, "Well struck! The gate is open.", "Up there you'll learn about \\c[2]not\\c[0] getting hit.")], { cond: { switchId: S.dummies }, dir: LEFT }),
      page("knight", [say(HILDA, "Go north, through Clover Meadow.", "And listen to Fern. She sees everything.")], { cond: { switchId: S.popper }, dir: LEFT }));
    const last = [{ t: "var", id: V.dummies, op: "add", val: 1 }, iff({ kind: "var", id: V.dummies, cmp: ">=", val: 3 },
      [sw(S.dummies), se("door"), say(HILDA, "That will teach them! The gate is open.", "Walk north, and read the sign.")])];
    for (const [x, y] of [[14, 21], [17, 20], [21, 21]]) enemy(m, "Straw Dummy", x, y, { commands: last });
    barrier(m, "Training Gate", GATE, [[17, 17], [18, 17]], S.dummies, ["The gate stays shut until all three", "dummies have had enough."]);

    // The second lesson: a popper that spits seeds straight at whoever comes near.
    sign(m, 20, 15, "Hold \\input[guard] to guard: you only take a little from the front.", "Guard \\c[2]at the last moment\\c[0] and the seed flies right back!");
    enemy(m, "Seed Popper", 17, 10, { commands: [sw(S.popper), done(0), se("door"), tell("The Seed Popper gives up with a small, sad pop.", "The second gate is open.")] });
    barrier(m, "Second Gate", GATE, [[17, 8], [18, 8]], S.popper, ["\"Beat the Seed Popper first.\"", "Someone has drawn a pumpkin on the gate."]);
    m.event("Fern", 19, 4,
      page("ranger", [
        say("Fern", "There you are! I'm Fern. I'll come along,", "my arrows reach where your sword doesn't."),
        { t: "party", op: "add", actorId: 2 }, se("levelup"), tell("Fern joined the party!"),
        say("Fern", "Press \\input[switchHero] and I take the lead. Press it again", "to change back. We fight beside each other either way."),
        say("Fern", "And press \\input[dodge] to jump out of the way.", "The boars in the meadow are \\c[2]very\\c[0] direct."), sw(S.fern), se("door"),
      ], { dir: DOWN }),
      gone({ switchId: S.fern }));
    barrier(m, "Third Gate", GATE, [[17, 2], [18, 2]], S.fern, ["Fern is waving. She wants a word", "before you leave."]);
    const wares = [{ kind: "item", id: 1 }, { kind: "item", id: 3 }, { kind: "item", id: 5 }, { kind: "weapon", id: 107 }, { kind: "weapon", id: 125 }, { kind: "armor", id: 145 }, { kind: "armor", id: 133 }];
    m.event("Bo's Forge", 7, 22, page("blacksmith", [say("Bo", "Swords, shields, potions. All sharp.", "Except the potions."), { t: "shop", goods: wares }]));
    m.event("Bram", 24, 23, page("guard", [say("Bram", "Skills and potions sit on \\input[quick1] to \\input[quick4].", "Choose them under \\c[2]Quick Slots\\c[0] in the menu (\\input[cancel])."), say("Bram", "In a fight there's no time to read a menu.", "Trust me. I tried.")], { dir: LEFT }));
    exit(m, "To the meadow", [[17, 0], [18, 0, 1]], M.meadow, 8, 28, UP);
  }
  savePoint(m, 26, 26);
  m.keep(24, 25, 4, 3).keep(7, 25, 3, 3);
  m.hem(["oak", "maple", "oak", "birch"], 2);
  m.scatter(["bush", "bush_flower", "rock_small", "daisies", "fern", "poppies", "bush_berry"], 3, 2, 30, 26, 0.1, ["grass", "clover", "meadow", "flowers"]);
  return m.map;
}

// ============================== 2. Clover Meadow ==============================
function meadow() {
  const m = new MapMaker(M.meadow, "Clover Meadow", 44, 30, "meadow", { music: "ost:the-long-way-home", ambience: [{ key: "builtin:forest", vol: 0.35 }] })
    .look("morning", { tilt: 42, bloom: 0.35, materials: true, ssao: 0.4, vignette: 0.2 });
  note(m, "Slimes come back after a minute, so nobody can get stuck without experience. See \"When beaten\" in their events.",
    "The orb across the river is an enemy with 1 HP that only an arrow can reach. When it is beaten its commands turn on a switch, and the flames on the bridge go out.",
    "The Pocket Rat has the character Coward: it runs, and pays well.");
  m.blob("clover", 12, 20, 7, 5).blob("grass", 14, 8, 8, 5).blob("flowers", 5, 12, 3, 3).blob("clover", 37, 7, 5, 4).blob("grass", 36, 22, 6, 5).blob("lavender", 20, 25, 4, 3);
  m.ground("water", 26, 0, 4, 30).ground("beach", 25, 0, 1, 30).ground("beach", 30, 0, 1, 30).keep(25, 0, 6, 30);
  m.put("bridge-wood", 25, 13);
  m.road("path", [[8, 14], [8, 29]], 2).road("path", [[8, 13], [24, 13]], 2).road("path", [[31, 13], [43, 13]], 2);
  exit(m, "To the yard", [[8, 29], [9, 29, 1]], M.yard, 17, 1, DOWN, {});

  enemy(m, "Slime", 7, 22, { gone: "back", back: 60 });
  enemy(m, "Slime", 12, 20, { gone: "back", back: 60 });
  enemy(m, "Slime", 13, 11, { gone: "back", back: 60 });
  enemy(m, "Slime", 18, 16, { gone: "back", back: 60 });
  enemy(m, "Wasp", 17, 9, { own: { power: 80 } });
  enemy(m, "Pocket Rat", 19, 22);
  sign(m, 11, 25, "CLOVER MEADOW", "Slimes: friendly from far away, hungry up close.", "Please dodge responsibly. \\input[dodge]");
  chest(m, 5, 8, give(named("weapons", "Bronze Spear").id, 1, "weapon"), give(1, 2));
  m.event("Hedgehog of Wisdom", 5, 11, page("sheep", [tell("The sheep looks at the chest, then at you.", "A \\c[2]spear\\c[0] reaches further than a sword, but it's narrow.", "How does a sheep know that?")], { move: "random", stay: 2 }));

  // The orb on the far bank.
  sign(m, 22, 12, "The bridge is closed by order of a very old wizard.", "\"To put out my flames, touch my orb.\" (It's across the water.)");
  enemy(m, "Bridge Orb", 31, 10, { commands: [sw(S.bridge), done(1), se("magic"), flash("#8ff0ff", 24), tell("The orb rings like a bell,", "and the flames on the bridge go out.")] });
  barrier(m, "Bridge Flames", "flame", [[27, 13], [27, 14]], S.bridge, ["Much too hot. The \\c[2]orb\\c[0] across the river glows", "in the same color. Could an arrow reach it?"], { play: "fade" });
  const hint = [say("Fern", "See that orb? A sword won't reach it.", "Let me take the lead: \\input[switchHero], stand across from it, \\input[attack]."), sw(S.hint)];
  for (const y of [13, 14]) m.event("Fern's hint", 24, y, step(hint), gone({ switchId: S.hint }), gone({ switchId: S.bridge }));

  // Boars on the other side.
  sign(m, 32, 12, "BOARS AHEAD", "When one lowers its head, step aside or \\input[dodge].", "A boar that hits something hard is dizzy for a while.");
  enemy(m, "Wild Boar", 37, 9, { own: { power: 60 } });
  enemy(m, "Wild Boar", 37, 19, { own: { power: 60 } });
  enemy(m, "Wasp", 40, 16, { own: { power: 80 } });
  for (const [x, y] of [[35, 7], [40, 8], [34, 18], [40, 20], [36, 22]]) m.prop("rock_moss", x, y);
  chest(m, 40, 24, give(named("armors", "Bronze Chainmail").id, 1, "armor"), give(1, 2));
  exit(m, "To the Thornwood", [[43, 13], [43, 14, 0, 1]], M.wood, 1, 19, RIGHT);
  m.keep(32, 6, 9, 5).keep(33, 16, 9, 5).keep(21, 10, 4, 6).keep(31, 9, 2, 3).keep(4, 8, 3, 4).keep(6, 20, 9, 4);
  m.hem(["oak", "birch", "maple", "oak"], 2);
  m.scatter(["oak", "bush_flower", "bush", "tulips", "daisies", "poppies", "rock_small", "birch", "bush_berry", "grass_clump"], 3, 2, 38, 26, 0.13, ["meadow", "grass", "clover", "flowers", "lavender"]);
  return m.map;
}

// ============================== 3. The Thornwood ==============================
function wood() {
  const m = new MapMaker(M.wood, "The Thornwood", 48, 38, "forest_floor", { music: "ost:the-long-way-home", ambience: [{ key: "builtin:forest", vol: 0.5 }] })
    .look("forest", { tilt: 46 });
  note(m, "Three Thorn Hearts keep the gate shut. Each is guarded by another character of enemy: Ambushers in the west, Archers in the north-east, Hunters that call each other in the south.",
    "A heart is a Turret. When it is beaten its commands add 1 to a variable, and at 3 the gate opens.");
  m.blob("moss_ground", 9, 9, 7, 5).blob("leaf_litter", 24, 31, 8, 4).blob("grass", 24, 19, 7, 4).blob("moss_ground", 40, 10, 6, 5).blob("grass", 39, 27, 6, 5);
  m.road("dirt", [[0, 19], [40, 19]], 2).road("dirt", [[23, 6], [23, 31]], 2).road("dirt", [[9, 10], [9, 18]], 2).road("dirt", [[40, 11], [40, 20]], 2).road("dirt", [[24, 11], [40, 11]], 1);
  exit(m, "To the meadow", [[0, 19], [0, 20, 0, 1]], M.meadow, 42, 13, LEFT);

  // Camp in the middle.
  m.put("scene-camp", 26, 15);
  savePoint(m, 22, 17);
  m.event("Pepper", 25, 18,
    page("mage", [
      say("Pepper", "Shh! I'm hiding from the mushrooms.", "They look like dinner until you walk past them."),
      say("Pepper", "The big gate up north listens to three", "\\c[2]Thorn Hearts\\c[0]. No hearts, no gate. Fire helps!"),
      { t: "party", op: "add", actorId: 3 }, se("levelup"), tell("Pepper joined the party!"),
      say("Pepper", "Fireball is on \\input[quick1] when I lead.", "Stand back a little. Or a lot."), sw(S.pepper),
    ], { dir: LEFT }), gone({ switchId: S.pepper }));

  const heart = (x, y) => enemy(m, "Thorn Heart", x, y, { commands: [se("magic"), flash("#c89aff", 24), { t: "var", id: V.hearts, op: "add", val: 1 }, done(2),
    iff({ kind: "var", id: V.hearts, cmp: ">=", val: 3 },
      [sw(S.forest), shake(4, 50), se("rumble"), tell("The last heart goes quiet. A shiver runs through the wood.", "The \\c[2]Thorn Gate\\c[0] in the north has lost its strength!")],
      [tell("The heart goes quiet. \\v[2] of 3.")])] });
  // West: things that hide.
  heart(9, 7);
  enemy(m, "Gloomcap", 8, 12); enemy(m, "Gloomcap", 11, 10);
  enemy(m, "Web Spider", 9, 15, { own: { power: 80 } });
  chest(m, 5, 8, give(named("weapons", "Bronze Mace").id, 1, "weapon"));
  // North-east: arrows from afar.
  heart(41, 8);
  enemy(m, "Goblin Archer", 37, 9); enemy(m, "Goblin Archer", 43, 12); enemy(m, "Goblin Sneak", 33, 12);
  chest(m, 44, 8, give(named("weapons", "Steel Crossbow").id, 1, "weapon"));
  // South: a pack.
  heart(24, 32);
  enemy(m, "Dusk Wolf", 21, 30, { own: { power: 85 } }); enemy(m, "Dusk Wolf", 27, 31, { own: { power: 85 } });
  chest(m, 28, 32, give(named("weapons", "Iron Sword").id, 1, "weapon"), give(1, 2));
  // On the way.
  enemy(m, "Slime", 6, 21, { gone: "back", back: 60 }); enemy(m, "Slime", 14, 18, { gone: "back", back: 60 }); enemy(m, "Wasp", 33, 20);
  enemy(m, "Pocket Rat", 38, 27); chest(m, 42, 28, give(3, 2), give(5, 2));
  sign(m, 5, 18, "THORNWOOD", "West: mushrooms. North-east: goblins. South: wolves.", "Straight ahead: a nice camp fire.");

  // The gate.
  m.block("moss_ground", "cavewall_moss", 0, 3, 23, 2, 2).block("moss_ground", "cavewall_moss", 25, 3, 23, 2, 2);
  // Without its hearts it waits for somebody to come close, so that they see it wither.
  const wither = [sw(S.withered), se("rumble"), shake(3, 40), wait(60), tell("The thorns turn gray, curl up and are gone.")];
  for (const x of [23, 24]) {
    m.event("Thorn Gate", x, 4, page("thorn_wall", [tell("Living thorns, as thick as your arm.", "\\v[2] of 3 Thorn Hearts have been destroyed.")], { trigger: "touch" }),
      page("thorn_wall", wither, { cond: { switchId: S.forest }, trigger: "touch" }),
      page("thorn_wall", [], { cond: { switchId: S.withered }, through: true, play: "openGone", ticks: 100 }));
    m.event("Close to the gate", x, 7, gone(), step(wither, { switchId: S.forest }), gone({ switchId: S.withered }));
  }
  exit(m, "To the keep", [[23, 1], [24, 1, 1]], M.keep, 16, 31, UP);
  m.ground("dirt", 23, 0, 2, 7).keep(22, 0, 4, 9).props("thorns", [21, 6], [26, 6]).props("roots", [20, 5], [27, 5]);
  m.keep(5, 7, 9, 10).keep(33, 7, 12, 7).keep(19, 28, 12, 7).keep(20, 15, 14, 7).keep(36, 25, 8, 5).keep(3, 17, 4, 5);
  m.hem(["pine_dark", "oak", "tree_hollow", "pine", "tree_cursed"], 2);
  m.scatter(["oak", "pine_dark", "fern", "bush_dark", "mushrooms_red", "rock_moss", "stump", "thorns", "fern", "oak", "tree_hollow", "log", "roots", "pine"], 4, 6, 40, 29, 0.36, ["forest_floor", "grass", "moss_ground", "leaf_litter"]);
  return m.map;
}

// ============================== 4. The Old Keep ==============================
/** Rock everywhere except where a room is. */
function halls(m, rooms, top, front, h) {
  const open = new Set();
  for (const [x, y, w, d] of rooms) for (let j = y; j < y + d; j++) for (let i = x; i < x + w; i++) open.add(i + "," + j);
  m.cover((x, y) => !open.has(x + "," + y), () => ({ top, front, h, name: "Wall" }));
}
const glow = (color, radius = 210) => ({ light: { color, radius }, glow: true });
function keep() {
  const m = new MapMaker(M.keep, "The Old Keep", 34, 34, "flagstone", { music: "ost:torches-down", ambience: [{ key: "builtin:cave", vol: 0.4 }] }).look("cave", { tilt: 50, ambient: 0.95 });
  note(m, "Guards return to their post when the player gets away. Rusty Guards patrol and can't be pushed. Shardlings are Turrets. Beetles charge.",
    "The Key Keeper's commands run when he is beaten: that is how an enemy can carry a key.");
  halls(m, [[13, 26, 8, 6], [16, 32, 2, 2], [16, 22, 2, 4], [9, 13, 16, 9], [2, 14, 6, 7], [8, 17, 1, 2], [26, 14, 6, 7], [25, 17, 1, 2], [16, 10, 2, 3], [11, 4, 12, 6], [16, 0, 2, 4]], "cavefloor", "wall_stone_mossy", 2);
  m.ground("carpet_green", 16, 0, 2, 32).ground("cobble_moss", 2, 14, 6, 7).ground("cobble_moss", 26, 14, 6, 7).ground("stone_overgrown", 11, 13, 4, 3).ground("stone_overgrown", 19, 19, 5, 3);
  for (const [x, y] of [[13, 26], [20, 26], [9, 13], [24, 13], [15, 21], [18, 21], [11, 4], [22, 4], [2, 14], [31, 14]]) m.prop("brazier", x, y, glow("#ff9a4a"));
  for (const [x, y] of [[12, 16], [21, 16], [12, 19], [21, 19]]) m.prop("pillar_broken", x, y);
  m.props("thorns", [9, 21], [24, 21], [2, 20], [31, 20], [13, 31], [20, 31]).props("roots", [10, 13], [23, 13]).prop("rubble", 14, 13).prop("bone_pile", 19, 13).prop("coffin", 7, 14).prop("skeleton", 26, 20);
  exit(m, "To the Thornwood", [[16, 33], [17, 33, 1]], M.wood, 23, 7, DOWN);
  savePoint(m, 14, 28);
  sign(m, 19, 28, "OLD KEEP. Visiting hours: never.", "The west wing holds the lever, the east wing the key.");

  enemy(m, "Boneguard", 13, 17, { own: { power: 90 } }); enemy(m, "Boneguard", 20, 17, { own: { power: 90 } });
  enemy(m, "Shardling", 16, 14, { own: { power: 80 } });
  enemy(m, "Rusty Guard", 5, 17, { own: { idle: "updown", roam: 2 } });
  enemy(m, "Horned Beetle", 28, 16, { own: { power: 80 } });
  enemy(m, "The Key Keeper", 29, 18, { dir: LEFT, commands: [se("item"), give(1, 2), sw(S.key), tell("The Key Keeper salutes, and falls to pieces.", "You found the \\c[2]Keep Key\\c[0] and two Potions!")] });
  lever(m, 3, 15, [sw(S.lever), wait(24), se("fire"), tell("Something hisses in the middle hall.", "The flames in front of the north gate are out!")], { switchId: S.lever }, "The lever is already down.");
  barrier(m, "Keep Flames", "flame", [[16, 12], [17, 12]], S.lever, ["Far too hot. A pipe runs from the flames", "to the \\c[2]west wing\\c[0]."], { play: "fade" });
  for (const x of [16, 17]) m.event("Keep Gate", x, 10,
    page("gate_iron", [se("knock"), tell("Locked. The \\c[2]Key Keeper\\c[0] in the east wing", "has the key, and he isn't the sharing kind.")], { trigger: "touch" }),
    page("gate_iron", [se("unlock"), sw(S.keep), done(3), wait(20), se("rumble"), wait(70)], { cond: { switchId: S.key }, trigger: "touch" }),
    page("gate_iron", [], { cond: { switchId: S.keep }, through: true, play: "openGone", ticks: 90 }));
  chest(m, 3, 18, give(named("weapons", "Steel Spear").id, 1, "weapon"), give(3, 1));
  chest(m, 31, 17, give(named("armors", "Steel Helm").id, 1, "armor"));

  // A quiet room before the storm.
  savePoint(m, 13, 7);
  chest(m, 20, 6, give(named("weapons", "Flame Sword").id, 1, "weapon"));
  chest(m, 22, 7, give(1, 3), give(3, 2));
  sign(m, 19, 4, "The Flame Sword unleashes fire by itself.", "Kings made of wood dislike it very much.");
  m.event("Fern's advice", 16, 8, step([say("Fern", "He's in there. When the ground turns \\c[10]red\\c[0],", "don't be standing on it."), self()]), gone({ selfSw: "A" }));
  m.event("Fern's advice", 17, 8, step([say("Pepper", "And if I fall over, go on with somebody else.", "Then poke me with a Potion. Afterwards."), self()]), gone({ selfSw: "A" }));
  exit(m, "To the throne", [[16, 0], [17, 0, 1]], M.throne, 12, 19, UP);
  return m.map;
}

// ============================== 5. The Thorn Throne ==============================
function throne() {
  const m = new MapMaker(M.throne, "The Thorn Throne", 26, 22, "stone_overgrown", { music: "ost:torches-down", ambience: [{ key: "builtin:cave", vol: 0.3 }] }).look("cave", { tilt: 50, ambient: 0.9 });
  note(m, "The King is one event with two pages. On the first he only stands there. The talk turns on a switch, and the second page is the enemy.",
    "His phases (helpers at 70%, rage at 40%) are in Database > Enemies > The Thorn King > On the map.");
  halls(m, [[3, 3, 20, 15], [12, 18, 2, 4]], "moss_ground", "cavewall_moss", 2);
  m.blob("moss_ground", 13, 10, 8, 6).blob("leaf_litter", 13, 7, 4, 3).ground("carpet_green", 12, 13, 2, 9);
  for (const [x, y] of [[3, 3], [22, 3], [3, 17], [22, 17]]) m.prop("brazier", x, y, glow("#ff9a4a", 260));
  for (const [x, y] of [[6, 7], [19, 7], [6, 14], [19, 14]]) m.prop("pillar_broken", x, y);
  m.props("thorns", [3, 10], [22, 10], [8, 3], [17, 3]).props("mushrooms_glow", [5, 3, glow("#7af0ff")], [20, 3, glow("#7af0ff")]).prop("throne", 13, 3);
  const N = KING;
  for (const x of [12, 13]) m.event("The talk", x, 14, page("", [
    { t: "music", key: "none" }, say(N, "SO MANY LITTLE BOOTS.", "ALWAYS STEPPING ON MY ROOTS."), balloon("player", 1),
    say("Fern", "We could just... walk around you?"), say(N, "NO."), say("Pepper", "Worth a try."), { t: "save" }, sw(S.talk),
  ], { trigger: "touch", priority: "below", through: true }), gone({ switchId: S.talk }));
  const fight = { ...page("mon_treant", [
    sw(S.won), se("rumble"), shake(6, 60), flash("#fff4c8", 40), say(N, "Oh. Is it... morning?", "I had the strangest dream. There were BOOTS."), done(4),
    tell("The thorns let go of the walls.", "Somewhere above, a bird begins to sing."), { t: "heal", full: true }, go(M.dawn, 17, 27, UP),
  ], { cond: { switchId: S.talk } }), combat: { enabled: true, enemyId: named("enemies", N).id, rewards: true, runs: true, gone: "ever", own: { sight: 16, leash: 0, walls: false } } };
  m.event(N, 13, 7, page("mon_treant", [tell("He hasn't noticed you yet.")]), fight, gone({ switchId: S.won }));
  // Nobody leaves in the middle of it.
  for (const x of [12, 13]) m.event("Roots", x, 18, gone(), page("thorn_wall", [tell("Thorns have closed the way out.")], { cond: { switchId: S.talk }, trigger: "touch", play: "close", ticks: 60 }), page("thorn_wall", [], { cond: { switchId: S.won }, through: true, play: "openGone" }));
  exit(m, "To the keep", [[12, 21], [13, 21, 1]], M.keep, 16, 1, DOWN);
  return m.map;
}

// ------------------------------- the whole game -------------------------------
const list = (names, size = 50) => { const out = new Array(size).fill(""); for (const [i, n] of Object.entries(names)) out[i - 1] = n; return out; };
Object.assign(project.system, {
  title: "Thornwood", startMapId: M.yard, startX: 17, startY: 28, startDir: UP, party: [1], startGold: 100,
  followers: true, autosave: true, minimap: false, eightDirectionMovement: true, abs: { helpers: true },
  screenWidth: 1280, screenHeight: 720, billboard: { characters: "screen", props: "screen" },
  switches: list({ [S.intro]: "Story has begun", [S.dummies]: "Dummies beaten", [S.popper]: "Seed Popper beaten", [S.fern]: "Fern has joined", [S.bridge]: "Bridge flames are out", [S.pepper]: "Pepper has joined",
    [S.forest]: "Thorn Gate is open", [S.lever]: "Keep flames are out", [S.key]: "Have the Keep Key", [S.talk]: "Talked to the King", [S.won]: "King defeated", [S.ending]: "Ending seen", [S.keep]: "Keep gate is open", [S.withered]: "Thorn Gate has withered", [S.hint]: "Heard about the orb" }),
  variables: list({ [V.dummies]: "Dummies beaten", [V.hearts]: "Thorn Hearts destroyed" }),
});
project.system.textSound = { se: "talk", pitch: 100, vary: 14, vol: 60 };
project.system.music = { title: "ost:where-the-map-ends", battle: "ost:crossed-blades" };
// The quest list sits in the corner the health display leaves free.
project.system.hudDesign = { enabled: true, widgets: [{ id: "quests", type: "quests", x: 74, y: 2, w: 24, h: 26, visible: true, label: "", questLimit: 1 }] };
project.maps = [yard(M.yard, false), meadow(), wood(), keep(), throne(), yard(M.dawn, true)];
project.mapFolders = [];
project.commonEvents = [];
project.assets.charSizes = { sheep: 1.5, mon_treant: 2.2, dark_knight: 1.3, mon_clockwork: 1.2, ...(project.assets.charSizes || {}) };
numberTiles(project);

writeFileSync(join(root, "Thornwood.json"), print(project, "") + "\n");
const count = (f) => project.maps.reduce((n, map) => n + f(map), 0);
console.log(`[thornwood] wrote ${project.maps.length} maps, ${count((x) => x.events.length)} events and ${count((x) => x.build.pieces.length)} 3D pieces`);
