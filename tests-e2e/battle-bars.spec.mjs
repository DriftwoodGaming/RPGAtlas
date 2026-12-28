/* RPGAtlas — tests-e2e/battle-bars.spec.mjs
   Health bars over enemies and for bosses, words that don't cover the damage,
   the same orders again, and the settings for it. GPL-3.0-or-later (see LICENSE). */

import { test, expect } from "@playwright/test";
import { atlasQuestJson, gotoWithAtlasQuest } from "./fixtures/atlas-quest.mjs";

async function startBattle(page, setup = () => {}) {
  page.errors = [];
  page.on("pageerror", (err) => page.errors.push(String(err)));
  await gotoWithAtlasQuest(page, "/play.html", {
    transformProject(p) {
      p.system.battleSystem = "turn";
      p.system.battleView = "side";
      p.system.battleTransition = { start: "none", end: "none" };
      p.system.victoryScreen = false;
      p.system.party = [1, 2];
      p.maps.forEach((m) => { m.encounters = []; m.events = []; });
      p.commonEvents = [];
      Object.assign(p.enemies[0].stats, { mhp: 9000, agi: 1, atk: 1 });
      Object.assign(p.enemies[1].stats, { mhp: 9000, agi: 1, atk: 1 });
      p.troops[0].enemies = [1, 2];
      p.troops[0].pages = [];
      p.skills.push({ id: 90, name: "Blaze", element: "fire", type: "magic", scope: "enemy", power: 20, mp: 0 });
      p.classes.forEach((c) => { c.learnings = [{ level: 1, skillId: 90 }]; });
      setup(p);
    },
  });
  await page.getByText("New Game", { exact: true }).click();
  await expect.poll(() => page.evaluate(() => window.Atlas?.atlas?.scene), { timeout: 10_000 }).toBe("map");
  await page.evaluate(() => {
    window.lines = [];
    window.words = []; // every word over a fighter, with the place where it showed
    new MutationObserver((ms) => {
      for (const m of ms) for (const n of m.addedNodes) {
        const el = n.nodeType === 3 ? n.parentElement : n;
        if (el?.classList?.contains("battle-log")) window.lines.push(el.textContent);
        if (el?.classList?.contains("fx-number") && el.textContent)
          requestAnimationFrame(() => window.words.push({ text: el.textContent, ...JSON.parse(JSON.stringify(el.getBoundingClientRect())) }));
      }
    }).observe(document.querySelector("#stage"), { childList: true, subtree: true });
    window.result = null;
    window.Atlas.atlas.startBattle(1, true).then((r) => { window.result = r; });
  });
  await expect(page.locator(".cmdwin")).toBeVisible();
}
const command = (page, name) => page.locator(".cmdwin").getByText(name, { exact: true }).click();
const pick = (page, text) => page.locator(".listwin li", { hasText: text }).click();
const asked = (page, hero) => expect(page.locator(".battle-log")).toHaveText(`What will ${hero} do?`, { timeout: 25_000 });
const over = (page, name) => page.locator(".enemy-spr", { hasText: name }).locator(".battler-top > .foe-hp");
const fill = (bar) => bar.evaluate((b) => parseFloat(b.style.getPropertyValue("--hp")));

test("every enemy wears a health bar that follows its health", async ({ page }) => {
  await startBattle(page, (p) => { p.enemies[0].stats.mhp = 60; });
  await expect(over(page, "Slime")).toBeVisible();
  expect(await fill(over(page, "Slime"))).toBe(100);
  // Over its head: above the body, below the messages.
  const place = await page.evaluate(() => {
    const r = (q) => document.querySelector(q).getBoundingClientRect();
    return { bar: r(".enemy-spr .foe-hp"), spr: r(".enemy-spr"), log: r(".battle-log") };
  });
  expect(place.bar.top).toBeGreaterThan(place.log.bottom);
  expect(place.bar.bottom).toBeLessThan(place.spr.top + place.spr.height * 0.6);
  await command(page, "Attack");
  await expect(page.locator(".targetwin li .foe-hp")).toHaveCount(2);
  await pick(page, "Slime");
  await command(page, "Guard");
  await expect(page.locator(".brow .state-chip[title^='On guard']")).toHaveCount(1);
  await asked(page, "Ardan");
  expect(await fill(over(page, "Slime"))).toBeLessThan(100);
  expect(await fill(over(page, "Cave Bat"))).toBe(100);
  expect(page.errors).toEqual([]);
});

