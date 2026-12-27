/* RPGAtlas — tests-e2e/map-fights.spec.mjs
   A sword fight on the map pays like a battle when Rewards is ticked, and an
   enemy left on an empty last page no longer blocks the way. GPL-3.0-or-later. */

import { test, expect } from "@playwright/test";

test.use({ storageState: { cookies: [], origins: [] }, viewport: { width: 1000, height: 760 } });

/** The hero in the bottom left corner, with a weak slime to the right. */
function corner() {
  const D = window.DataDefaults, p = D.newProject(), m = p.maps[0];
  const slime = D.newPage(), gone = D.newPage();
  slime.charset = "slime_blob";
  Object.assign(slime.combat, { enabled: true, enemyId: p.enemies[0].id, hp: 1, rewards: true, defeatSelfSwitch: "A" });
  gone.cond.selfSw = "A";
  Object.assign(p.enemies[0], { exp: 7, gold: 30, drops: [{ kind: "item", id: 1, denominator: 1 }] });
  const x = 1, y = m.height - 2;
  m.encounters = { troops: [], rate: 0 };
  m.events = [Object.assign(D.newEvent(1, x + 1, y, "Slime"), { pages: [slime, gone] })];
  for (const ln of Object.keys(m.layers)) if (ln !== "ground") m.layers[ln] = m.layers[ln].map(() => 0);
  m.layers.ground = m.layers.ground.map(() => window.Assets.T.grass);
  delete m.build; delete m.layersAdv; delete m.zones; m.passOv = m.layers.ground.map(() => 0);
  m.hd2d = { enabled: true };
  Object.assign(p.system, { startMapId: m.id, startX: x, startY: y, startDir: 2, startGold: 1204 });
  return p;
}

test("beating a map enemy pays EXP, gold and finds, and clears the way", async ({ page }) => {
  await page.goto("/play.html");
  await page.waitForFunction(() => window.DataDefaults && window.Assets);
  await page.evaluate((src) => { localStorage.setItem("rpgatlas_project", JSON.stringify((0, eval)("(" + src + ")")())); }, corner.toString());
  await page.reload();
  await page.getByText("New Game", { exact: true }).click();
  await expect(page.locator(".titlewin")).toHaveCount(0);
  const now = () => page.evaluate(() => ({ exp: window.Atlas.game.party()[0]?.exp, x: window.Atlas.atlas.player?.x }));
  await expect.poll(async () => (await now()).exp).toBeGreaterThanOrEqual(0);
  const { exp } = await now();
  await expect(async () => {
    await page.keyboard.press("f", { delay: 80 });
    expect((await now()).exp).toBe(exp + 7);
  }).toPass({ timeout: 10_000 });
  await page.keyboard.press("ArrowRight", { delay: 250 });
  await expect.poll(async () => (await now()).x).toBeGreaterThanOrEqual(2);
  await page.keyboard.press("Escape", { delay: 80 });
  await expect(page.locator(".uilayer")).toContainText("1234");
});
