/* RPGAtlas — tests-e2e/day-clock.spec.mjs
   The game's clock really runs: a shop closes at night, and a bell can bring
   the morning back. GPL-3.0-or-later. */

import { test, expect } from "@playwright/test";

test.use({ storageState: { cookies: [], origins: [] }, viewport: { width: 1000, height: 760 } });

/** A meadow with a shopkeeper above the hero (closed at night) and a bell to the left. */
function meadow() {
  const D = window.DataDefaults, p = D.newProject(), m = p.maps[0], say = (text) => ({ t: "text", text });
  const page = (over, commands) => { const q = D.newPage(); Object.assign(q.cond, over.cond || {}); q.charset = "merchant"; q.trigger = "action"; q.commands = commands; return q; };
  const event = (id, x, y, pages) => Object.assign(D.newEvent(id, x, y, "E" + id), { pages });
  m.encounters = { troops: [], rate: 0 };
  m.events = [
    event(1, 6, 5, [page({}, [say("Open")]), page({ cond: { timeBand: "night" } }, [say("Closed")])]),
    event(2, 5, 6, [page({}, [{ t: "time", hour: 8 }, say("Good morning")])]),
  ];
  for (const ln of Object.keys(m.layers)) if (ln !== "ground") m.layers[ln] = m.layers[ln].map(() => 0);
  m.layers.ground = m.layers.ground.map(() => window.Assets.T.grass);
  delete m.build; delete m.layersAdv; delete m.zones; m.passOv = m.layers.ground.map(() => 0);
  Object.assign(p.system, { startMapId: m.id, startX: 6, startY: 6, startDir: 3, startHour: 20, dayLength: 2 });
  return p;
}

test("a shop closes when the clock reaches night, and a bell brings the morning", async ({ page }) => {
  await page.goto("/play.html");
  await page.waitForFunction(() => window.DataDefaults && window.Assets);
  await page.evaluate((src) => { localStorage.setItem("rpgatlas_project", JSON.stringify((0, eval)("(" + src + ")")())); }, meadow.toString());
  await page.reload();
  await page.getByText("New Game", { exact: true }).click();
  await expect(page.locator(".titlewin")).toHaveCount(0);
  const hour = () => page.evaluate(() => window.Atlas.game.getTimeOfDay()), message = page.locator(".msgwin");
  async function talk(key) {
    await page.keyboard.press(key, { delay: 80 });
    await expect(async () => {
      if (!(await message.isVisible())) await page.keyboard.press("Enter");
      await expect(message).toBeVisible({ timeout: 600 });
    }).toPass({ timeout: 10_000 });
    await expect(message).toContainText(/Open|Closed|Good morning/);
    return (await message.innerText()).trim();
  }
  async function hush() {
    await expect(async () => {
      if (await message.isVisible()) await page.keyboard.press("Enter");
      await expect(message).toBeHidden({ timeout: 400 });
    }).toPass({ timeout: 10_000 });
  }
  await expect.poll(hour).toBeGreaterThanOrEqual(20);
  expect(await talk("ArrowUp")).toContain("Open");
  // Time waits while people talk.
  const during = await hour();
  await page.waitForTimeout(700);
  expect(await hour()).toBe(during);
  await hush();
  await expect.poll(hour, { timeout: 20_000 }).toBeGreaterThan(21);
  expect(await talk("ArrowUp")).toContain("Closed");
  await hush();
  expect(await talk("ArrowLeft")).toContain("Good morning");
  await hush();
  const morning = await hour();
  expect(morning).toBeGreaterThanOrEqual(8);
  expect(morning).toBeLessThan(10);
  expect(await talk("ArrowUp")).toContain("Open");
});
