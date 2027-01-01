/* RPGAtlas — tests-e2e/import-folder.spec.mjs
   The import-assets drop folder and the picture pickers, driven through the
   ?fakehost test host: a file pasted into import-assets/<kind> must arrive by
   itself and be selectable where that kind of art is used.
   GPL-3.0-or-later (see LICENSE). */

import { test, expect } from "@playwright/test";
import { comeBack, newGame, playtest } from "./fixtures/fake-game.mjs";

/** Draw a w×h picture in the page and paste it into the game's folder. */
const paste = (page, root, relPath, w, h, color) => page.evaluate(([root, relPath, w, h, color]) => {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const g = c.getContext("2d");
  for (let y = 0; y < h; y += 48) for (let x = 0; x < w; x += 48) {
    g.fillStyle = color;
    g.fillRect(x + 12, y + 6, 24, 40);
    g.fillStyle = "#" + ((x * 7919 + y * 104729 + 0x334455) & 0xffffff).toString(16).padStart(6, "0");
    g.fillRect(x + 18, y + 12, 12, 12);
  }
  window.__ATLAS_TEST_HOST__.seedAssetFile(root, relPath, c.toDataURL("image/png").split(",")[1]);
}, [root, relPath, w, h, color]);

const BARMAID = "asset:characters/barmaid";
const keys = (page, root) => page.evaluate((r) => window.__ATLAS_TEST_HOST__.readAssetIndex(r).map((m) => m.key).sort(), root);
/** The game's own files under assets/characters. */
const copies = (page, root) => page.evaluate((r) =>
  Object.keys(JSON.parse(localStorage.getItem("atlas.fakehost.assetfiles"))[r] || {}).filter((rel) => rel.startsWith("assets/characters/")), root);

/** Give the first actor the pasted sprite, and wait until the game is saved. */
async function useBarmaid(page) {
  await page.keyboard.press("F1");
  await page.locator(".dbtabs-vert button", { hasText: /^Actors$/ }).click();
  await page.locator(".artsel select").first().selectOption(BARMAID);
  for (const x of await page.locator(".toast-x").all()) await x.click(); // they lie over the OK button
  await page.locator(".db-modal .modal-btns button").first().click();
  await expect(page.locator(".db-modal")).toHaveCount(0);
  await expect.poll(() => page.evaluate((key) =>
    JSON.parse(localStorage.getItem("rpgatlas_project")).actors[0].charset === key, BARMAID), { timeout: 10_000 }).toBe(true);
}

