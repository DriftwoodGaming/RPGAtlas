/* RPGAtlas — tests-e2e/battle-transitions.spec.mjs
   The screen effects between the map and a battle, and the victory screen.
   GPL-3.0-or-later (see LICENSE). */

import { test, expect } from "@playwright/test";
import { atlasQuestJson, gotoWithAtlasQuest } from "./fixtures/atlas-quest.mjs";

/** Two heroes on a quiet map against slimes that fall to one hit. window.cuts
 *  lists every effect shown, with what the page looked like at that moment. */
async function startGame(page, setup = () => {}, scene = "map") {
  page.errors = [];
  page.on("pageerror", (err) => page.errors.push(String(err)));
  await page.addInitScript(() => {
    window.cuts = [];
    new MutationObserver((all) => {
      for (const m of all) for (const n of m.addedNodes)
        if (n.classList?.contains("battle-cut")) window.cuts.push({ effect: n.dataset.effect, victory: !!document.querySelector(".victorywin"), result: window.result });
    }).observe(document, { childList: true, subtree: true });
  });
  await gotoWithAtlasQuest(page, "/play.html", {
    transformProject(p) {
      p.system.battleSystem = "turn";
      p.system.party = [1, 2];
      p.system.startGold = 100;
      p.maps.forEach((m) => { m.encounters = []; m.events = []; });
      p.commonEvents = [];
      Object.assign(p.enemies[0], { gold: 25, exp: 40, drops: [{ kind: "item", id: 1, denominator: 1 }] });
      Object.assign(p.enemies[0].stats, { mhp: 1, agi: 1 });
      p.troops[0].enemies = [1, 1];
      setup(p);
    },
  });
  await page.getByText("New Game", { exact: true }).click();
  await expect.poll(() => page.evaluate(() => window.Atlas?.atlas?.scene), { timeout: 10_000 }).toBe(scene);
}
const startBattle = (page) => page.evaluate(() => {
  window.result = null;
  window.Atlas.atlas.startBattle(1, true).then((r) => { window.result = r; });
});
const result = (page) => page.evaluate(() => window.result);
const cuts = (page) => page.evaluate(() => window.cuts);
/** Attack until the fight is decided, without touching the victory screen. */
async function win(page) {
  await expect(async () => {
    if (await page.locator(".cmdwin, .targetwin").count()) await page.keyboard.press("Enter");
    expect((await page.locator(".victorywin").count()) || (await result(page)) !== null).toBeTruthy();
  }).toPass({ timeout: 25_000, intervals: [150] });
}

test("the map shatters into the battle, the rewards count up, and it all goes back", async ({ page }) => {
  await startGame(page);
  const before = await page.evaluate(() => window.Atlas.game.party().map((a) => ({ exp: a.exp, level: a.level })));
  await startBattle(page);
  await expect(page.locator(".battle-cut")).toHaveAttribute("data-effect", "shatter");
  // Orders are only asked for once the way is clear.
  await expect(page.locator(".cmdwin")).toBeVisible({ timeout: 15_000 });
  await expect(page.locator(".battle-cut")).toHaveCount(0);

  await win(page);
  const screen = page.locator(".victorywin");
  await expect(screen).toBeVisible();
  // Every bar starts where the hero was before the fight.
  await expect(screen.locator(".lv").first()).toHaveText("Lv " + before[0].level);
  await expect(screen).toHaveClass(/counted/, { timeout: 10_000 });
  const after = await page.evaluate(() => window.Atlas.game.party().map((a) => ({ exp: a.exp, level: a.level })));
  expect(after[0].exp).toBe(before[0].exp + 80);
  expect(after[0].level).toBeGreaterThan(before[0].level);
  await expect(screen.locator(".lv").first()).toHaveText("Lv " + after[0].level);
  await expect(screen.locator(".vic-hero.up.grown")).toHaveCount(2);
  await expect(screen.locator(".vic-better").first()).toContainText("Max HP");
  await expect(screen.locator(".vic-sum")).toHaveText("150");
  await expect(screen.locator(".vic-money")).toContainText("+50");
  await expect(screen.locator(".vic-item.in")).toHaveCount(1);
  await expect(screen.locator(".vic-item")).toContainText("×2");
  // It stays until the player goes on, and only then does the map come back.
  await page.waitForTimeout(600);
  await expect(screen).toBeVisible();
  expect(await cuts(page)).toHaveLength(1);
  await page.keyboard.press("Enter");
  await expect.poll(() => result(page), { timeout: 10_000 }).toBe("win");
  expect(await cuts(page)).toEqual([
    { effect: "shatter", victory: false, result: null },
    { effect: "shatter", victory: false, result: null },
  ]);
  await expect(page.locator(".battle-cut, .battlewin, .victorywin")).toHaveCount(0);
  expect(await page.evaluate(() => window.Atlas.atlas.scene)).toBe("map");
  // The map is awake again.
  const x = await page.evaluate(() => window.Atlas.atlas.player.x);
  await page.keyboard.press("ArrowRight", { delay: 250 });
  await expect.poll(() => page.evaluate(() => window.Atlas.atlas.player.x)).toBeGreaterThan(x);
  expect(page.errors).toEqual([]);
});

test("one press skips the counting, the next goes on, and a click does the same", async ({ page }) => {
  await startGame(page, (p) => { p.system.battleTransition = { start: "none" }; });
  await startBattle(page);
  await win(page);
  const screen = page.locator(".victorywin");
  const corner = await page.locator("#stage").boundingBox(); // well away from the window
  await page.mouse.click(corner.x + 6, corner.y + 6);
  await expect(screen).toHaveClass(/counted/, { timeout: 400 });
  await expect(screen.locator(".vic-sum")).toHaveText("150");
  await expect(screen.locator(".vic-item.in")).toHaveCount(1);
  await page.mouse.click(corner.x + 6, corner.y + 6, { button: "right" });
  await expect.poll(() => result(page), { timeout: 10_000 }).toBe("win");
  expect(await cuts(page), "no effect was asked for").toEqual([]);
  expect(page.errors).toEqual([]);
});