test("DEFEATED and WEAK! stand clear of the damage", async ({ page }) => {
  await startBattle(page, (p) => {
    p.enemies[0].stats.mhp = 5;
    p.enemies[0].traits = [{ type: "element", key: "fire", value: 200 }];
  });
  await command(page, "Skills");
  await pick(page, "Blaze");
  await pick(page, "Slime");
  await command(page, "Guard");
  await expect.poll(() => page.evaluate(() => window.words.some((w) => w.text === "DEFEATED")), { timeout: 20_000 }).toBe(true);
  const words = await page.evaluate(() => window.words);
  const find = (re) => words.find((w) => re.test(w.text));
  const [hit, weak, defeated] = [find(/^-\d/), find(/^WEAK!$/), find(/^DEFEATED$/)];
  expect(weak.bottom).toBeLessThanOrEqual(hit.top + 2);
  expect(defeated.bottom).toBeLessThanOrEqual(weak.top + 2);
});

test("after the first hit, never, and no words", async ({ page }) => {
  await startBattle(page, (p) => {
    p.system.enemyHp = "hurt";
    p.system.hitWords = false;
    p.enemies[0].stats.mhp = 400;
    p.enemies[0].traits = [{ type: "element", key: "fire", value: 200 }];
  });
  await expect(over(page, "Slime")).toHaveClass(/quiet/);
  await command(page, "Skills");
  await pick(page, "Blaze");
  await expect(over(page, "Slime"), "aiming shows it").toHaveCSS("opacity", "1");
  await pick(page, "Slime");
  await command(page, "Guard");
  await asked(page, "Ardan");
  await expect(over(page, "Slime")).not.toHaveClass(/quiet/);
  await expect(over(page, "Cave Bat")).toHaveClass(/quiet/);
  expect(await page.evaluate(() => window.words.some((w) => /WEAK/.test(w.text)))).toBe(false);
});

test("never means no bar and no number", async ({ page }) => {
  await startBattle(page, (p) => { p.system.enemyHp = "never"; p.enemies[0].boss = true; });
  await expect(page.locator(".battlewin .foe-hp")).toHaveCount(0);
  await command(page, "Attack");
  await expect(page.locator(".targetwin li").first()).toHaveText("Slime");
});

test("a boss has a wide bar, its states beside it, and a bigger end", async ({ page }) => {
  await startBattle(page, (p) => {
    p.enemies[0].boss = true;
    p.enemies[0].stats.mhp = 70;
    p.troops[0].enemies = [1];
    p.troops[0].pages = [{ cond: { turn: { a: 1, b: 0 } }, span: "battle", commands: [{ t: "changeEnemyState", enemyIndex: 0, op: "add", stateId: 1 }] }];
  });
  expect(await page.evaluate(() => window.lines)).toContain("Slime stands in your way!");
  const row = page.locator(".boss-row");
  await expect(row).toContainText("Slime");
  await expect(row.locator(".state-tag")).toHaveCount(1);
  await expect(over(page, "Slime")).toBeHidden();
  const wide = await row.locator(".foe-hp").evaluate((b) => b.getBoundingClientRect().width / document.querySelector("#stage").getBoundingClientRect().width);
  expect(wide).toBeGreaterThan(0.8);
  await page.evaluate(() => { window.fell = false; new MutationObserver(() => { if (document.querySelector(".falling")) window.fell = true; }).observe(document.querySelector(".battlewin"), { subtree: true, attributes: true, attributeFilter: ["class"] }); });
  await command(page, "Attack");
  await command(page, "Attack");
  for (let round = 0; round < 8 && !(await page.evaluate(() => window.fell)); round++) {
    await expect.poll(() => page.evaluate(() => window.fell || !!document.querySelector(".cmd-back[data-also]")), { timeout: 20_000 }).toBe(true);
    if (!(await page.evaluate(() => window.fell))) await page.keyboard.press("Shift");
    await page.waitForTimeout(200);
  }
  await expect.poll(() => page.evaluate(() => window.result), { timeout: 20_000 }).toBe("win");
  expect(page.errors).toEqual([]);
});

