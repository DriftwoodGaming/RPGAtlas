/* RPGAtlas — tests-e2e/monsters.spec.mjs
   Monsters in the editor: the galleries that add built-in ones to a game, the Enemies
   and Troops tabs, and the ready-made Monster and Boss events; and on the map, a
   monster that chases the player. GPL-3.0-or-later (see LICENSE). */

import { test, expect } from "@playwright/test";

test.use({ storageState: { cookies: [], origins: [] }, viewport: { width: 1400, height: 900 } });

/** Set SHOTS to a folder to look at what the test sees. */
const shot = async (page, name) => { if (process.env.SHOTS) await page.screenshot({ path: process.env.SHOTS + "/" + name + ".png" }); };
const saved = (page) => page.evaluate(() => JSON.parse(localStorage.getItem("rpgatlas_project")));
const top = (page) => page.locator(".modal").last();
const fld = (page, label) => top(page).locator(".fld").filter({ has: page.locator(":scope > span").getByText(label, { exact: true }) }).first();

/** A new game on a flat meadow. `old`: from before there was a monster library. */
function meadow(old) {
  const D = window.DataDefaults, T = window.Assets.T, p = D.newProject(), m = p.maps[0];
  const W = 20, H = 14, n = W * H, zeros = () => Array(n).fill(0);
  Object.assign(m, {
    width: W, height: H, events: [], shadows: zeros(), passOv: zeros(), heights: zeros(), regions: zeros(), lights: [],
    encounters: { troops: [], rate: 0 }, layers: { ground: Array(n).fill(T.grass), decor: zeros(), decor2: zeros(), over: zeros() },
  });
  delete m.layersAdv; delete m.zones; delete m.build;
  p.commonEvents = []; p.system.startMapId = m.id; p.system.startX = 4; p.system.startY = 7;
  if (old) {
    p.enemies = p.enemies.slice(0, 2).map((e) => ({ ...e, traits: [], actions: [{ skillId: 0, weight: 5 }] }));
    p.troops = p.troops.slice(0, 1);
    p.skills = p.skills.slice(0, 26);
    p.system.types.enemyCategories = p.system.types.enemyCategories.slice(0, 5);
  }
  return p;
}
async function openEditor(page, old = false) {
  await page.goto("/play.html");
  await page.waitForFunction(() => window.DataDefaults && window.Assets);
  await page.evaluate(([src, o]) => localStorage.setItem("rpgatlas_project", JSON.stringify((0, eval)("(" + src + ")")(o))), [meadow.toString(), old]);
  await page.goto("/index.html");
  await expect(page.locator("#save-ind")).toBeVisible({ timeout: 20_000 });
}
async function openTab(page, name) {
  if (!(await page.locator(".db-modal").count())) await page.keyboard.press("F1");
  await page.locator(".dbtabs-vert button", { hasText: new RegExp("^" + name + "$") }).click();
}
/** Choose a ready-made event and click the middle of the map. */
async function place(page, name) {
  await page.click("[data-task=events]");
  await page.locator(".quick").getByRole("button", { name, exact: true }).click();
  const stage = await page.locator("#stage").boundingBox();
  await page.mouse.click(stage.x + stage.width * 0.55, stage.y + stage.height * 0.62);
  await expect(top(page)).toBeVisible();
}

test("an older game takes built-in monsters from the gallery", async ({ page }) => {
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  await openEditor(page, true);
  await openTab(page, "Enemies");
  await expect(page.locator(".dblist li")).toHaveCount(2);
  await page.getByRole("button", { name: "Built-in…" }).click();
  const gallery = top(page);
  await expect(gallery.locator(".monster-card").first().locator("canvas")).toBeVisible();
  await shot(page, "gallery");
  await gallery.getByLabel("Search monsters").fill("goblin sham");
  await expect(gallery.locator(".monster-card")).toHaveCount(1);
  await gallery.locator(".monster-card").click();
  await expect(gallery.locator(".monster-about")).toContainText("fair fight at about level");
  await expect(gallery.locator(".monster-about")).toContainText("Dark Mending");
  await expect(gallery.locator(".monster-walker canvas")).toBeVisible();
  await gallery.getByRole("button", { name: "Add to my game" }).click();
  await expect(gallery.locator(".monster-card")).toContainText("in this game");
  await gallery.getByRole("button", { name: "Close", exact: true }).click();
  // The new one is shown, with its skills, its kind and a troop to meet it in.
  await expect(fld(page, "Name").locator("input")).toHaveValue("Goblin Shaman");
  await expect.poll(async () => (await saved(page)).enemies.length, { timeout: 10_000 }).toBe(3);
  const p = await saved(page), shaman = p.enemies[2];
  expect(shaman.actions.filter((a) => a.skillId).every((a) => p.skills.some((s) => s.id === a.skillId))).toBe(true);
  expect(p.troops.some((t) => t.enemies.includes(shaman.id))).toBe(true);
  expect(errors).toEqual([]);
});

test("every missing one can be added at once", async ({ page }) => {
  await openEditor(page, true);
  await openTab(page, "Enemies");
  await page.getByRole("button", { name: "Built-in…" }).click();
  await top(page).getByRole("button", { name: "Add all that are missing" }).click();
  await expect(top(page).getByRole("button", { name: "Add all that are missing" })).toBeHidden();
  await expect.poll(async () => (await saved(page)).enemies.length, { timeout: 10_000 }).toBeGreaterThanOrEqual(74);
  expect((await saved(page)).troops.length).toBeGreaterThanOrEqual(55);
});

