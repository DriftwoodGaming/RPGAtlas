/* RPGAtlas — tests-e2e/builtin-features.spec.mjs
   What used to be four plugins: weather on arrival and storms at full power in the
   game, and what an older project shows in the editor. GPL-3.0-or-later. */

import { test, expect } from "@playwright/test";
import { atlasQuestJson, gotoWithAtlasQuest } from "./fixtures/atlas-quest.mjs";

const weather = (page) => page.evaluate(() => [window.Atlas.state.weather, window.Atlas.state.weatherPower]);

test("a map brings its weather, and every kind lasts at full power", async ({ page }) => {
  const broken = [];
  page.on("console", (m) => { if (m.type() === "error" && !/Failed to load resource/.test(m.text())) broken.push(m.text()); });
  await gotoWithAtlasQuest(page, "/play.html", { transformProject(p) {
    const start = p.maps.find((m) => m.id === p.system.startMapId);
    start.weather = { kind: "storm", power: 9 };
    p.maps.forEach((m) => { m.encounters = []; m.events = []; });
    p.commonEvents = [];
    return p;
  } });
  await page.getByText("New Game", { exact: true }).click();
  await page.waitForFunction(() => window.Atlas.atlas.scene === "map" && window.Atlas.atlas.player);
  expect(await weather(page)).toEqual(["storm", 9]);
  for (const kind of ["storm", "snow", "rain", "fog"]) {
    await page.evaluate((k) => window.Atlas.weather(k, 9), kind);
    await page.waitForTimeout(300);
  }
  expect(broken).toEqual([]);
});

test("the example plugin, switched on, draws on the map", async ({ page }) => {
  const broken = [];
  page.on("console", (m) => { if (m.type() === "error" && !/Failed to load resource/.test(m.text())) broken.push(m.text()); });
  await page.goto("/play.html");
  const example = await page.evaluate(() => ({ ...window.AtlasBuiltins.make("Example_Fireflies", 50), on: true }));
  await gotoWithAtlasQuest(page, "/play.html", { transformProject(p) { p.plugins.push(example); return p; } });
  await page.getByText("New Game", { exact: true }).click();
  await page.waitForFunction(() => window.Atlas.atlas.scene === "map" && window.Atlas.atlas.player);
  await page.waitForTimeout(500);
  expect(await page.evaluate(() => [window.AtlasPluginStatus.map((p) => p.status), window.Fireflies.show])).toEqual([["loaded"], true]);
  expect(broken).toEqual([]);
});

test("an older project in the editor: what was off can be turned on, a changed copy stays, and maps choose their weather", async ({ page }) => {
  const p = JSON.parse(atlasQuestJson()), by = (key) => p.plugins.find((pl) => pl.key === key);
  by("Atlas_Weather").on = false;
  by("Atlas_Transitions").code += "\n// mine";
  await page.addInitScript((json) => localStorage.setItem("rpgatlas_project", json), JSON.stringify(p));
  await page.goto("/index.html");
  await expect(page.locator("#save-ind")).toBeVisible({ timeout: 20_000 });
  const menu = async (name, item) => {
    await page.locator("#menus .menu-label", { hasText: name }).dispatchEvent("mousedown");
    await page.locator(".menu-drop .menu-item", { hasText: item }).click();
  };
  await menu("Tools", "Plugin Manager");
  const box = page.locator(".plugin-modal");
  await expect(box.locator(".plug-list li")).toHaveCount(2);
  await expect(box.locator(".plug-list li").first()).toContainText("your version");
  await expect(box.locator(".plug-list .plug-status")).toHaveText(["on", "off"]);
  await expect(box.locator(".plug-list li").nth(1)).toContainText("Example: Fireflies");
  await box.screenshot({ path: "test-results/plugin-manager.png" });
  await box.getByRole("button", { name: "Turn on: Weather" }).click();
  await expect(box.locator(".plug-off")).toBeEmpty();
  await box.getByRole("button", { name: "Close" }).last().click();

  await menu("Game", "Map Properties");
  const props = page.locator(".map-props");
  await props.getByLabel("Weather on arrival").selectOption("snow");
  await props.screenshot({ path: "test-results/map-properties.png" });
  await props.getByRole("button", { name: "OK" }).click();
  await expect.poll(() => page.evaluate(() => {
    const q = JSON.parse(localStorage.getItem("rpgatlas_project"));
    return [q.system.builtinsOff || null, q.maps.filter((m) => m.weather && m.weather.kind === "snow").length, q.plugins.map((x) => x.key)];
  }), { timeout: 15_000 }).toEqual([null, 1, ["Atlas_Transitions", "Example_Fireflies"]]);
});
