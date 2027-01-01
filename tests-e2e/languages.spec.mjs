/* RPGAtlas — tests-e2e/languages.spec.mjs
   Games and the editor in another language do what they do in English: a menu
   may never depend on the words it shows. GPL-3.0-or-later (see LICENSE). */

import { test, expect } from "@playwright/test";
import { gotoWithAtlasQuest } from "./fixtures/atlas-quest.mjs";

const errorsOf = (page) => {
  const errors = [];
  page.on("pageerror", (err) => errors.push(String(err)));
  return errors;
};

test("a German game starts, fights and opens its options", async ({ page }) => {
  const errors = errorsOf(page);
  await gotoWithAtlasQuest(page, "/play.html", {
    transformProject(p) {
      p.system.language = "de";
      p.system.battleSystem = "turn";
      p.maps.forEach((m) => { m.encounters = []; m.events = []; });
      p.commonEvents = [];
    },
  });
  await page.getByText("Neues Spiel", { exact: true }).click();
  await expect(page.locator(".titlewin")).toHaveCount(0);
  await expect.poll(() => page.evaluate(() => window.Atlas.atlas.scene), { timeout: 10_000 }).toBe("map");

  await page.keyboard.press("Escape");
  await page.getByText("Optionen", { exact: true }).click();
  await page.locator(".optionswin-wide li", { hasText: "Steuerung" }).click();
  await page.getByText("Tastatur", { exact: true }).click();
  await expect(page.getByText("Bestätigen", { exact: true }).first()).toBeVisible();
  for (let i = 0; i < 4; i++) { await page.keyboard.press("Escape"); await page.waitForTimeout(150); }

  await page.evaluate(() => { window.Atlas.atlas.startBattle(1, true); });
  await expect(page.locator(".cmdwin li")).toContainText(["Angriff", "Fähigkeiten", "Gegenstände", "Verteidigen"]);
  await page.locator(".cmdwin").getByText("Angriff", { exact: true }).click();
  await expect(page.getByText("Welcher Gegner?", { exact: true })).toBeVisible();
  expect(errors).toEqual([]);
});

test("a game without a language speaks English, whatever the editor speaks", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("rpgatlas_editor_locale", "ja"));
  await gotoWithAtlasQuest(page, "/play.html", { transformProject(p) { delete p.system.language; } });
  await expect(page.getByText("New Game", { exact: true })).toBeVisible();
});

test("the editor speaks French: Database, keys and quest words", async ({ page }) => {
  const errors = errorsOf(page);
  await page.addInitScript(() => localStorage.setItem("rpgatlas_editor_locale", "fr"));
  await page.goto("/index.html");
  await expect(page.locator("#save-ind")).toBeVisible({ timeout: 20_000 });
  await expect(page.locator("#menus")).toContainText("Fichier");
  await page.keyboard.press("F1");
  const tabs = page.locator(".dbtabs-vert button");
  await tabs.getByText("Quêtes", { exact: true }).click();
  await expect(page.locator(".modal")).toContainText("Quête secondaire");
  await tabs.getByText("États", { exact: true }).click();
  await expect(page.locator(".dbtabs-vert button.sel, .dbtabs-vert button.active")).toHaveText("États");
  expect(errors).toEqual([]);
});