test("a troop's own effect wins, the way out can differ, and an escape uses it too", async ({ page }) => {
  await startGame(page, (p) => {
    p.system.battleTransition = { start: "fade", end: "circle", speed: "fast", sound: false };
    p.troops[0].transition = "slash";
    p.system.party = [1];
    p.actors[0].traits = [{ type: "special", key: "escapeEase", value: 100 }];
    Object.assign(p.enemies[0].stats, { mhp: 9999, agi: 1, atk: 0 });
  });
  await startBattle(page);
  await expect(async () => {
    const run = page.locator(".cmdwin").getByText("Escape", { exact: true });
    if (await run.count()) await run.click({ timeout: 500 });
    expect(await result(page)).toBe("escape");
  }).toPass({ timeout: 25_000, intervals: [200] });
  expect((await cuts(page)).map((c) => c.effect)).toEqual(["slash", "circle"]);
  expect(page.errors).toEqual([]);
});

test("less motion means a soft fade, and without the victory screen the log tells it", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await startGame(page, (p) => { p.system.battleTransition = { start: "whirl" }; p.system.victoryScreen = false; });
  await startBattle(page);
  await page.evaluate(() => {
    window.lines = [];
    new MutationObserver(() => window.lines.push(document.querySelector(".battle-log").textContent)).observe(document.querySelector(".battle-log"), { childList: true });
  });
  await win(page);
  await expect.poll(() => result(page), { timeout: 15_000 }).toBe("win");
  expect((await cuts(page)).map((c) => c.effect)).toEqual(["fade", "fade"]);
  const lines = await page.evaluate(() => window.lines);
  expect(lines.some((l) => l.startsWith("Victory!  +80 EXP, +50"))).toBe(true);
  expect(lines.some((l) => l.includes("reached level"))).toBe(true);
  expect(page.errors).toEqual([]);
});

test("a defeat that ends the game does not bring the map back first", async ({ page }) => {
  await startGame(page, (p) => {
    p.system.party = [1];
    Object.assign(p.enemies[0].stats, { mhp: 9999, atk: 9999, agi: 999 });
    p.maps.find((m) => m.id === p.system.startMapId).events = [{
      id: 1, name: "Fight", x: 0, y: 0,
      pages: [{ cond: {}, charset: "", dir: 0, moveType: "fixed", trigger: "auto", priority: "same", commands: [{ t: "battle", troopId: 1, escape: true, lose: false }] }],
    }];
  }, "battle");
  await expect(async () => {
    if (await page.locator(".cmdwin, .targetwin").count()) await page.keyboard.press("Enter");
    expect(await page.evaluate(() => document.querySelector(".battlewin") === null && window.cuts.length > 0)).toBe(true);
  }).toPass({ timeout: 25_000, intervals: [150] });
  expect(await cuts(page)).toHaveLength(1);
  expect(page.errors).toEqual([]);
});

test("Database: the effects are chosen, watched and saved", async ({ page }) => {
  const errors = [];
  page.on("pageerror", (err) => errors.push(String(err)));
  await page.addInitScript((json) => { if (!localStorage.getItem("rpgatlas_project")) localStorage.setItem("rpgatlas_project", json); }, atlasQuestJson());
  await page.goto("/index.html");
  await expect(page.locator("#save-ind")).toBeVisible({ timeout: 20_000 });
  await page.locator("#menus .menu-label", { hasText: "Tools" }).dispatchEvent("mousedown");
  await page.locator(".menu-drop .menu-item", { hasText: "Database" }).click();
  const db = page.locator(".db-modal"), tab = (name) => db.locator(".dbtabs-vert button", { hasText: name }).first().click();
  await tab("System");
  const saved = (path) => page.evaluate((p) => p.split(".").reduce((o, k) => o?.[k], JSON.parse(localStorage.getItem("rpgatlas_project"))), path);
  const start = db.getByLabel("Screen effect when a battle starts");
  await expect(start).toHaveValue("shatter");
  expect(await start.locator("option").count()).toBeGreaterThan(15);
  const look = () => page.evaluate(() => { const c = document.querySelector(".cut-screen"); return c.toDataURL().length + c.toDataURL().slice(-400); });
  const still = await look();
  await start.selectOption("doors");
  await expect(db.locator(".cut-about")).toContainText("door");
  await expect.poll(look, { intervals: [50] }).not.toBe(still);
  await expect.poll(look, { timeout: 8_000 }).toBe(still); // and back to the whole map
  await db.getByLabel("When it ends, back to the map").selectOption("star");
  await db.locator(".fld.tick", { hasText: "Victory screen" }).locator("input").uncheck();
  await tab("Troops");
  await db.getByLabel("Screen effect when this battle starts").selectOption("burn");
  await expect.poll(() => saved("troops.0.transition"), { timeout: 10_000 }).toBe("burn");
  expect(await saved("system.battleTransition")).toEqual({ start: "doors", end: "star", speed: "normal", sound: true });
  expect(await saved("system.victoryScreen")).toBe(false);
  await db.getByLabel("Screen effect when this battle starts").selectOption("");
  await expect.poll(() => saved("troops.0.transition"), { timeout: 10_000 }).toBeUndefined();
  expect(errors).toEqual([]);
});
