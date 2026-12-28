/* RPGAtlas — tests-e2e/char-size.spec.mjs
   Imported characters keep their full detail, and each has a size of its own:
   chosen next to a standard hero, saved with the game, and measured on the
   game's own picture. GPL-3.0-or-later (see LICENSE). */

import { test, expect } from "@playwright/test";
import { comeBack, newGame, playtest } from "./fixtures/fake-game.mjs";

const KEY = "asset:characters/giant";
const project = (page) => page.evaluate(() => JSON.parse(localStorage.getItem("rpgatlas_project")));

/** A game whose first actor wears a sheet of 88px frames: a slim figure, 28 by 70. */
async function gameWithGiant(page, name) {
  const root = await newGame(page, name);
  await page.evaluate((r) => {
    const c = document.createElement("canvas");
    c.width = 264; c.height = 352;
    const g = c.getContext("2d");
    for (let y = 0; y < 4; y++) for (let x = 0; x < 3; x++) {
      g.fillStyle = "#ff00ff";
      g.fillRect(x * 88 + 30, y * 88 + 10, 28, 70);
    }
    window.__ATLAS_TEST_HOST__.seedAssetFile(r, "import-assets/actors/giant.png", c.toDataURL("image/png").split(",")[1]);
  }, root);
  await comeBack(page);
  await page.waitForFunction((key) => window.Assets.charsetIndex(key) >= 0, KEY, { timeout: 20_000 });
  await expect(page.locator(".toast").first()).toBeVisible();
  for (const x of await page.locator(".toast-x").all()) await x.click();
  await page.keyboard.press("F1");
  await page.locator(".dbtabs-vert button", { hasText: /^Actors$/ }).click();
  await page.locator(".artsel select").first().selectOption(KEY);
}

/** How wide and tall the bright figure is on the game's screen. */
async function figure(page, address) {
  const game = await playtest(page, address);
  await game.getByText("New Game", { exact: true }).click();
  await game.waitForFunction(() => window.Atlas.atlas.scene === "map" && window.Atlas.atlas.player);
  await expect(game.locator(".titlewin")).toHaveCount(0);
  await game.waitForTimeout(1200); // the fade from the title
  const shot = (await game.locator("#stage").screenshot()).toString("base64");
  await game.close();
  return page.evaluate(async (src) => {
    const img = await createImageBitmap(await (await fetch("data:image/png;base64," + src)).blob());
    const g = new OffscreenCanvas(img.width, img.height).getContext("2d");
    g.drawImage(img, 0, 0);
    const px = g.getImageData(0, 0, img.width, img.height).data;
    let [x0, y0, x1, y1] = [1e9, 1e9, -1, -1];
    for (let y = 0; y < img.height; y++) for (let x = 0; x < img.width; x++) {
      const i = (y * img.width + x) * 4;
      if (px[i] < 70 || px[i + 2] < 70 || px[i + 1] > px[i] * 0.4) continue;
      x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
    }
    return { wide: x1 - x0 + 1, tall: y1 - y0 + 1, foot: y1, middle: (x0 + x1) / 2 };
  }, shot);
}

test("a detailed sheet stays sharp, and its size is chosen next to a hero", async ({ page }) => {
  await gameWithGiant(page, "Size");
  // One tile wide as always, with every pixel of the sheet still in it.
  expect(await page.evaluate((key) => {
    const c = window.Assets.charFrameCanvas(window.Assets.charsetIndex(key), 0, 1);
    return [c.width, c.height, c.shown.w, c.shown.h];
  }, KEY)).toEqual([88, 88, 48, 48]);

  const button = page.locator(".db-modal button", { hasText: "%…" }), dialog = page.locator(".modal.char-size");
  await button.click();
  await dialog.locator("input[type=number]").fill("300");
  await dialog.locator("button", { hasText: "Cancel" }).click();
  await expect(button).toHaveText("100%…");
  await button.click();
  await dialog.locator("button", { hasText: "As big as the picture itself" }).click();
  await expect(dialog.locator("input[type=number]")).toHaveValue("183");
  await dialog.locator("button", { hasText: "OK" }).click();
  await expect(button).toHaveText("183%…");
  await expect.poll(async () => (await project(page)).assets.charSizes).toEqual({ [KEY]: 1.83 });

  // Back to 100% leaves nothing behind.
  await button.click();
  await dialog.locator("button", { hasText: "One tile wide" }).click();
  await dialog.locator("button", { hasText: "OK" }).click();
  await expect.poll(async () => (await project(page)).assets.charSizes).toBeUndefined();
});

test("an event shows and changes the same size without losing its own edits", async ({ page }) => {
  await gameWithGiant(page, "Event");
  await page.locator(".db-modal .modal-btns button").first().click();
  await page.keyboard.press("Tab");
  await expect(page.locator("#status").first()).toContainText("Event");
  const at = await page.locator("#mapcanvas").evaluate((c) => { const r = c.getBoundingClientRect(); return [r.left + 100, r.top + 100]; });
  await page.mouse.dblclick(...at);
  const editor = page.locator(".event-modal");
  await expect(editor).toBeVisible();
  await editor.locator(".artsel select").first().selectOption(KEY);
  await editor.locator("button", { hasText: "%…" }).click();
  await page.locator(".modal.char-size input[type=number]").fill("150");
  await page.locator(".modal.char-size button", { hasText: "OK" }).click();
  await expect(editor.locator("button", { hasText: "%…" })).toHaveText("150%…");
  await expect(editor.locator(".artsel select").first()).toHaveValue(KEY);
  await page.getByRole("button", { name: "OK", exact: true }).click();
  await expect.poll(async () => { const p = await project(page); return [p.maps[0].events[0]?.pages[0].charset, p.assets.charSizes]; }).toEqual([KEY, { [KEY]: 1.5 }]);
});

test("the game draws it that big, with its feet on the same spot", async ({ page }) => {
  test.setTimeout(90_000);
  await gameWithGiant(page, "Play");
  await page.locator(".db-modal .modal-btns button").first().click();
  await expect.poll(async () => (await project(page)).actors[0].charset).toBe(KEY);
  const sized = (size) => page.evaluate(([key, size]) => {
    const p = JSON.parse(localStorage.getItem("rpgatlas_project"));
    p.system.screenWidth = 816; p.system.screenHeight = 624;
    p.system.billboard = { player: "same" };
    p.assets.charSizes = { [key]: size };
    localStorage.setItem("rpgatlas_project", JSON.stringify(p));
  }, [KEY, size]);
  for (const address of ["/play.html?hd2d=0", "/play.html?hd2d=1"]) {
    await sized(1);
    const one = await figure(page, address);
    await sized(2);
    const two = await figure(page, address);
    expect(one.tall / one.wide).toBeGreaterThan(2.1);
    expect(Math.abs(two.wide / one.wide - 2)).toBeLessThan(0.25);
    expect(Math.abs(two.tall / one.tall - 2)).toBeLessThan(0.15);
    expect(Math.abs(two.middle - one.middle)).toBeLessThan(3);
    expect(Math.abs(two.foot - one.foot)).toBeLessThan(9); // the blank edge under the feet grows too
  }
});