test.describe("import-assets folder", () => {
  test("pasted art arrives by itself and can be picked", async ({ page }) => {
    const root = await newGame(page, "Drop");
    await paste(page, root, "import-assets/enemies/bog-beast.png", 96, 96, "#446622");
    await paste(page, root, "import-assets/actors/pilot.png", 144, 192, "#884422");
    await paste(page, root, "import-assets/battlebacks/harbor.png", 480, 288, "#224488");
    await comeBack(page);
    await expect(page.locator(".toast").first()).toBeVisible({ timeout: 20_000 });
    await expect.poll(() => page.evaluate((r) =>
      window.__ATLAS_TEST_HOST__.readAssetIndex(r).map((m) => m.key).sort(), root), { timeout: 20_000 })
      .toEqual(["asset:characters/pilot", "asset:enemies/bog-beast", "asset:pictures/harbor"]);

    // Enemy: Browse… shows it under My art, and picking it sets the field.
    await page.keyboard.press("F1");
    await page.locator(".dbtabs-vert button", { hasText: /^Enemies$/ }).click();
    await page.locator(".db-modal .dblist li, .dblist li").first().click();
    await page.locator(".artsel button", { hasText: "Browse…" }).first().click();
    await page.locator('.art-picker .art-card[data-key="asset:enemies/bog-beast"]').click();
    await expect(page.locator(".artsel select").first()).toHaveValue("asset:enemies/bog-beast");

    // System ▸ Screen: the battle background is offered too.
    await page.locator(".dbtabs-vert button", { hasText: /^System$/ }).click();
    await page.getByRole("button", { name: "Screen", exact: true }).or(page.getByRole("tab", { name: "Screen", exact: true })).first().click();
    const back = page.locator("label", { hasText: "Battle background" }).locator("select");
    await back.selectOption("asset:pictures/harbor");
    await expect(back).toHaveValue("asset:pictures/harbor");
  });

  test("a changed picture updates in place; a file that can't be used is explained", async ({ page }) => {
    const root = await newGame(page, "Change");
    const index = () => page.evaluate((r) => window.__ATLAS_TEST_HOST__.readAssetIndex(r).map((m) => [m.key, m.hash]), root);
    await paste(page, root, "import-assets/enemies/imp.png", 96, 96, "#446622");
    await comeBack(page);
    await expect.poll(async () => (await index()).length, { timeout: 20_000 }).toBe(1);
    const [[key, hash]] = await index();
    await paste(page, root, "import-assets/enemies/imp.png", 96, 96, "#aa2266");
    await page.evaluate((r) => window.__ATLAS_TEST_HOST__.seedAssetFile(r, "import-assets/enemies/sketch.psd", btoa("8BPS")), root);
    await comeBack(page);
    await expect.poll(async () => { const all = await index(); return all.length === 1 && all[0][0] === key && all[0][1] !== hash; }, { timeout: 20_000 }).toBe(true);
    await page.locator("#menus .menu-label", { hasText: "Tools" }).click();
    await page.locator(".menu-item", { hasText: "Resource Manager" }).click();
    await expect(page.locator(".my-problems")).toContainText("sketch.psd");
  });

  test("a pasted character is what a playtest shows", async ({ page }) => {
    test.setTimeout(60_000);
    const root = await newGame(page, "Barmaid");
    await paste(page, root, "import-assets/actors/barmaid.png", 144, 192, "#884422");
    await comeBack(page);
    await expect.poll(() => keys(page, root), { timeout: 20_000 }).toEqual([BARMAID]);
    await useBarmaid(page);

    const game = await playtest(page);
    await expect.poll(() => game.evaluate((key) => window.Assets ? window.Assets.charsetIndex(key) : -1, BARMAID), { timeout: 20_000 }).toBeGreaterThanOrEqual(0);
    await expect.poll(() => game.evaluate((key) => {
      const c = window.Assets.charFrameCanvas(window.Assets.charsetIndex(key), 0, 1);
      return Array.from(c.getContext("2d").getImageData(14, 40, 1, 1).data).join();
    }, BARMAID)).toBe("136,68,34,255");
  });

  test("a picture the game lost its copy of is put back", async ({ page }) => {
    test.setTimeout(60_000);
    const root = await newGame(page, "Lost");
    // Pasted into assets/ first, as the old note there said...
    await paste(page, root, "assets/characters/barmaid.png", 144, 192, "#884422");
    await comeBack(page);
    await expect.poll(() => keys(page, root), { timeout: 20_000 }).toEqual([BARMAID]);
    await useBarmaid(page);
    // ...then moved to import-assets.
    await paste(page, root, "import-assets/actors/barmaid.png", 144, 192, "#884422");
    await page.evaluate((r) => window.__ATLAS_TEST_HOST__.deleteAssetFile(r, "assets/characters/barmaid.png"), root);
    await comeBack(page);
    await expect.poll(() => copies(page, root), { timeout: 20_000 }).toHaveLength(1);
    expect(await keys(page, root)).toEqual([BARMAID]);

    // The list itself was emptied while the game still uses her (what happened to a real game).
    await page.evaluate((r) => {
      const all = JSON.parse(localStorage.getItem("atlas.fakehost.assetindex"));
      all[r] = "[]";
      localStorage.setItem("atlas.fakehost.assetindex", JSON.stringify(all));
      const files = JSON.parse(localStorage.getItem("atlas.fakehost.assetfiles"));
      for (const rel of Object.keys(files[r])) if (rel.startsWith("assets/characters/")) delete files[r][rel];
      localStorage.setItem("atlas.fakehost.assetfiles", JSON.stringify(files));
    }, root);
    await page.goto("/index.html?fakehost");
    await page.locator(".pm-recent", { hasText: "Lost" }).click();
    await expect.poll(() => keys(page, root), { timeout: 20_000 }).toEqual([BARMAID]);
    expect(await copies(page, root)).toHaveLength(1);
  });

  test("Your Art renames a thing everywhere, and only removes what nothing uses", async ({ page }) => {
    test.setTimeout(60_000);
    const root = await newGame(page, "Tidy");
    await paste(page, root, "import-assets/actors/barmaid.png", 144, 192, "#884422");
    await paste(page, root, "import-assets/enemies/imp.png", 96, 96, "#446622");
    await comeBack(page);
    await expect.poll(() => keys(page, root), { timeout: 20_000 }).toEqual([BARMAID, "asset:enemies/imp"]);
    await useBarmaid(page);
    await page.locator("#menus .menu-label", { hasText: "Tools" }).click();
    await page.locator(".menu-item", { hasText: "Resource Manager" }).click();
    const cell = (key) => page.locator(`.resource-modal .res-cell[data-key="${key}"]`);
    await expect(cell(BARMAID)).toContainText("in your game");
    await expect(cell(BARMAID).locator("button", { hasText: "Remove" })).toHaveCount(0);

    await cell(BARMAID).locator("button", { hasText: "Rename" }).click();
    await page.locator('.modal input[type="text"]').last().fill("azrael");
    await page.locator(".overlay").last().locator("button", { hasText: "OK" }).click();
    await expect(cell("asset:characters/azrael")).toContainText("in your game");

    await cell("asset:enemies/imp").locator("button", { hasText: "Remove" }).click();
    await page.locator(".overlay").last().locator("button", { hasText: "OK" }).click();
    await expect(cell("asset:enemies/imp")).toHaveCount(0);
    // It stays away although its file is still in the folder, and nothing else came back.
    await page.locator(".resource-modal button", { hasText: "Look Again" }).click();
    await expect(page.locator(".resource-modal")).toContainText("Nothing new.", { timeout: 20_000 });
    expect(await keys(page, root)).toEqual(["asset:characters/azrael"]);
    // Taken out of the folder and pasted in again, it is welcome.
    const gone = "import-assets/enemies/imp.png";
    await page.evaluate(([r, f]) => window.__ATLAS_TEST_HOST__.deleteAssetFile(r, f), [root, gone]);
    await page.locator(".resource-modal button", { hasText: "Look Again" }).click();
    await expect(page.locator(".resource-modal")).toContainText("Nothing new.");
    await paste(page, root, gone, 96, 96, "#446622");
    await comeBack(page);
    await expect(cell("asset:enemies/imp")).toBeVisible({ timeout: 20_000 });
  });

  test("Remove Not Used keeps tiles that are only in a saved piece or a saved stamp", async ({ page }) => {
    test.setTimeout(60_000);
    const root = await newGame(page, "Saved");
    const names = ["fence", "moss", "shed", "slab"]; // each its own color: the same picture twice arrives once
    for (const [i, name] of names.entries()) await paste(page, root, `import-assets/tilesets/${name}.png`, 48, 48, "#88442" + i);
    await comeBack(page);
    const doc = () => page.evaluate((r) => JSON.parse(JSON.parse(localStorage.getItem("atlas.fakehost.docs"))[r]), root);
    const keyOf = async (name) => (await keys(page, root)).find((key) => key.startsWith("asset:tilesets/" + name));
    await expect.poll(async () => { // arrived, numbered and saved
      const { tiles } = (await doc()).assets, all = await keys(page, root);
      return all.length === 4 && all.every((key) => tiles[key]);
    }, { timeout: 20_000 }).toBe(true);
    const [fence, , shed] = await Promise.all(names.map(keyOf));

    // Closed, given a saved piece and a saved stamp, and opened again.
    await page.goto("/index.html?fakehost");
    await page.evaluate(([r, fence, shed]) => {
      const docs = JSON.parse(localStorage.getItem("atlas.fakehost.docs")), game = JSON.parse(docs[r]), id = game.assets.tiles;
      game.piecePresets = [{ id: 1, name: "My shed", pieces: [{ id: 1, kind: "block", x: 0, y: 0, z: 0, w: 1, d: 1, h: 1, front: id[shed] }] }];
      game.stamps = [{ id: 1, name: "Fence", w: 1, h: 1, layers: { decor: [id[fence]] } }];
      docs[r] = JSON.stringify(game);
      localStorage.setItem("atlas.fakehost.docs", JSON.stringify(docs));
    }, [root, fence, shed]);
    await page.locator(".pm-recent", { hasText: "Saved" }).click();
    await expect(page.locator("#save-ind")).toBeVisible();

    await page.locator("#menus .menu-label", { hasText: "Tools" }).click();
    await page.locator(".menu-item", { hasText: "Resource Manager" }).click();
    for (const key of [fence, shed]) await expect(page.locator(`.resource-modal .res-cell[data-key="${key}"]`)).toContainText("in your game");
    await page.locator(".resource-modal button", { hasText: "Remove 2 Not Used" }).click();
    await page.locator(".overlay").last().locator("button", { hasText: "OK" }).click();
    await expect.poll(() => keys(page, root)).toEqual([fence, shed]);
  });

  test("sounds and songs are listed by their names, like pictures", async ({ page }) => {
    const root = await newGame(page, "Tunes");
    await page.evaluate((r) => {
      const wav = "RIFF\x2c\0\0\0WAVEfmt \x10\0\0\0\x01\0\x01\0\x40\x1f\0\0\x40\x1f\0\0\x01\0\x08\0data\x08\0\0\0" + "\x80".repeat(8);
      window.__ATLAS_TEST_HOST__.seedAssetFile(r, "import-assets/music/Candy Waltz.wav", btoa(wav));
    }, root);
    await comeBack(page);
    await expect.poll(() => keys(page, root), { timeout: 20_000 }).toEqual(["asset:audio/candy-waltz"]);
    await page.locator("#menus .menu-label", { hasText: "Tools" }).click();
    await page.locator(".menu-item", { hasText: "Audio Manager" }).click();
    await page.getByRole("button", { name: "Your own audio" }).or(page.getByRole("tab", { name: "Your own audio" })).first().click();
    await expect(page.locator(".modal").last()).toContainText("Candy Waltz");
  });

  test("a pasted effect sheet can be seen, from its first picture to its last", async ({ page }) => {
    const root = await newGame(page, "Effects");
    await paste(page, root, "import-assets/animations/Zap.png", 480, 192, "#ffcc22");
    await comeBack(page);
    await expect.poll(() => keys(page, root), { timeout: 20_000 }).toEqual(["asset:characters/zap"]);
    await page.keyboard.press("F1");
    await page.locator(".dbtabs-vert button", { hasText: /^Animations$/ }).click();
    await page.getByRole("button", { name: "+ New", exact: true }).click();
    await page.getByRole("button", { name: "Flipbook", exact: true }).click();
    const box = (name) => page.locator("label", { hasText: name }).locator("input, select").first();
    await box("Sheet").selectOption("asset:characters/zap");
    await expect(box("From frame")).toHaveValue("0");
    await expect(box("To frame")).toHaveValue("9");
    await page.locator(".anim-options label", { hasText: "Repeat" }).locator("input").check();
    await page.getByRole("button", { name: "Play", exact: false }).last().click();
    await expect.poll(() => page.evaluate(() => {
      const el = document.querySelector(".anim-arena .fx-anim-flipbook");
      return el ? getComputedStyle(el).backgroundImage : "";
    }), { timeout: 10_000, intervals: [50] }).toMatch(/^url\(/);
  });
});

test("the tile palette finds tiles by name and paints what was clicked", async ({ page }) => {
  await page.goto("/index.html");
  await expect(page.locator("#save-ind")).toBeVisible();
  await page.locator("#palette-search").fill("scarecrow");
  await page.locator("#palette").click({ position: { x: 24, y: 24 } });
  await expect(page.locator("#status-text")).toContainText("Scarecrow");
  await page.locator("#palette-search").fill("nothing like this");
  await page.locator("#palette").click({ position: { x: 24, y: 24 } });
  await expect(page.locator("#status-text")).toContainText("Scarecrow");
});
