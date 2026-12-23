/* RPGAtlas — tests-e2e/touch-controls.spec.mjs
   On-screen buttons on a phone-sized touch screen: they appear, walk the
   player, open and close the pause menu, and stay away on a desktop.
   GPL-3.0-or-later. */
import { test, expect } from "@playwright/test";
import { gotoWithAtlasQuest } from "./fixtures/atlas-quest.mjs";

const position = (page) => page.evaluate(() => {
  const p = window.Atlas.atlas.player;
  return [p.x, p.y];
});
async function start(page) {
  await gotoWithAtlasQuest(page, "/play.html?hd2d=0");
  await page.getByText("New Game", { exact: true }).click();
  await page.waitForFunction(() => window.Atlas.atlas.scene === "map" && window.Atlas.atlas.player);
}

test.describe("phone", () => {
  test.use({ viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true });

  test("the pad walks, and Back opens and closes the menu", async ({ page }) => {
    await start(page);
    const pad = page.locator(".touch-pad");
    await expect(pad).toBeVisible();
    const box = await pad.boundingBox();
    const touch = await page.context().newCDPSession(page);
    const at = (fx, fy) => [{ x: box.x + box.width * fx, y: box.y + box.height * fy }];
    const from = await position(page);
    for (const [fx, fy] of [[0.9, 0.5], [0.1, 0.5], [0.5, 0.9], [0.5, 0.1]]) {
      await touch.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: at(fx, fy) });
      await page.waitForTimeout(500);
      await touch.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
      if (String(await position(page)) !== String(from)) break;
    }
    expect(await position(page)).not.toEqual(from);
    // Let go: the player finishes the step and stops.
    await page.waitForTimeout(400);
    const rest = await position(page);
    await page.waitForTimeout(400);
    expect(await position(page)).toEqual(rest);

    const back = page.locator('.touch-btn[data-action="cancel"]');
    await back.tap();
    await expect(page.locator(".menu-list").first()).toBeVisible();
    await back.tap();
    await expect(page.locator(".menu-list")).toHaveCount(0);
  });

  test("the option turns the buttons off", async ({ page }) => {
    await gotoWithAtlasQuest(page, "/play.html?hd2d=0");
    await page.evaluate(() => localStorage.setItem("rpgatlas_options", JSON.stringify({ touchControls: "off" })));
    await page.reload();
    await page.getByText("New Game", { exact: true }).tap();
    await page.waitForFunction(() => window.Atlas.atlas.scene === "map");
    await expect(page.locator("#touch-controls")).toHaveCount(0);
  });
});

test.describe("phone held upright", () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  test("the whole picture and every button fit on the screen", async ({ page }) => {
    await start(page);
    for (const sel of ["#stage", ".touch-pad", ".touch-ok", ".touch-cancel", ".touch-dash"]) {
      const box = await page.locator(sel).boundingBox();
      expect(box.x, sel).toBeGreaterThanOrEqual(-1);
      expect(box.y, sel).toBeGreaterThanOrEqual(-1);
      expect(box.x + box.width, sel).toBeLessThanOrEqual(391);
      expect(box.y + box.height, sel).toBeLessThanOrEqual(845);
    }
  });
});

test("a desktop with a mouse never shows them", async ({ page }) => {
  await start(page);
  await expect(page.locator("#touch-controls")).toHaveCount(0);
});
