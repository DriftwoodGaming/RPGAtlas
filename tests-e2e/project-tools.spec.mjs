/* RPGAtlas — tests-e2e/project-tools.spec.mjs
   Finding your way round a project: Check My Project, "Where is this used?",
   and the Playtest Inspector talking to a game in another window.
   GPL-3.0-or-later. */
import { test, expect } from "@playwright/test";
import { readFileSync } from "node:fs";

const quest = readFileSync(new URL("../Atlas_Quest.json", import.meta.url), "utf8");

/** Atlas Quest plus a broken event: waits for Switch 7, goes to a deleted map. */
function brokenProject() {
  const p = JSON.parse(quest);
  p.system.switches[6] = "Bridge Fixed";
  p.maps[0].events.push({ id: 900, name: "Old Bridge", x: 3, y: 3, pages: [{
    ...structuredClone(p.maps[0].events[0].pages[0]),
    cond: { switchId: 7 }, trigger: "action",
    commands: [{ t: "transfer", mapId: 777, x: 0, y: 0 }],
  }] });
  return p;
}
async function openEditor(page, project) {
  // The editor saves its own project when a page unloads, so seed before boot.
  await page.addInitScript((json) => {
    if (!sessionStorage.getItem("seeded")) {
      sessionStorage.setItem("seeded", "1");
      localStorage.setItem("rpgatlas_project", json);
    }
  }, JSON.stringify(project));
  await page.goto("/index.html");
  await expect(page.locator("#save-ind")).toBeVisible({ timeout: 20_000 });
}
async function menu(page, name, item) {
  await page.locator("#menus .menu-label", { hasText: name }).dispatchEvent("mousedown");
  await page.locator(".menu-drop .menu-item", { hasText: item }).click();
}

test("Check My Project lists mistakes and opens the event to fix", async ({ page }) => {
  await openEditor(page, brokenProject());
  await menu(page, "Game", "Check My Project");
  const rows = page.locator(".project-check .search-row");
  await expect(rows).toHaveCount(2);
  await expect(rows.nth(0)).toContainText("Map 777 doesn't exist");
  await expect(rows.nth(1)).toContainText("Switch 7 (Bridge Fixed)");
  await rows.nth(0).click();
  await expect(page.locator(".event-modal")).toBeVisible();
  await expect(page.locator(".project-check")).toHaveCount(0);
});

test("the Database shows where an entry is used, and warns before deleting it", async ({ page }) => {
  const p = brokenProject();
  const potion = p.items[0];
  p.maps[0].events.at(-1).pages[0].commands.push({ t: "item", kind: "item", id: potion.id, op: "add", val: 1 });
  await openEditor(page, p);
  await menu(page, "Tools", "Database");
  await page.locator(".dbtabs-vert button", { hasText: "Items" }).click();
  await page.locator(".dbbtns button", { hasText: "Delete" }).click();
  await expect(page.getByText(/It is used in \d+ place/)).toBeVisible();
  await page.getByRole("button", { name: "Cancel", exact: true }).click();

  await page.locator(".db-uses").click();
  await expect(page.locator(".search-kind")).toHaveValue("item");
  await expect(page.locator(".search-entry")).toHaveValue(String(potion.id));
  await page.locator(".search-row", { hasText: "Old Bridge" }).click();
  await expect(page.locator(".event-modal")).toBeVisible();
  await expect(page.locator(".db-modal")).toHaveCount(0);
});

test("the Playtest Inspector follows a running game and changes it", async ({ page, context }) => {
  const p = brokenProject();
  await openEditor(page, p);
  await menu(page, "Game", "Playtest Inspector");
  await expect(page.locator(".insp-status")).toContainText("No game is running");

  const game = await context.newPage();
  await game.goto("/play.html?hd2d=0");
  await game.getByText("New Game", { exact: true }).click();
  await game.waitForFunction(() => window.Atlas.atlas.scene === "map");
  await expect(page.locator(".insp-status")).toContainText(p.maps.find((m) => m.id === p.system.startMapId).name);

  // Editor → game.
  const bridge = page.locator(".insp-row", { hasText: "Bridge Fixed" });
  await bridge.locator("input").check();
  await expect.poll(() => game.evaluate(() => !!window.Atlas.game.getSwitch(7))).toBe(true);
  // Game → editor, including a variable that has no name.
  await game.evaluate(() => { window.Atlas.game.setSwitch(7, false); window.Atlas.game.setVar(42, 99); });
  await expect(bridge.locator("input")).not.toBeChecked();
  await expect(page.locator('.insp-row input[type="number"][aria-label^="Variable 42"]')).toHaveValue("99");

  await game.close();
  await expect(page.locator(".insp-status")).toContainText("No game is running");
});
