/* RPGAtlas — scripts/atlas-quest-chapter-two.mjs
   Chapter two of the sample game, "The Silent Bell": Captain Jory's boat, a sea
   to sail it on, the island village of Bellhaven and the grotto under it. It is
   called by scripts/build-atlas-quest.mjs, which hands over its map kit.

   How the sea is kept in order: a reef ("the Teeth") runs from the top of the
   sea to the bottom. Its only gaps are filled with whirlpools, which are events
   that show until the switch "Whirlpools are gone" is on. Ringing the Tide Bell
   turns it on.
   GPL-3.0-or-later (see LICENSE). */

export function chapterTwo(kit) {
  const { MapMaker, project, T, S, V, Q, M, ITEM, TROOP, DOWN, LEFT, RIGHT, UP, DOOR, room, innCounter,
    page, gone, step, say, tell, se, wait, sw, self, go, give, gold, ask, iff, on, flash, shake, balloon, fight, savePoint, chest, sign, creature,
    put, stats, troop, blankQuest, goal, icon, BOSS, LAST_BOSS } = kit;

  // Where the boat ties up on the big sea map: [boat x, y], [on foot x, y].
  const HARBOUR = { boat: [16, 15], foot: [15, 15] };
  const COVE = { boat: [18, 22], foot: [19, 22] };
  const KEY = { boat: [38, 12], foot: [39, 12] };
  /** Put the boat at a landing place, walk the player there and climb aboard. */
  const sail = ({ boat, foot }) => [
    se("splash"), { t: "setVehiclePos", vehicle: "boat", mapId: M.sea, x: boat[0], y: boat[1] },
    go(M.sea, foot[0], foot[1], boat[0] > foot[0] ? RIGHT : LEFT), { t: "vehicle" },
  ];
  const SOLID = { trigger: "touch" };
  const calm = gone({ switchId: S.calm });
  const swirl = (m, x, y, words = []) => m.event("Whirlpool", x, y, page("whirlpool", words, SOLID), calm);

  // ============================== Captain Jory's boat ==============================
  function captainJory(m) {
    const J = "Captain Jory";
    m.event(J, 18, 23,
      page("sailor", [say(J, "Never saw the sea spin like that.")], { dir: DOWN }),
      page("sailor", [
        say(J, "You lit the lamp. I owe you every sunrise", "I've got left. And now I need a sailor."),
        say(J, "Those whirlpools? There's a cure. The \\c[2]Tide Bell\\c[0]", "of \\c[2]Bellhaven\\c[0], over to the east.", "When it rings, the sea lies down and sleeps."),
        say(J, "But I haven't heard it for three nights."), balloon("player", 2),
        say(J, "So take the \\c[2]Minnow\\c[0]. She's small, she's quick,", "and she only leaks when it rains."),
        se("levelup"), tell("You have a boat: the \\c[2]Minnow\\c[0]!"), sw(S.boat), { t: "questStart", questId: Q.bell },
        say(J, "Step up to her and press \\input[ok] to set sail.", "To go ashore, steer at dry land and press", "\\input[ok] again. Off you go!"),
      ], { cond: { switchId: S.ending }, dir: DOWN }),
      page("sailor", [say(J, "Bellhaven is due east, past the little islands.", "Keep away from the reef they call the Teeth.")], { cond: { switchId: S.boat }, dir: DOWN }),
      page("sailor", [say(J, "I heard it! Clear across the water, I heard it!", "The whole sea is yours now. Bring me back a shell.")], { cond: { switchId: S.calm }, dir: DOWN }));
    m.event("The Minnow", 20, 25,
      page("boat", [tell("A small blue boat. The name on the side", "says \\c[2]MINNOW\\c[0].")]),
      page("boat", [ask(["Set sail", "Stay ashore"], sail(HARBOUR), [])], { cond: { switchId: S.boat } }));
    swirl(m, 28, 29); swirl(m, 12, 29); swirl(m, 37, 27);
  }

  // ============================== The Lantern Sea ==============================
  const REEF_GAPS = [10, 22, 32]; // the middle row of each gap
  function sea() {
    const W = 56, H = 40;
    const m = new MapMaker(M.sea, "The Lantern Sea", W, H, "water", {
      music: "ost:above-the-weather", ambience: [{ key: "builtin:ocean", vol: 0.5 }], battleback: { back1: "atlas:scene/ocean" },
    }).look("morning", { tilt: 54 });
    const paint = m.map.layers.ground, at = (x, y) => m.at(x, y);
    // Out past the edges the water is too deep for a little boat.
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const wave = Math.sin(x / 3) * 0.6 + Math.sin(y / 2.5) * 0.6;
      if (y < 1.6 + wave || y > H - 2.6 + wave || x > W - 2.6 + wave) paint[at(x, y)] = T("deepwater");
    }

    // The mainland, with everything you have already walked through.
    for (let y = 0; y < H; y++) {
      const coast = y > 11 && y < 19 ? 13 : 12 + Math.round(Math.sin(y / 4) * 1.6 + Math.sin(y / 1.7) * 0.7);
      m.ground("beach", 0, y, coast + 1, 1).ground("grass", 0, y, coast - 1, 1);
    }
    m.blob("forest_floor", 5, 7, 5, 5).blob("meadow", 4, 30, 4, 4).blob("tallgrass", 8, 34, 3, 2);
    m.road("path", [[5, 23], [5, 26]], 1).road("path", [[5, 26], [10, 26]], 1).road("path", [[10, 13], [10, 26]], 1).road("path", [[10, 15], [13, 15]], 1);
    m.block("woodfloor", "wall_log", 14, 15, 2, 1, 0.5, { name: "Harbour Pier" }).keep(13, 14, 5, 3);
    const house = (x, y, wall, top, h = 0.5) => m
      .block("woodfloor", wall, x, y, 1, 1, h, { name: "Little House" })
      .add([{ id: 1, kind: "roof", name: "Little Roof", x: 0, y: 0, z: 0, w: 1, d: 1, h: 0.5, dir: 0, top: T(top), side: T(wall), front: T(wall) }], x, y, h);
    house(3, 20, "wall_plaster", "roof_red"); house(5, 19, "wall_plaster_white", "roof_blue", 1); house(7, 20, "wall_wood", "roof_thatch"); house(3, 22, "wall_plaster", "roof_orange"); house(7, 22, "wall_stone", "roof_slate");
    m.props("sign_wood", [6, 24]);
    m.event("Meridian Village", 5, 22, step([go(M.village, 19, 29, UP)]));
    m.event("Village Sign", 6, 24, page("", [tell("Meridian Village")]));
    m.keep(2, 18, 8, 10);
    // Whispering Woods and the ridge with the cave in it.
    m.block("moss_ground", "cliff_gray", 7, 5, 5, 3, 1, { name: "Ridge" }).block("bare_rock", "cliff_gray", 8, 5, 3, 2, 1, { z: 1, name: "Ridge" }).block("bare_rock", "cliff_gray", 9, 5, 1, 1, 0.5, { z: 2, name: "Ridge" });
    m.scatter(["pine", "oak", "pine_dark", "tree_silver", "oak"], 0, 2, 9, 14, 0.7, ["grass", "forest_floor"]);
    // Driftwood Shore.
    house(9, 11, "wall_log", "roof_wood"); house(12, 12, "wall_plaster", "roof_blue");
    m.block("grass", "cliff_gray", 11, 9, 2, 1, 1, { name: "Lighthouse Cliff" });
    m.prop("lighthouse", 11, 9, { z: 1, light: { color: "#fff0a0", radius: 420 }, glow: true });
    m.event("Driftwood Shore", 10, 13, step([go(M.dawn, 18, 19, DOWN)]));
    sign(m, 12, 14, "DRIFTWOOD HARBOUR", "East: Bellhaven", "Far east: here be whirlpools");

    // ---- islands on this side of the reef ----
    const isle = (x, y, rx, ry, top = "grass", rim = "beach") => {
      m.blob("shallows", x, y, rx + 0.7, ry + 0.7, "", 0.15).blob(rim, x, y, rx, ry, "", 0.15);
      if (top) m.blob(top, x, y, rx - 1.2, ry - 1.1, "", 0.2);
      return m;
    };
    // Bellhaven.
    isle(24, 21, 5.4, 4.2); m.ground("beach", 19, 21, 3, 3).road("path", [[19, 22], [24, 22]], 1);
    m.ground("water", 17, 21, 2, 3);
    house(22, 19, "wall_boards_blue", "roof_white"); house(24, 18, "wall_plaster_blue", "roof_orange"); house(27, 20, "wall_boards_white", "roof_blue"); house(23, 24, "wall_boards_white", "roof_teal"); house(26, 23, "wall_plaster_rose", "roof_white");
    m.block("stonefloor", "wall_marble", 26, 18, 1, 1, 1.5, { name: "Bell Tower" }).add([{ id: 1, kind: "roof", name: "Bell Tower Roof", x: 0, y: 0, z: 0, w: 1, d: 1, h: 1, dir: 0, top: T("roof_gold"), side: T("wall_marble"), front: T("wall_marble") }], 26, 18, 1.5);
    m.event("Bellhaven", 24, 22, step([go(M.bell, 6, 16, RIGHT)]));
    m.props("coconut_palm", [27, 22], [20, 19]);
    // Gull Rock.
    isle(23, 7, 3.2, 2.4, null); m.ground("beach", 22, 7, 3, 2);
    m.props("rock_dark", [21, 6], [25, 6]).prop("driftwood", 24, 8);
    m.event("Gull", 24, 6, page("bird", [se("chirp"), tell("The gull looks at you.", "It looks at your lunch.")], { move: "random", stay: 1 }));
    m.event("Sea Silk", 22, 7, ...silk("It is caught on the rocks, shining like a coin."));
    chest(m, 23, 6, give(ITEM.hiPotion, 3));
    // The wreck.
    isle(18, 33, 3.6, 2.4, null); m.ground("beach", 16, 33, 5, 1);
    m.prop("shipwreck", 18, 32).prop("anchor", 16, 32).prop("barrel_broken", 20, 32);
    creature(m, "Drowned Sailors", "zombie", 18, 33, TROOP.sailors, 0);
    chest(m, 17, 32, give(11, 1, "weapon"), gold(150));
    // Echo Grotto.
    isle(29, 32, 4.2, 3.4, null); m.ground("beach", 26, 33, 6, 2);
    m.put("cave-entrance", 27, 30).keep(27, 33, 5, 2);
    m.event("Echo Grotto", 29, 32, page("", [se("step"), go(M.grotto, 17, 27, UP)], DOOR));
    sign(m, 27, 33, "ECHO GROTTO", "(Echo Grotto) (echo grotto)");
    // A tiny island with nothing on it but a very good view.
    isle(31, 13, 2.2, 1.7, null); m.prop("coconut_palm", 31, 13).prop("beach_towel", 30, 14);

    // ---- the reef they call the Teeth ----
    const mid = (y) => (REEF_GAPS.some((g) => Math.abs(y - g) <= 2) ? 35 : 35 + Math.round(Math.sin(y / 3.1) * 1.4));
    for (let y = 0; y < H; y++) {
      if (REEF_GAPS.some((g) => Math.abs(y - g) <= 1)) continue;
      const a = Math.min(mid(y), y ? mid(y - 1) : 35), b = Math.max(mid(y), y ? mid(y - 1) : 35);
      for (let x = a; x <= b; x++) {
        m.ground("coral_reef", x, y, 1, 1);
        if (m.rnd() < 0.6) m.prop(["rock_dark", "rock_dark", "coral", "coral_blue"][Math.floor(m.rnd() * 4)], x, y);
      }
    }
    const warn = [shake(4, 30), se("water"),
      iff(on(S.marnie), [tell("The water pulls the Minnow round and round.", "You will never get through while it spins."), say("Mira", "The Tide Bell first. Then the rest of the world.")],
        [tell("A whirlpool! The Minnow spins right round", "and is thrown back the way she came."), say("Mira", "Not that way! Let's ask in \\c[2]Bellhaven\\c[0].", "It's the island with the golden roof.")])];
    for (const y of REEF_GAPS) {
      swirl(m, 35, y, warn);
      for (const j of [-1, 1]) m.event("Swirling water", 35, y + j, page("", warn, SOLID), calm);
    }
    for (const [x, y] of [[32, 8], [33, 24], [32, 17]]) swirl(m, x, y, warn);

    // ---- company on the water ----
    const swimmer = (name, art, x, y, id) => creature(m, name, art, x, y, id, 0);
    swimmer("Jellyfish", "mon_jellyfish", 28, 11, TROOP.jelly); swimmer("Snapfish", "mon_piranha", 20, 12, TROOP.snappers);
    swimmer("Snapfish", "mon_piranha", 23, 29, TROOP.snappers); swimmer("Jellyfish", "mon_jellyfish", 32, 27, TROOP.jelly);
    m.event("Fishing Boat", 18, 18, page("boat", [say("Fenn", "Ahoy! Caught nothing but wet socks today."), say("Fenn", "Some islands have chests on them.", "Steer right up to the sand and go ashore.")], { pose: 1, dir: LEFT }),
      page("boat", [say("Fenn", "Flat as a pond! Even the socks have gone.")], { cond: { switchId: S.calm }, pose: 1, dir: LEFT }));
    m.props("buoy", [17, 13], [17, 25], [33, 21]);

    // ---- beyond the Teeth ----
    isle(43, 11, 4.6, 3.6); m.ground("beach", 39, 11, 2, 3).ground("water", 37, 11, 2, 3).road("path", [[39, 12], [43, 12]], 1);
    m.props("coconut_palm", [41, 9], [44, 13], [45, 10]); house(43, 10, "wall_bamboo", "roof_palm"); house(41, 14, "wall_bamboo", "roof_palm");
    m.event("Palm Key", 43, 12, step([go(M.palm, 6, 12, RIGHT)]));
    // Old Inky's treasure: a ring of reef with one way in.
    for (let y = 19; y <= 25; y++) for (let x = 43; x <= 51; x++) {
      const far = ((x - 47) / 4.4) ** 2 + ((y - 22) / 3.3) ** 2;
      if (far <= 1 && far > 0.5) m.ground("coral_reef", x, y, 1, 1);
    }
    m.ground("water", 43, 22, 3, 1); m.ground("beach", 46, 21, 3, 3);
    m.prop("coconut_palm", 48, 21);
    m.event("Old Inky", 44, 22, page("mon_kraken", [
      tell("Something very large looks up at you", "with one very large eye."),
      ask(["Say hello", "Back away slowly"], [se("roar"), shake(5, 40), say("Slip", "I don't think it speaks boat!"),
        fight(TROOP.inky, [self(), tell("Old Inky gives you a long look,", "blows one bubble, and sinks out of sight.")])], [])], SOLID), gone({ selfSw: "A" }));
    chest(m, 47, 22, give(12, 1, "weapon"), give(11, 1, "armor"), give(ITEM.life, 2));
    // Two islands for other days.
    isle(48, 4, 3.6, 2, "snow_deep", "snow"); m.block("snow", "wall_ice", 47, 3, 3, 1, 1.5, { name: "Ice Hill", paint: { "s:1,0": T("door_blue") } }).props("tree_snowy", [45, 4]).prop("ice_spikes", 50, 4);
    m.event("Door of Ice", 48, 3, page("", [tell("A door of blue ice, with no handle.", "Behind it, something enormous is snoring."), say("Mira", "Let's not. Not today, anyway.")], DOOR));
    isle(47, 32, 5, 3.6, "scorched", "sand_black"); m.block("scorched", "cavewall_lava", 45, 30, 5, 3, 1, { name: "Volcano" }).block("scorched", "cavewall_lava", 46, 30, 3, 2, 1, { z: 1, name: "Volcano" }).block("lava", "cavewall_lava", 47, 30, 1, 1, 0.5, { z: 2, name: "Volcano" });
    m.light(47.5, 31, "#ff6a3a", 420);
    m.event("Ember Isle", 47, 32, page("", [tell("The rock is far too hot to climb.", "A sign says: \"COME BACK IN CHAPTER THREE\"."), say("Mira", "Who writes these signs?")], DOOR));
    swimmer("Reef Serpent", "mon_serpent", 40, 17, TROOP.serpent); swimmer("Reef Serpent", "mon_serpent", 41, 27, TROOP.serpent);

    m.scatter(["birch", "oak", "bush", "pine"], 0, 17, 12, 22, 0.16, ["grass", "meadow", "tallgrass"]);
    m.scatter(["rock_small", "starfish", "conch"], 14, 3, 40, 33, 0.12, ["beach"]);
    return m.map;
  }
  /** One of the three bundles of sea silk. It only counts once Marnie has asked for it. */
  function silk(where) {
    return [
      page("sparkle", [tell("Long golden threads, softer than hair.", where), say("Mira", "Pretty! I wonder what it's for?")]),
      page("sparkle", [tell("Long golden threads, softer than hair.", where), se("coin"), give(ITEM.silk), { t: "var", id: V.silk, op: "add", val: 1 }, { t: "questAdvanceObj", questId: Q.bell, objIndex: 1, amount: 1 }, self(),
        tell("Found \\c[2]\\item[10]\\c[0]! (\\v[4] of 3)")], { cond: { switchId: S.marnie } }),
      gone({ selfSw: "A" }),
    ];
  }

  // ============================== Bellhaven ==============================
  function bellhaven() {
    const m = new MapMaker(M.bell, "Bellhaven", 44, 32, "water", {
      music: "ost:lanterns-on-market-street", ambience: [{ key: "builtin:ocean", vol: 0.45 }], battleback: { back1: "atlas:scene/beach" },
    }).look("morning", { tilt: 48 });
    m.ground("deepwater", 0, 0, 44, 1).ground("deepwater", 0, 31, 44, 1);
    m.blob("shallows", 23, 16, 19, 14.4, "", 0.06).blob("beach", 23, 16, 17.4, 12.8, "", 0.06).blob("grass", 23, 14.5, 15, 10, "", 0.12);
    m.blob("meadow", 32, 15, 4, 3, "grass").blob("flowers", 14, 18, 3, 2, "grass").blob("clover", 27, 20, 4, 2, "grass");
    m.ground("water", 0, 14, 5, 7); m.ground("beach", 6, 14, 3, 5).ground("shallows", 9, 25, 8, 3);

    // The harbour.
    m.block("woodfloor", "wall_log", 1, 16, 6, 2, 0.5, { name: "Bellhaven Pier" });
    m.prop("dock_post", 1, 15).prop("crab_trap", 7, 14).prop("fish_rack", 9, 14).prop("fishing_net", 9, 19).prop("rowboat", 3, 21).prop("life_ring", 6, 15);
    m.event("The Minnow", 3, 18, page("boat", [ask(["Set sail", "Stay ashore"], sail(COVE), [])]));
    swirl(m, 2, 12); swirl(m, 3, 23); swirl(m, 41, 26);

    // Lanes and the square.
    m.road("path", [[7, 16], [17, 16]], 2).road("path", [[11, 11], [11, 16]], 1).road("path", [[26, 16], [33, 16]], 2).road("path", [[30, 11], [30, 16]], 1);
    m.road("path", [[22, 19], [22, 24]], 1).road("path", [[15, 21], [22, 21]], 1).road("path", [[22, 22], [30, 22]], 1);
    m.ground("plaza", 17, 13, 10, 6).keep(17, 13, 10, 6);

    // The Tide Bell on its hill: two pillars, a beam and a very large bell.
    m.block("grass", "cliff_gray", 16, 4, 11, 6, 1, { name: "Bell Hill" });
    m.ramp("stairs", "stonefloor", "wall_stone", 20, 10, 3, 2, 1, UP).ground("stonefloor", 20, 12, 3, 1).keep(20, 12, 3, 1);
    m.block("marble", "wall_marble", 18, 5, 7, 3, 0.5, { z: 1, name: "Bell Steps" });
    m.block("marble", "wall_marble", 18, 5, 1, 1, 2.5, { z: 1.5, name: "Bell Pillar" }).block("marble", "wall_marble", 24, 5, 1, 1, 2.5, { z: 1.5, name: "Bell Pillar" }).block("marble", "wall_gold", 18, 5, 7, 1, 0.5, { z: 4, name: "Bell Beam" });
    m.props("bush_hydrangea", [16, 8, { z: 1 }], [26, 8, { z: 1 }]).props("lantern_stone", [18, 9, { z: 1 }], [24, 9, { z: 1 }]);
    m.event("The Tide Bell", 21, 5,
      page("great_bell", [tell("A bell as big as a cottage.", "There is nothing inside to strike it with,", "and its rope has rotted through.")], { pose: 1 }),
      page("great_bell", [tell("The new rope gleams like honey."), ask(["Ring the Tide Bell", "Not yet"], ring(), [])], { cond: { switchId: S.ready }, pose: 1 }),
      page("great_bell", [se("bell"), wait(40), tell("The note rolls out over the quiet sea.")], { cond: { switchId: S.calm } }));

    // Homes.
    const locked = (name, x, y, ...lines) => m.event(name, x, y, page("", [se("knock"), tell(...lines)], DOOR));
    m.put("inn", 8, 6); m.event("Inn door", 11, 9, page("", [se("door"), go(M.gull, 9, 12, UP)], DOOR)); m.road("path", [[11, 10], [11, 11]], 1);
    m.put("cottage-beach", 29, 7); locked("Blue door", 30, 9, "Somebody inside is snoring in time", "with the waves."); m.road("path", [[30, 10], [30, 11]], 1);
    m.put("cottage-blue", 13, 18); locked("Cottage door", 14, 20, "A note says: \"At the beach. Obviously.\""); m.ground("path", 14, 21, 1, 1).keep(14, 21);
    m.put("cottage-rose", 29, 18); locked("Rose door", 30, 20, "\"If that's the bell, it's three days late!\""); m.ground("path", 30, 21, 1, 1).keep(30, 21);
    m.put("cottage-thatch", 24, 24); m.keep(25, 27);
    // The square and the lookout.
    m.prop("well", 21, 15).prop("stall_fish", 24, 13).prop("stall_weapon", 18, 13).props("bench_wood", [19, 18], [24, 18]).prop("notice_board", 17, 15).props("planter", [17, 18], [26, 13]).prop("barrel_fish", 26, 14).prop("crate_fish", 23, 13);
    m.block("rocky", "cliff_gray", 34, 11, 4, 4, 1, { name: "The Lookout" }).ramp("stairs", "stonefloor", "wall_stone", 32, 13, 2, 1, 1, RIGHT).keep(30, 13, 2, 1);
    m.prop("telescope", 37, 11, { z: 1 }).prop("rock_dark", 34, 11, { z: 1 });
    m.props("coconut_palm", [8, 12], [33, 24], [36, 18], [12, 24], [28, 4]).prop("beach_umbrella", 30, 25).prop("beach_towel", 32, 25).prop("sandcastle", 29, 26).prop("giant_shell", 19, 27).prop("laundry", 17, 20).prop("driftwood", 34, 22);

    // ---- people ----
    const B = "Marnie";
    m.event("Arrival", 0, 0, page("", [wait(20), say("Mira", "Bellhaven! It's... very quiet.", "Shouldn't there be a bell?"), self()], { trigger: "auto", priority: "below", through: true }), gone({ selfSw: "A" }));
    m.event(B, 19, 12,
      page("priestess", [
        say(B, "Visitors! By boat! Through THAT sea!", "I'm Marnie. I keep the Tide Bell."),
        say(B, "It has kept these waters calm for longer", "than anyone can count. Then, three nights ago,", "a great wave came right up the hill."),
        say(B, "It rotted the rope and carried off the bell's", "tongue, the part that swings and goes \\c[2]BONG\\c[0]."), balloon("this", 7),
        say(B, "I can weave a new rope from \\c[2]sea silk\\c[0], if you", "find me three bundles. It washes up on beaches", "and rocks. Look for something \\c[2]sparkling\\c[0]."),
        say(B, "And the tongue... young Slip says they saw who", "took it. Slip is by the well. Ask nicely."),
        sw(S.marnie), { t: "questSetObj", questId: Q.bell, objIndex: 0, value: 1 },
      ]),
      page("priestess", [
        iff({ kind: "var", id: V.silk, cmp: ">=", val: 3 },
          [iff(on(S.tongue), mend(), [say(B, "Three bundles! I'll start weaving at once.", "Now it only needs its tongue.", "Echo Grotto is on the island to the south-east.")])],
          [iff(on(S.tongue), [say(B, "You found the tongue! Oh, it's hardly dented!", "All we need now is the silk.")], []),
            say(B, "You have \\v[4] of 3 bundles of sea silk.", "Try the lookout, the south beach,", "and \\c[2]Gull Rock\\c[0], the little island to the north.")]),
      ], { cond: { switchId: S.marnie } }),
      page("priestess", [say(B, "Go on. Up the steps. You should be the one", "to ring it.")], { cond: { switchId: S.ready }, dir: UP }),
      page("priestess", [say(B, "Listen to that. Nothing but little waves.", "Sail anywhere you like, friends.")], { cond: { switchId: S.calm } }));
    m.event("Slip", 20, 16,
      page("thief", [say("Slip", "Didn't do it. Wasn't there.", "What are we talking about?")]),
      page("thief", [
        say("Slip", "The bell's tongue? I saw it all! A \\c[2]giant turtle\\c[0]", "with barnacles like dinner plates.", "Picked it up and swam off, \\c[2]south-east\\c[0]."),
        say("Slip", "Into Echo Grotto. I'd have chased it,", "but I'm one person and it's a small boat's worth", "of turtle."),
        ask(["Come with us, Slip!", "Thanks for the tip"],
          [{ t: "party", op: "add", actorId: 4 }, se("levelup"), tell("Slip joined the party!", "Slip is quick, and hits twice as hard on a good day."), self()],
          [say("Slip", "I'll be here. Not stealing anything.")]),
      ], { cond: { switchId: S.marnie } }),
      gone({ selfSw: "A" }));
    m.event("Trader", 19, 14, page("pirate", [say("Coral", "Everything here fell off a ship.", "I didn't push it. Much."), { t: "shop", goods: goods([1, 2, 3, 5], [9, 10, 11], [9, 10, 5, 6]) }]));
    m.event("Fishmonger", 25, 15, page("villager_f", [say("Hake", "Fresh fish! Well. Friday's fish.", "Nobody has been out since the sea went mad.")]),
      page("villager_f", [say("Hake", "Fresh fish! REALLY fresh! Look, it's blinking!")], { cond: { switchId: S.calm } }));
    m.event("Kell", 10, 21,
      page("sailor", [say("Kell", "\\c[2]Jellyfish\\c[0], right where we haul the boats in!", "Three of the wobbly things. I've been stung", "in places I can't mention."),
        ask(["We'll clear them out", "Ouch. Good luck"], [{ t: "questStart", questId: Q.jelly }, say("Kell", "You're a hero. Mind your ankles.")], [say("Kell", "I'll just stand here, then. On tiptoe.")])]),
      page("sailor", [say("Kell", "In the shallows, just south of here.", "Three of them. Fire upsets them.")], { cond: { questId: Q.jelly } }),
      page("sailor", [say("Kell", "Not a wobble left! Take this.", "I was saving it for my wedding,", "but I'd rather have my ankles."), { t: "questComplete", questId: Q.jelly }], { cond: { questId: Q.jelly, objectiveQuestId: Q.jelly, objectiveIndex: 0 } }),
      page("sailor", [say("Kell", "First paddle in a week. Lovely.")], { cond: { questId: Q.jelly, questStatus: "completed" } }));
    m.event("Grandpa Finn", 27, 17, page("elder", [say("Grandpa Finn", "Past the reef there's an island with a palm", "hut on it. Best coconuts in the world."), say("Grandpa Finn", "Past THAT there's ice, and fire, and Old Inky.", "You'll want a few more levels for Old Inky.")]));
    m.event("Child", 28, 24, page("girl", [say("Dot", "The whirlpools make a noise like the bath", "when you pull out the plug."), say("Dot", "I think somebody pulled out the plug.")], { move: "random", stay: 2 }),
      page("girl", [say("Dot", "Somebody put the plug back in!")], { cond: { switchId: S.calm }, move: "random", stay: 2 }));
    m.event("Cat", 23, 15, page("cat_black", [se("chirp"), tell("The cat has opinions about the fish stall.")], { move: "random", stay: 2 }));
    m.event("Notice Board", 17, 15, page("", [tell("\\c[2]BELLHAVEN\\c[0]", "Ring times: sunrise, noon and sunset.", "(Crossed out: \"until further notice\")"), tell("The Drowsy Gull: soup of the day is OFF.", "Ask Olly why. Bring a handkerchief.")]));
    m.event("Telescope", 37, 11, page("", [tell("Out past the reef, the sea is full of", "slow white circles. There is no way through.")]), page("", [tell("Blue water, all the way to the snow", "on that little island in the north.")], { cond: { switchId: S.calm } }));
    m.event("Sea Silk", 36, 13, ...silk("The wind has blown it all the way up here."));
    m.event("Sea Silk", 22, 27, ...silk("The last tide left it on the sand."));
    for (const [x, y] of [[10, 25], [13, 27], [15, 25]]) creature(m, "Jellyfish", "mon_jellyfish", x, y, TROOP.jelly, 1);
    chest(m, 36, 21, give(ITEM.megaEther));
    savePoint(m, 25, 11);
    sign(m, 9, 15, "Welcome to BELLHAVEN", "Population: 14, and a turtle");

    m.keep(20, 16, 3, 12).keep(8, 20, 5, 6);
    m.scatter(["bush_flower", "tulips", "daisies", "bush_hydrangea", "birch", "rock_small", "bluebells", "coconut_palm", "lilies"], 6, 3, 34, 24, 0.15, ["grass", "meadow", "flowers", "clover"]);
    m.scatter(["starfish", "conch", "rock_sand", "seaweed", "driftwood"], 5, 3, 36, 27, 0.07, ["beach"]);
    return m.map;
  }
  const gearNamed = (list, name) => project[list].find((x) => x.name === name).id;
  const goods = (items, weapons, armors) => [...items.map((id) => ({ kind: "item", id })), ...weapons.map((id) => ({ kind: "weapon", id })), ...armors.map((id) => ({ kind: "armor", id }))];
  function mend() {
    const B = "Marnie", take = (id, val) => ({ t: "item", kind: "item", id, op: "sub", val });
    return [
      say(B, "The silk AND the tongue! Stand back.", "I have been waiting three days to do this."),
      take(ITEM.silk, 3), take(ITEM.tongue, 1), { t: "tint", tone: [-255, -255, -255, 0], frames: 30, wait: true }, se("equip"), wait(40), se("anvil"), wait(30), se("equip"), wait(30), { t: "tint", tone: [0, 0, 0, 0], frames: 30, wait: true },
      sw(S.ready), say(B, "There. The best rope I ever made.", "You brought it all home, so \\c[2]you\\c[0] ring it.", "Up the steps, and pull hard!"),
    ];
  }
  /** The end of the chapter: the bell rings and the whirlpools go. */
  function ring() {
    const pan = (dir, distance, speed) => ({ t: "scrollMap", dir, distance, speed, wait: true });
    return [
      { t: "access", kind: "menu", enabled: false }, { t: "music", theme: "none" }, wait(30), { t: "questSetObj", questId: Q.bell, objIndex: 3, value: 1 },
      se("bell"), shake(3, 60), wait(50), se("bell"), shake(2, 60), pan("left", 16, 5), se("water"), wait(60), se("bell"), flash("#d8f4ff", 50), sw(S.calm), se("splash"), wait(80),
      tell("One by one, the whirlpools slow down,", "and stop, and are only water."), pan("right", 16, 5),
      { t: "music", theme: "ost:the-promise-we-kept" },
      say("Marnie", "Oh, listen to it! Listen to it!"), say("Mira", "We should do this for a living."),
      { t: "questComplete", questId: Q.bell },
      { t: "scrollText", speed: 2, text: [
        "ATLAS QUEST", "The Silent Bell", "", "", "That evening Bellhaven had soup, songs,", "and a very long argument about", "who had pulled the rope the hardest.", "",
        "Old Barnacle came to listen.", "He stayed until the last note.", "", "", "Made with RPGAtlas,", "using only art, music and 3D pieces", "that come with it.", "",
        "Open this game in the editor", "to see how every part works.", "Then make your own.", "", "", "END OF CHAPTER TWO", "", "The sea is open now.", "Go and see what's out there!"].join("\n") },
      tell("The whirlpools in the reef are gone.", "You can sail the whole \\c[2]Lantern Sea\\c[0]!"),
      { t: "access", kind: "menu", enabled: true }, { t: "music", theme: "ost:lanterns-on-market-street" }, { t: "save" },
    ];
  }

  // ============================== The Drowsy Gull ==============================
  function gull() {
    const m = room(M.gull, "The Drowsy Gull", 19, 15, "wood_grey", "wall_boards_blue", { 2: "window_round", 4: "wall_shield", 6: "window_round", 9: "wall_shelf", 12: "window_round", 14: "painting", 16: "window_round" }, { music: "ost:lanterns-on-market-street" });
    m.block("wood_grey", "wall_boards_blue", 1, 14, 8, 1, 1).block("wood_grey", "wall_boards_blue", 10, 14, 8, 1, 1).ground("carpet_teal", 9, 5, 1, 10).ground("tiles_kitchen", 12, 2, 6, 4);
    for (const x of [6, 7, 8, 9]) m.prop("counter", x, 3);
    m.prop("keg_tap", 7, 1).prop("barrel_stack", 6, 1).prop("bookcase_tall", 9, 1).prop("cauldron", 14, 2, { light: { color: "#ff9a4a", radius: 240 }, glow: true }).prop("stove", 12, 1).prop("kitchen_sink", 13, 1).prop("cupboard", 16, 1).prop("fish_rack", 17, 3).prop("crate_fish", 17, 5).prop("barrel_fish", 12, 5);
    m.props("table_round", [4, 7], [4, 11], [14, 9], [13, 12]).props("stool", [3, 7], [5, 7], [3, 11], [5, 11], [13, 9], [15, 9], [12, 12], [14, 12]);
    m.prop("ship_wheel", 1, 2).prop("anchor", 1, 6).prop("fishing_net", 2, 2).prop("hammock", 16, 12).props("potted_palm", [1, 12], [17, 12]).prop("floor_lamp", 11, 11).prop("life_ring", 11, 6);
    m.light(8, 3, "#ffc87a", 260).light(4.5, 7, "#ffc87a", 200).light(4.5, 11, "#ffc87a", 200).light(14.5, 9, "#ffc87a", 200).light(13.5, 12, "#ffc87a", 180).light(2, 3, "#9ad8ff", 180);
    m.event("Innkeeper", 8, 2, page("maid", []));
    m.event("Counter", 8, 3, page("", innCounter("Pearl", "Welcome to the Drowsy Gull! Mind the gull.", "Sleep is free on the beach, but it's sandy.")));
    m.event("Olly", 14, 4,
      page("blacksmith", [say("Olly", "Soup of the day? There IS no soup of the day!", "You can't make moonlight chowder without a", "\\c[2]moon clam\\c[0], and they only grow in Echo Grotto."),
        ask(["We'll bring you one", "We're not hungry"], [{ t: "questStart", questId: Q.soup }, say("Olly", "You will? Look for the west cave, where it glows.")], [say("Olly", "*sniff*")])]),
      page("blacksmith", [iff({ kind: "item", itemKind: "item", id: ITEM.clam, count: 1, cmp: ">=" },
        [say("Olly", "A MOON CLAM! Look at it GLOW!", "Sit! Sit! Everyone gets a bowl!"), se("water"), { t: "heal", full: true }, { t: "questComplete", questId: Q.soup }, tell("It tastes like the sea on a summer night.", "HP and MP are full again!")],
        [say("Olly", "Moon clams glow blue. West side of the grotto.", "The tide wheel decides which way you can go.")])], { cond: { questId: Q.soup } }),
      page("blacksmith", [say("Olly", "Soup of the day is ON! Tell EVERYONE!"), { t: "heal", full: true }, tell("A bowl on the house. HP and MP are full!")], { cond: { questId: Q.soup, questStatus: "completed" } }));
    m.event("Gull", 5, 10, page("bird", [se("chirp"), tell("The gull is, in fact, drowsy.")]));
    m.event("Old Salt", 15, 8, page("pirate", [say("Old Salt", "That turtle's no thief. Old Barnacle has lived", "in the grotto since before the bell was cast."), say("Old Salt", "Something's got into him. Something \\c[2]dark\\c[0].", "Came washing in on the tide, the very morning", "your lighthouse lit up again.")]));
    m.event("Exit", 9, 14, step([se("door"), go(M.bell, 11, 10, DOWN)]));
    return m.map;
  }

  // ============================== Echo Grotto ==============================
  function grotto() {
    const W = 36, H = 30;
    const m = new MapMaker(M.grotto, "Echo Grotto", W, H, "crystal_sand", {
      music: "ost:torches-down", ambience: [{ key: "builtin:cave", vol: 0.4 }, { key: "builtin:river", vol: 0.3 }], battleback: { back1: "atlas:scene/cave" },
    }).look("cave", { tilt: 52, ambient: 0.52 });
    const open = new Set();
    const carve = (x, y, w, d) => { for (let j = y; j < y + d; j++) for (let i = x; i < x + w; i++) open.add(i + "," + j); };
    carve(17, 28, 2, 2); carve(15, 25, 6, 3);                // way in
    carve(17, 23, 2, 2); carve(12, 17, 12, 6);               // the wheel hall
    carve(9, 19, 3, 2); carve(2, 15, 7, 10); carve(4, 13, 4, 2); // west: moon clams
    carve(24, 19, 3, 2); carve(27, 15, 7, 9); carve(28, 24, 4, 2); // east: the lever
    carve(17, 13, 2, 4); carve(13, 10, 10, 3);               // the gate, then a resting place
    carve(17, 8, 2, 2); carve(10, 1, 16, 7);                 // Old Barnacle's pool
    const isOpen = (x, y) => open.has(x + "," + y);
    m.cover((x, y) => !isOpen(x, y), (x, y) => ({ top: "cavefloor", front: y < 9 ? "cavewall_crystal" : "cavewall_moss", h: 1.5, name: "Grotto Rock" }));

    const glow = (color) => ({ light: { color, radius: 210 }, glow: true });
    // Water to splash through, and water that is too deep.
    m.ground("shallows", 9, 19, 3, 2).ground("shallows", 24, 19, 3, 2).ground("shallows", 13, 18, 10, 1).ground("shallows", 14, 21, 3, 1).ground("shallows", 3, 17, 5, 4).ground("water_magic", 4, 18, 3, 2);
    m.ground("water_magic", 29, 17, 3, 2).ground("shallows", 12, 2, 12, 5).ground("water_magic", 10, 1, 16, 1).ground("water_magic", 10, 2, 2, 3).ground("water_magic", 24, 2, 2, 3);
    m.prop("mushrooms_glow", 15, 25, glow("#7af0ff")).prop("crystals", 20, 25, glow("#8ab8ff")).prop("stalagmite", 20, 27);
    m.prop("crystals_green", 12, 17, glow("#8affb0")).prop("crystals_pink", 23, 17, glow("#ff9ad8")).prop("coral_blue", 12, 22).prop("coral", 23, 22).light(18, 20, "#9ad8ff", 300);
    m.prop("mushrooms_glow", 2, 15, glow("#7af0ff")).prop("coral_blue", 8, 24).prop("crystals_ice", 2, 24, glow("#bff0ff")).prop("giant_shell", 7, 15).prop("seaweed", 3, 22).light(5.5, 18.5, "#7fc8ff", 320);
    m.prop("crystals_red", 33, 15, glow("#ff8a7a")).prop("crystals_yellow", 27, 23, glow("#ffe08a")).prop("shipwreck", 31, 20).prop("rock_dark", 27, 15).prop("coral", 33, 23).light(30.5, 18, "#ffb08a", 260);
    m.prop("crystals", 13, 10, glow("#8ab8ff")).prop("crystals_pink", 22, 10, glow("#ff9ad8")).prop("clam_pearl", 22, 12);
    m.prop("crystals_green", 10, 7, glow("#8affb0")).prop("crystals_ice", 25, 7, glow("#bff0ff")).prop("coral", 13, 2).prop("coral_blue", 22, 2).prop("giant_shell", 12, 6).light(18, 3, "#7fe0ff", 420);

    // The tide wheel swaps the whirlpools from one side to the other.
    m.prop("ship_wheel", 18, 19);
    const turn = (to, words) => [se("lever"), shake(3, 40), se("water"), sw(S.tide, to), tell(...words)];
    m.event("Tide Wheel", 18, 19,
      page("", [tell("A great bronze wheel. The water listens to it."), ask(["Turn it", "Leave it"], turn(true, ["The tide swings round with a roar.", "The \\c[2]west\\c[0] passage is calm. The east is not!"]), [])]),
      page("", [tell("A great bronze wheel. The water listens to it."), ask(["Turn it back", "Leave it"], turn(false, ["The tide swings round with a roar.", "The \\c[2]east\\c[0] passage is calm. The west is not!"]), [])], { cond: { switchId: S.tide } }));
    const spin = [tell("The water spins so hard that you can't cross.", "Something in this hall must control it.")];
    for (const y of [19, 20]) {
      m.event("West Whirlpool", 10, y, page(y === 19 ? "whirlpool" : "", spin, SOLID), gone({ switchId: S.tide }));
      m.event("East Whirlpool", 25, y, gone(), page(y === 19 ? "whirlpool" : "", spin, { ...SOLID, cond: { switchId: S.tide } }));
    }
    sign(m, 15, 22, "Scratched into the rock:", "\"EAST tide opens the gate.\"", "\"WEST tide feeds the cook.\"");

    // East: the lever that lifts the gate.
    m.event("Lever", 32, 16, page("lever", [se("lever"), wait(20), shake(4, 40), se("rumble"), sw(S.grotto), tell("Behind you, something heavy grinds open.", "The way north is clear!")]), page("lever", [tell("It won't move again. It doesn't need to.")], { cond: { switchId: S.grotto }, dir: LEFT }));
    for (const x of [17, 18]) m.event("Gate of Water", x, 15, page("portal", [tell("A gate of spinning water. You can see yourself in it,", "looking puzzled.")], SOLID), gone({ switchId: S.grotto }));
    creature(m, "Drowned Sailors", "zombie", 30, 22, TROOP.sailors, 2); creature(m, "Tide Spirit", "mon_elemental", 28, 17, TROOP.spirits, 1);
    chest(m, 31, 25, give(9, 1, "armor"));
    // West: moon clams.
    m.event("Moon Clam", 5, 14, page("orb", [tell("A clam the size of a hat, glowing softly blue."), se("coin"), give(ITEM.clam), tell("Found a \\c[2]\\item[12]\\c[0]!"), self()], {}), gone({ selfSw: "A" }));
    creature(m, "Reef Serpent", "mon_serpent", 4, 22, TROOP.serpent, 2);
    chest(m, 2, 17, give(10, 1, "weapon")); chest(m, 6, 24, give(ITEM.megaEther, 2));
    // Hall.
    creature(m, "Snapfish", "mon_piranha", 15, 18, TROOP.snappers, 2); creature(m, "Tide Spirits", "mon_elemental", 21, 21, TROOP.spirits, 2);
    savePoint(m, 20, 11); chest(m, 13, 12, give(ITEM.hiPotion, 3));

    const O = "Old Barnacle";
    m.event(O, 18, 4,
      page("mon_turtle", [
        { t: "music", theme: "none" }, shake(5, 50), se("rumble"),
        say(O, "NO... MORE... BELLS..."), say(O, "The dark one says... be quiet.", "Be quiet, and let the sea spin..."),
        say("Mira", "Look at the shadow on his shell!", "That's a piece of the \\c[2]Gloom\\c[0]!"), say("Mira", "He isn't bad. He's got something horrible", "stuck to him. Let's knock it off!"),
        fight(TROOP.barnacle, [
          se("holy"), flash("#ffffff", 50), tell("The scrap of shadow peels away, hisses,", "and pops like a bubble."),
          say(O, "...Oh. Oh dear. What have I been doing?"), say(O, "I liked that bell. I have listened to it", "for four hundred years."),
          say(O, "Here, little lights. Take its tongue home.", "And tell Marnie an old fool is sorry."), se("coin"), give(ITEM.tongue), sw(S.tongue), { t: "questSetObj", questId: Q.bell, objIndex: 2, value: 1 },
          tell("You have the \\c[2]\\item[11]\\c[0]!"), { t: "music", theme: "ost:torches-down" },
        ], { escape: false }),
      ], { trigger: "touch" }),
      page("mon_turtle", [say(O, "So peaceful in here now.", "I shall listen for the bell.")], { cond: { switchId: S.tongue } }),
      page("mon_turtle", [say(O, "BONG, it went. Did you hear it?", "Ahh. I slept like a stone.")], { cond: { switchId: S.calm } }));
    for (const x of [17, 18]) m.event("To the sea", x, 29, step([go(M.sea, 29, 33, DOWN)]));
    return m.map;
  }

  // ============================== Palm Key ==============================
  function palmKey() {
    const m = new MapMaker(M.palm, "Palm Key", 32, 24, "water_tropic", {
      music: "ost:the-long-way-home", ambience: [{ key: "builtin:ocean", vol: 0.5 }], battleback: { back1: "atlas:scene/beach" },
    }).look("noon", { tilt: 48 });
    m.blob("shallows", 17, 12, 13, 10.4, "", 0.06).blob("sand_white", 17, 12, 11.4, 9, "", 0.06).blob("jungle_floor", 18, 10.5, 8, 5.5, "", 0.15);
    m.ground("sand_white", 5, 11, 4, 4).ground("water_tropic", 0, 9, 4, 8);
    m.block("woodfloor", "wall_log", 1, 12, 6, 2, 0.5, { name: "Palm Key Pier" });
    m.event("The Minnow", 3, 14, page("boat", [ask(["Set sail", "Stay ashore"], sail(KEY), [])]));
    m.road("sand", [[7, 12], [22, 12]], 2).road("sand", [[14, 9], [14, 12]], 1);
    m.put("cottage-beach", 13, 5).event("Hut door", 14, 7, page("", [tell("A sign: \"GONE SWIMMING. COCONUTS ON SHELF.\""), { t: "heal", full: true }, tell("You help yourself to one.", "HP and MP are full again!")], DOOR));
    m.road("sand", [[14, 8], [14, 9]], 1);
    m.put("scene-beach", 20, 15).put("campfire", 17, 15).prop("hammock", 10, 9).prop("surfboard", 11, 15).prop("market_stall", 18, 9).prop("crate_bottles", 20, 10).prop("beach_towel", 13, 16).prop("sandcastle", 9, 16).prop("tree_hollow", 23, 7);
    m.event("Merchant", 18, 10, page("merchant", [say("Poppy", "Before you ask: I have a cousin with a boat."), say("Poppy", "Best goods for the best sailors!"), { t: "shop", goods: goods([2, 7, 6, 8], [9, 10, 8, 11, gearNamed("weapons", "Firestarter Wand")], [9, 10, 7, 8, gearNamed("armors", "Flamebath Robe")]) }]));
    m.event("Castaway", 11, 11, page("adventurer", [say("Barnaby", "Don't rescue me! I've only just got comfortable."), say("Barnaby", "North of here it snows. South of here it smokes.", "Those are stories for another day."), say("Barnaby", "But the reef ring to the south-east? \\c[2]Old Inky\\c[0]", "sits on a treasure there. Be strong, bring potions,", "and bring somebody who likes thunder.")]));
    m.event("Diver", 21, 14, page("dancer", [say("Lani", "The reef serpents used to be shy.", "Go round them if you can!")]));
    chest(m, 25, 9, give(4)); chest(m, 24, 16, gold(300));
    savePoint(m, 9, 10);
    m.scatter(["coconut_palm", "palm", "monstera", "fern", "giant_flower", "bush_berry"], 7, 3, 21, 16, 0.2, ["jungle_floor"]);
    m.scatter(["starfish", "conch", "rock_sand", "driftwood"], 5, 2, 24, 20, 0.08, ["sand_white"]);
    return m.map;
  }

  // ============================== Database ==============================
  function database() {
    const key = (id, name, icon, desc) => put(project.items, { id, name, icon, price: 0, hp: 0, mp: 0, keyItem: true, desc });
    key(ITEM.silk, "Sea Silk", icon("Golden Thread"), "Golden threads from the sea. Strong enough to hang a bell on.");
    key(ITEM.tongue, "Bell's Tongue", icon("Golden Bell"), "The heavy part that makes a bell go BONG.");
    key(ITEM.clam, "Moon Clam", icon("Scallop Shell"), "It glows. Olly would cry with joy.");
    const unleash = (skill, chance, more) => [{ skillId: project.skills.find((s) => s.name === skill).id, chance, ...more }];
    const gear = (list, id, name, icon, price, more) => put(list, { id, name, icon, price, ...more });
    gear(project.weapons, 9, "Tideblade", 82, 950, { wtypeId: 2, params: { atk: 18, agi: 2 }, unleash: unleash("Tidal Wave", 18) });
    gear(project.weapons, 10, "Pearl Staff", 78, 900, { wtypeId: 6, params: { atk: 6, mat: 15, mdf: 3 }, unleash: unleash("Heal", 25, { when: "after" }) });
    gear(project.weapons, 11, "Coral Dagger", 75, 780, { wtypeId: 1, params: { atk: 15, agi: 5 }, unleash: unleash("Quick Stab", 25, { when: "after" }) });
    gear(project.weapons, 12, "Stormcaller", 77, 2400, { wtypeId: 6, params: { atk: 8, mat: 22, agi: 3 }, unleash: unleash("Thunder", 25) });
    gear(project.armors, 9, "Shell Mail", 89, 850, { atypeId: 4, etypeId: 4, params: { def: 12, mdf: 4 }, unleash: unleash("Protect", 20, { aim: "self" }) });
    gear(project.armors, 10, "Seasilk Robe", 91, 800, { atypeId: 2, etypeId: 4, params: { def: 7, mdf: 13 }, unleash: unleash("Regrowth", 30, { when: "magic" }) });
    gear(project.armors, 11, "Captain's Coat", 90, 2200, { atypeId: 3, etypeId: 4, params: { def: 16, mdf: 10, agi: 2 } });
    Object.assign(project.actors.find((a) => a.id === 4), { charset: "thief", level: 6, weaponId: 5, armorId: 1 });

    const enemy = (id, name, sprite, color, st, exp, coins, actions, more = {}) => put(project.enemies, { id, name, sprite, color, stats: stats(...st), exp, gold: coins, actions: actions.map(([skillId, weight]) => ({ skillId, weight })), ...more });
    const weak = (key) => ({ traits: [{ type: "element", key, value: 150 }] });
    //                                            mhp atk def mat mdf agi
    enemy(16, "Lost Light", "wisp", "#8fb8ff", [92, 12, 9, 13, 14, 14], 26, 20, [[0, 3], [12, 3]]);
    enemy(17, "Shade", "ghost", "#7a6ab8", [160, 17, 11, 15, 14, 11], 40, 36, [[0, 4], [9, 2]], weak("fire"));
    enemy(18, "Jellyfish", "jellyfish", "#d88ad8", [150, 16, 10, 16, 14, 9], 62, 30, [[0, 3], [12, 3]], weak("fire"));
    enemy(19, "Snapfish", "piranha", "#5fa0c8", [120, 21, 11, 6, 9, 18], 48, 28, [[0, 5]]);
    enemy(20, "Drowned Sailor", "zombie", "#6fa890", [190, 21, 14, 8, 11, 7], 74, 60, [[0, 5], [10, 2]], weak("fire"));
    enemy(21, "Tide Spirit", "elemental", "#58b8e0", [160, 16, 13, 20, 17, 12], 82, 44, [[0, 2], [12, 4]]);
    enemy(22, "Reef Serpent", "serpent", "#3f9a9a", [360, 27, 15, 12, 14, 15], 150, 80, [[0, 5], [7, 2]]);
    enemy(23, "Old Barnacle", "turtle", "#5a8a7a", [950, 23, 17, 18, 13, 6], 420, 300, [[0, 4], [10, 3], [12, 2]], { boss: true });
    enemy(24, "Old Inky", "kraken", "#a85a8a", [1700, 33, 18, 28, 17, 13], 900, 1200, [[0, 4], [9, 2], [12, 3]], { boss: true, traits: [{ type: "element", key: "thunder", value: 150 }] });
    troop(TROOP.wisp, "Lost Light", [16]); troop(TROOP.wisps, "Lost Lights", [16, 16]); troop(TROOP.shade, "Shade", [17, 16]);
    troop(TROOP.jelly, "Jellyfish", [18]); troop(TROOP.jellies, "Jellyfish x2", [18, 18]); troop(TROOP.snappers, "Snapfish", [19, 19]);
    troop(TROOP.sailors, "Drowned Sailors", [20, 20]); troop(TROOP.serpent, "Reef Serpent", [22]); troop(TROOP.spirits, "Tide Spirits", [21, 18]);
    troop(TROOP.barnacle, "Old Barnacle", [23], [{ cond: { enemyHpBelow: { index: 0, pct: 50 } }, span: "battle", commands: [say("Old Barnacle", "The bell... I remember... the bell..."), say("Mira", "It's working! The shadow is coming loose!")] }], LAST_BOSS);
    troop(TROOP.inky, "Old Inky", [24], [{ cond: { enemyHpBelow: { index: 0, pct: 50 } }, span: "battle", commands: [tell("Old Inky turns a very cross shade of purple.")] }], BOSS);
  }

  const quests = [
    { ...blankQuest, id: Q.bell, name: "The Silent Bell", category: "main", shortDesc: "Make the Tide Bell ring again.",
      desc: "Whirlpools have closed the sea. The Tide Bell of Bellhaven used to calm it, but its rope has rotted and its tongue is gone. Gather sea silk for a new rope, find the tongue in Echo Grotto, and ring the bell.",
      objectives: [goal("Sail to Bellhaven and find Marnie"), goal("Gather sea silk", 3), goal("Find the bell's tongue"), goal("Ring the Tide Bell")], rewards: [{ kind: "exp", amount: 150 }, { kind: "gold", amount: 800 }] },
    { ...blankQuest, id: Q.jelly, name: "Stings at the Dock", category: "side", shortDesc: "Clear three jellyfish from the shallows.",
      desc: "Jellyfish have moved into the shallows at Bellhaven, and Kell can't land the boats.",
      objectives: [{ ...goal("Defeat jellyfish", 3), kind: "kill", enemyId: 18 }], rewards: [{ kind: "exp", amount: 80 }, { kind: "item", itemKind: "armor", id: 8, count: 1 }] },
    { ...blankQuest, id: Q.soup, name: "Soup of the Day", category: "side", shortDesc: "Bring Olly a moon clam.",
      desc: "Olly can't cook moonlight chowder without a moon clam. They grow in the west of Echo Grotto.",
      objectives: [{ kind: "fetch", label: "Bring Olly a Moon Clam", count: 1, enemyId: 0, itemKind: "item", id: ITEM.clam, targetMapId: 0, targetEventId: 0, consumeOnComplete: true }],
      rewards: [{ kind: "exp", amount: 80 }, { kind: "gold", amount: 200 }, { kind: "item", itemKind: "item", id: ITEM.apple, count: 2 }] },
  ];

  return { captainJory, database, quests, maps: () => [sea(), bellhaven(), gull(), grotto(), palmKey()] };
}
