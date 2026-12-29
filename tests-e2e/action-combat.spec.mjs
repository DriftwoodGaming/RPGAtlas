/* RPGAtlas — tests-e2e/action-combat.spec.mjs
   Making enemies for the map: the ready-made Map Enemy, the window with what it does,
   turning a plain event into an enemy and back, and the settings for the whole game.
   GPL-3.0-or-later (see LICENSE). */

import { test, expect } from "@playwright/test";

test.use({ storageState: { cookies: [], origins: [] }, viewport: { width: 1400, height: 900 } });

const saved = (page) => page.evaluate(() => JSON.parse(localStorage.getItem("rpgatlas_project")));
const top = (page) => page.locator(".modal").last();
const button = (page, name) => top(page).getByRole("button", { name, exact: true });

/** A new game on a flat meadow, with an event from before version 2.12 when asked. */
function meadow(old) {
  const D = window.DataDefaults, T = window.Assets.T, p = D.newProject(), m = p.maps[0];
  const W = 20, H = 14, n = W * H, zeros = () => Array(n).fill(0);
  Object.assign(m, {
    width: W, height: H, events: [], shadows: zeros(), passOv: zeros(), heights: zeros(), regions: zeros(), lights: [],
    encounters: { troops: [], rate: 0 }, layers: { ground: Array(n).fill(T.grass), decor: zeros(), decor2: zeros(), over: zeros() },
  });
  delete m.layersAdv; delete m.zones; delete m.build;
  Object.assign(p.system, { startMapId: m.id, startX: 4, startY: 7 });
  if (old) {
    const e = D.newEvent(1, 10, 7, "Old Slime");
    e.pages[0].charset = "slime_blob";
    e.pages[0].combat = { enabled: true, enemyId: p.enemies[0].id, ai: "chase", hp: 25, touchDamage: 3, knockbackTiles: 1, invulnFrames: 24, defeatSelfSwitch: "A" };
    m.events = [e];
  }
  return p;
}
async function openEditor(page, old = false) {
  await page.goto("/play.html");
  await page.waitForFunction(() => window.DataDefaults && window.Assets);
  await page.evaluate(([src, o]) => localStorage.setItem("rpgatlas_project", JSON.stringify((0, eval)("(" + src + ")")(o))), [meadow.toString(), old]);
  await page.goto("/index.html");
  await expect(page.locator("#save-ind")).toBeVisible({ timeout: 20_000 });
  await page.click("[data-task=events]");
}

test("a ready-made enemy becomes an archer, and stops being one", async ({ page }) => {
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  await openEditor(page);
  await page.locator(".quick").getByRole("button", { name: "Map Enemy", exact: true }).click();
  const stage = await page.locator("#stage").boundingBox();
  await page.mouse.click(stage.x + stage.width * 0.55, stage.y + stage.height * 0.6);
  await top(page).locator(".monster-card", { hasText: "Goblin" }).first().click();
  await top(page).locator("button.primary").first().click();
  await expect(top(page).locator(".foe-says")).toContainText("Goblin");
  await button(page, "Change what it does…").click();
  await top(page).locator("[data-kind=archer]").click();
  await expect(top(page).locator(".foe-says")).toContainText(/shoots|shot/i);
  await button(page, "OK").click();
  await button(page, "Create").click();
  await expect.poll(async () => (await saved(page)).maps[0].events.length, { timeout: 10_000 }).toBe(1);
  const made = (await saved(page)).maps[0].events[0].pages[0];
  expect(made.combat).toMatchObject({ enabled: true, own: { kind: "archer" } });
  expect(made.charset).toBeTruthy();
  // The event window says so first, and gives the way back.
  await page.getByRole("button", { name: "Edit Event…" }).click();
  await expect(top(page).locator(".ev-enemy")).toContainText("Goblin");
  await expect(top(page)).toContainText("run when it is beaten");
  await button(page, "Not an enemy any more").click();
  await expect(button(page, "Make this an enemy…")).toBeVisible();
  await button(page, "OK").click();
  await expect.poll(async () => (await saved(page)).maps[0].events[0].pages[0].combat.enabled, { timeout: 10_000 }).toBe(false);
  expect(errors).toEqual([]);
});

test("an enemy from an older game opens with its old settings, and the game has its own page", async ({ page }) => {
  await openEditor(page, true);
  const at = await page.evaluate(() => { const c = document.querySelector("#stage canvas") || document.querySelector("#stage"); const r = c.getBoundingClientRect(); return { x: r.x, y: r.y }; });
  expect(at).toBeTruthy();
  await page.getByRole("button", { name: "Database" }).click();
  await page.locator(".dbtabs-vert button", { hasText: /^System$/ }).click();
  await top(page).getByText("Action Combat", { exact: true }).first().click();
  await top(page).getByLabel("Dodge").first().uncheck();
  await button(page, "OK").or(button(page, "Close")).first().click();
  await expect.poll(async () => (await saved(page)).system.abs?.dodge, { timeout: 10_000 }).toBe(false);
  expect((await saved(page)).maps[0].events[0].pages[0].combat).toMatchObject({
    enabled: true, defeatSelfSwitch: "A", own: { kind: "wanderer", fight: "chase", hp: 25, damage: 3 },
  });
});
