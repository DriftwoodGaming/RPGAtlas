/* RPGAtlas — tests-e2e/import-folder.spec.mjs
   The import-assets drop folder and the picture pickers, driven through the
   ?fakehost test host: a file pasted into import-assets/<kind> must arrive by
   itself and be selectable where that kind of art is used.
   GPL-3.0-or-later (see LICENSE). */

import { test, expect } from "@playwright/test";

async function newGame(page, name) {
  await page.goto("/index.html?fakehost");
  await page.goto("/index.html?fakehost");
  await page.evaluate(() => window.__ATLAS_TEST_HOST__.setNextDirectory("/Games"));
  await page.locator(".pm-bigbtn", { hasText: "New Project" }).click();
  await page.locator(".pm-form .pm-input").fill(name);
  await page.locator(".pm-template", { hasText: "Empty map" }).click();
  await page.locator(".pm-btn", { hasText: "Choose folder…" }).click();
  await page.locator(".pm-btn", { hasText: "Make my game" }).click();
  await expect(page.locator("#save-ind")).toBeVisible();
  return "/Games/" + name;
}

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

const comeBack = (page) => page.evaluate(() => window.dispatchEvent(new Event("focus")));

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
    await page.locator(".menu-item", { hasText: "Asset Browser" }).click();
    await expect(page.locator(".ab-problems")).toContainText("sketch.psd");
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
