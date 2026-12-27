/* RPGAtlas — tests-e2e/import-art.spec.mjs
   An RPG Maker game arrives with its own pictures and sounds: map tiles, terrains,
   characters, faces, monsters, icons, whole pictures and music, also when the
   files are locked. The sheets are made here, with one flat color per piece, so
   every pixel that should turn up is known. */
import { test, expect } from "@playwright/test";
import { cp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";

const KEY = "a1b2c3d4e5f6a7b8c9d0e1f203142536";
const FIXTURE = join(process.cwd(), "tests/fixtures/mz-project");

/** RM's lock: a 16-byte header, then the file with its first 16 bytes scrambled. */
function locked(bytes) {
  const key = Buffer.from(KEY, "hex"), body = Buffer.from(bytes);
  for (let i = 0; i < 16; i++) body[i] ^= key[i];
  return Buffer.concat([Buffer.from("5250474d560000000003010000000000", "hex"), body]);
}
function wav() {
  const b = Buffer.alloc(44 + 800);
  b.write("RIFF", 0); b.writeUInt32LE(836, 4); b.write("WAVEfmt ", 8); b.writeUInt32LE(16, 16);
  b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(8000, 24); b.writeUInt32LE(8000, 28);
  b.writeUInt16LE(1, 32); b.writeUInt16LE(8, 34); b.write("data", 36); b.writeUInt32LE(800, 40);
  return b;
}

test("an RPG Maker game brings its own art and sound", async ({ page }, info) => {
  await page.goto("/index.html");
  await page.locator("#save-ind").waitFor({ state: "visible" });
  // Each sheet cell gets a color that says where it came from.
  const sheets = await page.evaluate(() => {
    const make = (w, h, cw, ch, color) => {
      const c = document.createElement("canvas"); c.width = w; c.height = h;
      const g = c.getContext("2d");
      for (let y = 0; y * ch < h; y++) for (let x = 0; x * cw < w; x++) { g.fillStyle = color(x, y); g.fillRect(x * cw, y * ch, cw, ch); }
      return c.toDataURL("image/png").split(",")[1];
    };
    const rgb = (r) => (x, y) => `rgb(${r},${x * 15},${y * 15})`;
    return {
      a1: make(768, 576, 48, 48, rgb(10)), a2: make(768, 576, 48, 48, rgb(20)), a3: make(768, 384, 48, 48, rgb(30)),
      a5: make(384, 768, 48, 48, rgb(50)), b: make(768, 768, 48, 48, rgb(60)),
      people: make(576, 384, 144, 192, rgb(70)), faces: make(576, 288, 144, 144, rgb(80)),
      icons: make(512, 640, 32, 32, rgb(90)), slime: make(100, 80, 100, 80, () => "rgb(1,2,3)"), title: make(816, 624, 816, 624, () => "rgb(4,5,6)"),
    };
  });

  const game = info.outputPath("Old Game");
  await cp(FIXTURE, game, { recursive: true });
  await rm(join(game, "data/Map002.json"));
  const put = async (path, data) => { await mkdir(join(game, path, ".."), { recursive: true }); await writeFile(join(game, path), data); };
  const png = (key) => Buffer.from(sheets[key], "base64");
  const json = async (name, change) => {
    const file = join(game, "data", name + ".json"), doc = JSON.parse(await readFile(file, "utf8"));
    await writeFile(file, JSON.stringify(change(doc) || doc));
  };
  await put("img/tilesets/World_A1.png", png("a1"));
  await put("img/tilesets/World_A2.png", png("a2"));
  await put("img/tilesets/World_A3.png", png("a3"));
  await put("img/tilesets/World_A5.png_", locked(png("a5"))); // one locked sheet among plain ones
  await put("img/tilesets/World_B.png", png("b"));
  await put("img/characters/People.png", png("people"));
  await put("img/faces/People.png", png("faces"));
  await put("img/system/IconSet.png", png("icons"));
  await put("img/enemies/Slime.png", png("slime"));
  await put("img/titles1/Dawn.png", png("title"));
  await put("img/pictures/Unused.png", png("title"));
  await put("audio/bgm/Harbor.wav", wav());
  const TILE = { water: 2048, fall: 2048 + 5 * 48, grass: 2048 + 16 * 48, roof: 2048 + 48 * 48, a5: 1536 + 9, tree: 11, blank: 12 };
  await json("Tilesets", (list) => {
    list[1].tilesetNames = ["World_A1", "World_A2", "World_A3", "", "World_A5", "World_B", "", "", ""];
    list[1].flags = new Array(8192).fill(0);
    list[1].flags[TILE.tree] = 15;
  });
  await json("System", (sys) => { sys.title1Name = "Dawn"; sys.encryptionKey = KEY; });
  await json("Items", (list) => { list[1].iconIndex = 17; });
  await json("Map001", (map) => {
    const row = [TILE.water, TILE.fall, TILE.grass, TILE.roof, TILE.a5, TILE.a5];
    Object.assign(map, { width: 6, height: 1, parallaxName: "", encounterList: [] });
    map.data = [...row, 0, 0, 0, 0, 0, TILE.tree, ...new Array(24).fill(0)];
    const finn = map.events[1];
    Object.assign(finn, { x: 2, y: 0 });
    finn.pages[0].image = { tileId: 0, characterName: "People", characterIndex: 5, direction: 2, pattern: 1 };
    finn.pages[0].list = [
      { code: 101, indent: 0, parameters: ["People", 5, 0, 2, "Finn"] },
      { code: 401, indent: 0, parameters: ["Take this \\I[17]"] }, { code: 0, indent: 0, parameters: [] }];
    map.events = [null, finn];
  });

  await page.setInputFiles("#rm-import-folder", game);
  await expect(page.getByText("Your RPG Maker MZ game is in RPGAtlas!")).toBeVisible();
  const report = page.locator(".helpbox").last();
  await expect(report).toContainText("Here's everything that came along:");
  await expect(report).toContainText("pictures");
  await expect(report).not.toContainText("title screen background");
  await expect(report).not.toContainText("message portraits");
  await page.getByRole("button", { name: "Start Editing" }).click();
  await page.keyboard.press("Control+s");
  await page.waitForTimeout(800);

  const seen = await page.evaluate(async () => {
    const proj = JSON.parse(localStorage.getItem("rpgatlas_project")), map = proj.maps[0], A = window.Assets;
    const at = (canvas, x, y) => [...canvas.getContext("2d").getImageData(x, y, 1, 1).data].slice(0, 3).join();
    const canvas = (draw) => { const c = document.createElement("canvas"); c.width = c.height = 48; draw(c.getContext("2d")); return c; };
    const load = async (src) => { const i = new Image(); i.src = src; await i.decode(); const c = document.createElement("canvas"); c.width = i.width; c.height = i.height; c.getContext("2d").drawImage(i, 0, 0); return c; };
    const finn = map.events[0].pages[0], item = proj.items[0], groups = {};
    for (const g of proj.autotiles) { const c = await load(g.sheet); groups[g.kind + (g.anim ? g.anim.frames : 0)] = [c.width, c.height, at(c, 2, 2), at(c, 50, 100)].join(" "); }
    return {
      tiles: Object.keys(proj.assets.tiles).filter((k) => k.startsWith("asset:")).sort(),
      a5: at(canvas((g) => A.drawTile(g, map.layers.ground[4], 0, 0)), 24, 24),
      tree: at(canvas((g) => A.drawTile(g, map.layers.decor[5], 0, 0)), 24, 24),
      pass: [map.layers.ground[4], map.layers.decor[5]].map((id) => A.tiles[id].pass),
      groups, finn: finn.charset, face: finn.commands[0].face, words: finn.commands[0].text,
      sprite: at(A.charFrameCanvas(A.charsetIndex(finn.charset), 0, 1), 24, 24),
      portrait: at(A.faceCanvas(A.charsetIndex(finn.charset)), 48, 48),
      icon: item.icon >= A.BASE_ICON_COUNT, iconColor: at(await load(proj.assets.icons[item.icon - A.BASE_ICON_COUNT]), 16, 16),
      slime: at(A.enemyCanvas(proj.enemies[0].sprite, "#fff", 100), 50, 80), title: proj.system.titlePicture, music: map.music,
      external: A.charsets.filter((c) => c.external).length,
    };
  });
  expect(seen.tiles).toEqual(["asset:tilesets/world_a5-t9.terrain", "asset:tilesets/world_b-t11"]);
  expect([seen.a5, seen.tree]).toEqual(["50,15,15", "60,45,15"]); // sheet column and row, in the color
  expect(seen.pass).toEqual([true, false]);
  expect(seen.groups).toEqual({
    a14: "384 144 10,0,0 10,15,30", // four frames of water
    a13: "288 144 10,210,0 10,225,0", // three of the waterfall
    blob470: "96 144 30,0,0 30,15,15", // the roof; the grass is checked in rm-art-cuts
  });
  expect([seen.finn, seen.face]).toEqual(["asset:characters/people-5", "asset:characters/people-5"]);
  expect([seen.sprite, seen.portrait]).toEqual(["70,15,15", "80,15,15"]);
  expect([seen.icon, seen.iconColor]).toEqual([true, "90,15,15"]);
  expect(seen.words).toMatch(/^Take this \\I\[\d{3,}\]$/);
  expect(seen.slime).toBe("1,2,3");
  expect([seen.title, seen.music]).toEqual(["asset:pictures/dawn", "asset:audio/harbor"]);
});
