/* RPGAtlas — tests-e2e/party-menus.spec.mjs
   The in-game Skills, Equip, Status and Items menus: each opens straight on
   its full screen, by keyboard and by mouse, and does what it shows.
   GPL-3.0-or-later (see LICENSE). */

import { test, expect } from "@playwright/test";
import { gotoWithAtlasQuest } from "./fixtures/atlas-quest.mjs";

const party = (page, fn) => page.evaluate(`(${fn})(window.Atlas.game.state())`);

/** Four heroes, two of whom (Bren and Slip) know Heal, and a full bag. */
async function openGame(page, path = "/play.html") {
  page.errors = [];
  page.on("pageerror", (err) => page.errors.push(String(err)));
  await gotoWithAtlasQuest(page, path, {
    transformProject(project) {
      project.system.party = [1, 2, 3, 4];
      project.actors[3].classId = 3;
      project.maps.forEach((m) => { m.encounters = []; });
      project.commonEvents = [{
        id: 1, name: "Story", trigger: "auto", switchId: 90,
        commands: [{ t: "text", name: "", text: "The story goes on." }, { t: "switch", id: 90, val: false }],
      }];
    },
  });
  await page.getByText("New Game", { exact: true }).click();
  await expect(page.locator(".titlewin")).toHaveCount(0);
  await openMenu(page);
  await party(page, (g) => {
    Object.assign(g.inv.item, { 1: 2, 3: 1 });
    Object.assign(g.inv.weapon, { 2: 1, 7: 1 });
    g.party[0].hp = 10;
  });
}
async function openMenu(page) {
  await expect(async () => {
    await page.keyboard.press("Escape");
    await expect(page.locator(".mainmenu")).toBeVisible({ timeout: 500 });
  }).toPass({ timeout: 10_000 });
}
const choose = (page, label) => page.locator(".mainmenu").getByText(label, { exact: true }).click();
const tab = (page) => page.locator(".mn-tab.sel b");

test("the main menu shows the party, the place and what each entry is for", async ({ page }) => {
  await openGame(page);
  await expect(page.locator(".menupanel .arow")).toHaveCount(4);
  await expect(page.locator(".menu-info")).toContainText("Played 0:00");
  await page.keyboard.press("ArrowDown");
  await expect(page.locator(".menupanel .win-help")).toContainText("what everyone can do");
  // A hero's card is a shortcut to their Status.
  await page.locator(".menupanel .arow").nth(2).click();
  await expect(page.locator(".statusscene .mn-heroname")).toHaveText("Bren");
  await page.keyboard.press("Escape");
  await expect(page.locator(".menupanel")).toBeVisible();
  expect(page.errors).toEqual([]);
});

test("Status opens on the first hero, turns to the others and compares stats", async ({ page }) => {
  await openGame(page);
  await choose(page, "Status");
  const name = page.locator(".mn-heroname");
  await expect(name).toHaveText("Ardan");
  await expect(page.locator(".statusscene .stat-chart .sc-higher")).toHaveCount(1);
  await expect(page.locator(".statusscene .stat-chart .sc-lower")).toHaveCount(1);

  await page.keyboard.press("KeyE");
  await expect(name).toHaveText("Mira");
  await page.keyboard.press("PageDown");
  await expect(name).toHaveText("Bren");
  await page.keyboard.press("KeyQ");
  await expect(name).toHaveText("Mira");
  await page.locator(".mn-next").click();
  await expect(name).toHaveText("Bren");
  await page.locator(".mn-tab").first().click();
  await expect(name).toHaveText("Ardan");
  await page.locator(".mn-prev").click();
  await expect(name, "goes round from the first to the last").toHaveText("Slip");
  await page.locator(".mn-next").click();

  const against = page.locator(".mn-versus b");
  await expect(against).toHaveText("Party average");
  await page.keyboard.press("ArrowRight");
  await expect(against).toHaveText("Mira");
  await page.keyboard.press("ArrowLeft");
  await page.keyboard.press("ArrowLeft");
  await expect(against).toHaveText("At level 2");

  // OK goes to this hero's Equip menu, and back again.
  await page.keyboard.press("Enter");
  await expect(page.locator(".equipscene")).toBeVisible();
  await expect(tab(page)).toHaveText("Ardan");
  await page.keyboard.press("KeyE");
  await page.keyboard.press("Escape");
  await expect(name).toHaveText("Mira");
  await page.keyboard.press("Escape");
  await expect(page.locator(".mainmenu")).toBeVisible();
  expect(page.errors).toEqual([]);
});

test("Equip shows what a piece would change before it goes on", async ({ page }) => {
  await openGame(page);
  const wearing = await party(page, (g) => g.party[0].weaponId);
  expect(wearing).toBe(1);
  await choose(page, "Equip");
  await expect(page.locator(".mn-slots")).toContainText("Bronze Sword");
  await expect(page.locator(".mn-gear li")).not.toHaveCount(0);
  await page.keyboard.press("Enter");
  await page.locator(".mn-gear li", { hasText: "Flame Sword" }).hover();
  const attackRow = page.locator(".mn-preview .mn-stat", { hasText: "Attack" });
  await expect(page.locator(".mn-preview .mn-heading")).toHaveText("Flame Sword instead of Bronze Sword");
  await expect(attackRow).toHaveClass(/\bup\b/);
  const promised = Number(await attackRow.locator(".mn-num b").textContent());
  expect(await party(page, (g) => g.party[0].weaponId), "only a preview so far").toBe(1);

  await page.locator(".mn-gear li", { hasText: "Flame Sword" }).click();
  expect(await party(page, (g) => [g.party[0].weaponId, g.inv.weapon[7] || 0, g.inv.weapon[1]])).toEqual([7, 0, 1]);
  await page.keyboard.press("Escape");
  await choose(page, "Status");
  await expect(page.locator(".mn-table .mn-stat", { hasText: "Attack" }).locator(".mn-num")).toHaveText(String(promised));
  expect(page.errors).toEqual([]);
});

