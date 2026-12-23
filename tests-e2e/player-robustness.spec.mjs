/* RPGAtlas — tests-e2e/player-robustness.spec.mjs
   The player keeps running after a one-off error, and long HD-2D sessions don't
   pile up GPU textures for see-through characters. GPL-3.0-or-later. */
import { test, expect } from "@playwright/test";
import { gotoWithAtlasQuest } from "./fixtures/atlas-quest.mjs";

async function start(page, hd) {
  await gotoWithAtlasQuest(page, "/play.html?hd2d=" + hd);
  await page.getByText("New Game", { exact: true }).click();
  await page.waitForFunction(() => window.Atlas.atlas.scene === "map");
}

test("one failed frame does not freeze the game", async ({ page }) => {
  await start(page, 0);
  const frames = await page.evaluate(async () => {
    const g = document.getElementById("gamecanvas").getContext("2d");
    const real = g.clearRect;
    let calls = 0;
    g.clearRect = function (...a) {
      if (++calls === 1) throw new Error("test: one bad frame");
      return real.apply(this, a);
    };
    await new Promise((r) => setTimeout(r, 1000));
    return calls;
  });
  expect(frames).toBeGreaterThan(5);
});

test("a see-through character reuses its textures", async ({ page }) => {
  await start(page, 1);
  const textures = () => page.evaluate(() => window.RPGATLAS_RENDERER_STATS().textures);
  await page.evaluate(() => { window.Atlas.atlas.player.opacity = 128; });
  await page.waitForTimeout(700);
  const before = await textures();
  await page.waitForTimeout(2000);
  expect(await textures() - before).toBeLessThan(10);
});