test("the Enemies tab: pictures, a summary that follows, and actions in plain words", async ({ page }) => {
  await openEditor(page);
  await openTab(page, "Enemies");
  await page.locator(".dblist li", { hasText: "Goblin Sneak" }).click();
  await expect(page.locator(".enemy-walker canvas")).toBeVisible();
  await expect(page.locator(".state-summary")).toContainText("A fair fight at about level");
  await shot(page, "enemy-stats");
  await page.locator(".dbform").getByRole("button", { name: "Actions (AI)" }).or(page.locator(".dbform").getByRole("tab", { name: "Actions (AI)" })).first().click();
  await expect(page.locator(".enemy-action").first()).toBeVisible();
  await shot(page, "enemy-actions");
  const rows = page.locator(".enemy-action"), before = await rows.count();
  await page.getByRole("button", { name: "+ add action" }).click();
  await expect(rows).toHaveCount(before + 1);
  const row = rows.last();
  await row.locator("select").first().selectOption("call");
  await row.locator("select").nth(1).selectOption({ label: await row.locator("select").nth(1).locator("option", { hasText: "Sewer Rat" }).textContent() });
  await row.getByLabel("When").selectOption("alone");
  await row.getByLabel("At most").fill("2");
  await expect(page.locator(".state-summary")).toContainText("Sewer Rat for help when it is alone, at most twice", { ignoreCase: true });
  await expect.poll(async () => {
    const p = await saved(page);
    return p.enemies.find((e) => e.name === "Goblin Sneak").actions.at(-1);
  }, { timeout: 10_000 }).toEqual({ skillId: 0, weight: 3, act: "call", enemyId: (await saved(page)).enemies.find((e) => e.name === "Sewer Rat").id, cond: { kind: "alone" }, times: 2 });
});

test("the Troops tab shows who is in it, and lets you choose by picture", async ({ page }) => {
  await openEditor(page);
  await openTab(page, "Troops");
  await page.locator(".dblist li", { hasText: "Goblin Ambush" }).click();
  await expect(page.locator(".troop-stage canvas")).toBeVisible();
  await expect(page.locator(".troop-fair")).toContainText("EXP");
  await shot(page, "troop");
  await page.locator(".troop-slot").nth(3).getByRole("button", { name: "Browse…" }).click();
  await top(page).getByLabel("Search monsters").fill("cave bear");
  await top(page).locator(".monster-card").click();
  await top(page).getByRole("button", { name: "Use this one" }).click();
  await expect.poll(async () => {
    const p = await saved(page);
    return p.troops.find((t) => t.name === "Goblin Ambush").enemies.map((id) => p.enemies.find((e) => e.id === id).name);
  }, { timeout: 10_000 }).toEqual(["Goblin Sneak", "Goblin Shaman", "Goblin Sneak", "Cave Bear"]);
});

test("a ready-made monster looks like its troop and chases the player", async ({ page }) => {
  await openEditor(page);
  await place(page, "Monster");
  await fld(page, "Fight against").getByRole("button", { name: "Browse…" }).click();
  await top(page).getByLabel("Search monsters").fill("bear's cave");
  await top(page).locator(".monster-card").dblclick();
  await fld(page, "Until the fight it").locator("select").selectOption("chase");
  await shot(page, "quick-monster");
  await top(page).getByRole("button", { name: "Create", exact: true }).click();
  await expect.poll(async () => (await saved(page)).maps[0].events.length, { timeout: 10_000 }).toBe(1);
  const p = await saved(page), [event] = p.maps[0].events, fight = event.pages[0].commands.find((c) => c.t === "battle");
  expect(event.pages[0]).toMatchObject({ moveType: "chase", trigger: "touch", charset: "mon_bear" });
  expect(p.troops.find((t) => t.id === fight.troopId).name).toBe("Bear's Cave");
  expect(fight.onWin.at(-1)).toEqual({ t: "selfsw", key: "A", val: true });
  expect(event.pages[1].cond.selfSw).toBe("A");
  await page.waitForTimeout(400);
  await shot(page, "map-editor");

  // In the game: it comes for the player, who stands still, and the battle begins.
  await page.evaluate(() => {
    const p2 = JSON.parse(localStorage.getItem("rpgatlas_project")), e = p2.maps[0].events[0];
    Object.assign(e, { x: p2.system.startX + 4, y: p2.system.startY });
    localStorage.setItem("rpgatlas_project", JSON.stringify(p2));
  });
  await page.goto("/play.html?rngseed=5");
  await page.locator(".title-menu, #title, .win").first().waitFor({ timeout: 15_000 }).catch(() => {});
  await page.keyboard.press("Enter");
  await page.waitForTimeout(900);
  await shot(page, "chase");
  await expect(page.locator(".enemy-spr").first()).toBeVisible({ timeout: 15_000 });
  await page.waitForTimeout(1500);
  await shot(page, "battle");
});

test("a ready-made boss waits, speaks first and can't be run away from", async ({ page }) => {
  await openEditor(page);
  await place(page, "Boss");
  await shot(page, "quick-boss");
  await top(page).getByRole("button", { name: "Create", exact: true }).click();
  await expect.poll(async () => (await saved(page)).maps[0].events.length, { timeout: 10_000 }).toBe(1);
  const p = await saved(page), page0 = p.maps[0].events[0].pages[0], fight = page0.commands.find((c) => c.t === "battle");
  expect(page0).toMatchObject({ moveType: "fixed", trigger: "action" });
  expect(page0.commands[0]).toMatchObject({ t: "text", name: "King Slime" });
  expect(fight.escape).toBe(false);
  expect(p.troops.find((t) => t.id === fight.troopId).enemies.some((id) => p.enemies.find((e) => e.id === id).boss)).toBe(true);
});