test("Skills lists the whole party's skills and asks which owner casts", async ({ page }) => {
  await openGame(page);
  await choose(page, "Skills");
  await expect(page.locator(".mn-tab")).toHaveCount(5);
  await expect(page.locator(".mn-skills")).toContainText("Fireball");
  const heal = page.locator(".mn-skills li", { hasText: /^\s*Heal/ });
  await expect(heal.locator(".mn-owners .aface")).toHaveCount(2);

  await heal.click();
  await expect(page.locator(".mn-side .mn-heading")).toHaveText("Who uses it?");
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Enter");
  await expect(page.locator(".mn-side .mn-heading")).toHaveText("Slip casts it on…");
  const before = await party(page, (g) => g.party.map((a) => [a.hp, a.mp]));
  await page.keyboard.press("Enter"); // starts on Ardan, who is hurt most
  const after = await party(page, (g) => g.party.map((a) => [a.hp, a.mp]));
  expect(after[0][0]).toBeGreaterThan(before[0][0]);
  expect(after[2], "Bren was not the one who cast it").toEqual(before[2]);
  expect(after[3][1]).toBe(before[3][1] - 4);

  // One hero's own list, where there is nothing to ask.
  await page.keyboard.press("Escape");
  await page.locator(".mn-tab", { hasText: "Bren" }).click();
  await expect(page.locator(".mn-skills li")).toHaveCount(1);
  await page.keyboard.press("Escape");
  await expect(page.locator(".mainmenu")).toBeVisible();
  expect(page.errors).toEqual([]);
});

test("Items previews the healing and refuses to waste a potion", async ({ page }) => {
  await openGame(page);
  await choose(page, "Items");
  await page.keyboard.press("Enter");
  await expect(page.locator(".itemscene .mn-people li").first()).toContainText("10 →");
  await page.keyboard.press("ArrowDown"); // Mira is unhurt
  await page.keyboard.press("Enter");
  await expect(page.locator(".mn-note")).toContainText("Mira doesn't need this");
  expect(await party(page, (g) => g.inv.item[1])).toBe(2);
  await page.keyboard.press("ArrowUp");
  await page.keyboard.press("Enter");
  expect(await party(page, (g) => [g.inv.item[1], g.party[0].hp > 10])).toEqual([1, true]);
  await page.keyboard.press("Escape");
  await page.keyboard.press("KeyE");
  await expect(tab(page)).toHaveText("Weapons");
  await expect(page.locator(".itemscene")).toContainText("Flame Sword");
  expect(page.errors).toEqual([]);
});

test("a story event that starts as the menu opens waits for the menu", async ({ page }) => {
  await openGame(page);
  await page.keyboard.press("Escape");
  await expect(page.locator(".mainmenu")).toHaveCount(0);
  // Both in one go, so the game sees them in the same tick.
  await page.evaluate(() => {
    window.Atlas.game.state().switches[90] = true;
    document.dispatchEvent(new KeyboardEvent("keydown", { code: "Escape", key: "Escape", bubbles: true }));
  });
  await expect(page.locator(".mainmenu")).toBeVisible();
  await page.evaluate(() => document.dispatchEvent(new KeyboardEvent("keyup", { code: "Escape", key: "Escape", bubbles: true })));
  await page.waitForTimeout(200);
  await expect(page.locator(".msgwin")).toHaveCount(0);
  await page.keyboard.press("Escape");
  await expect(page.locator(".msgwin")).toContainText("The story goes on.");
  expect(page.errors).toEqual([]);
});

test("nothing is cut off with the largest text size", async ({ page }) => {
  await openGame(page);
  await page.evaluate(() => document.getElementById("stage").style.setProperty("--ui-scale", "1.3"));
  for (const label of ["Skills", "Equip", "Status", "Items"]) {
    await choose(page, label);
    const spill = await page.evaluate(() => {
      const win = document.querySelector(".scene-win"), box = win.getBoundingClientRect(), out = [];
      for (const e of win.querySelectorAll(".mn-head > *, .mn-foot > *, .mn-key, .mn-tab, .mn-panel")) {
        const r = e.getBoundingClientRect();
        if (r.width && (r.right > box.right + 1 || r.left < box.left - 1 || r.bottom > box.bottom + 1)) out.push(e.className);
      }
      for (const e of win.querySelectorAll(".mn-tabtext > *")) if (e.scrollWidth > e.clientWidth + 1) out.push("cut: " + e.textContent);
      return out;
    });
    expect(spill, label).toEqual([]);
    await page.keyboard.press("Escape");
  }
});