test("Same again repeats the round, and a held key does not", async ({ page }) => {
  await startBattle(page);
  const again = page.locator(".cmd-back[data-also]");
  await expect(again, "nothing to repeat in the first round").toHaveCount(0);
  await command(page, "Skills");
  await pick(page, "Blaze");
  await pick(page, "Cave Bat");
  await asked(page, "Mira");
  await command(page, "Guard");
  // Dash also hurries the round along, and is often still down when it ends.
  await page.keyboard.down("Shift");
  await asked(page, "Ardan");
  for (let i = 0; i < 3; i++) await page.keyboard.down("Shift"); // the key repeating
  await expect(page.locator(".cmdwin")).toBeVisible();
  await page.keyboard.up("Shift");
  await page.evaluate(() => { window.lines = []; });
  await page.keyboard.press("Shift");
  await asked(page, "Ardan");
  const log = await page.evaluate(() => window.lines);
  expect(log.some((l) => /^Ardan casts Blaze — Cave Bat takes/.test(l))).toBe(true);
  expect(log).toContain("Mira guards.");
  await again.click(); // the mouse can do it too
  await expect(page.locator(".cmdwin")).toHaveCount(0);
  expect(page.errors).toEqual([]);
});

test("Database: when enemies show their health, and who is a boss", async ({ page }) => {
  const errors = [];
  page.on("pageerror", (err) => errors.push(String(err)));
  await page.addInitScript((json) => { if (!localStorage.getItem("rpgatlas_project")) localStorage.setItem("rpgatlas_project", json); }, atlasQuestJson());
  await page.goto("/index.html");
  await expect(page.locator("#save-ind")).toBeVisible({ timeout: 20_000 });
  await page.locator("#menus .menu-label", { hasText: "Tools" }).dispatchEvent("mousedown");
  await page.locator(".menu-drop .menu-item", { hasText: "Database" }).click();
  const db = page.locator(".db-modal"), tab = (name) => db.locator(".dbtabs-vert button", { hasText: name }).first().click();
  const saved = (path) => page.evaluate((p) => p.split(".").reduce((o, k) => o?.[k], JSON.parse(localStorage.getItem("rpgatlas_project"))), path);
  await tab("System");
  const bars = db.getByLabel("Enemy health bars");
  await expect(bars).toHaveValue("always");
  await bars.selectOption("hurt");
  await db.locator(".fld.tick", { hasText: "Call out weak" }).locator("input").uncheck();
  await tab("Enemies");
  await db.locator(".fld.tick", { hasText: "This is a boss" }).locator("input").check();
  await expect.poll(() => saved("enemies.0.boss"), { timeout: 10_000 }).toBe(true);
  expect(await saved("system.enemyHp")).toBe("hurt");
  expect(await saved("system.hitWords")).toBe(false);
  // The built-in choice is not written down.
  await tab("System");
  await db.getByLabel("Enemy health bars").selectOption("always");
  await expect.poll(() => saved("system.enemyHp"), { timeout: 10_000 }).toBeUndefined();
  await db.getByLabel("Enemy health bars").scrollIntoViewIfNeeded();
  if (process.env.SHOTS) await page.screenshot({ path: process.env.SHOTS + "/database.png" });
  expect(errors).toEqual([]);
});
