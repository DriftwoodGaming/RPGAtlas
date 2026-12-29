/* RPGAtlas — tests-e2e/game-ui.spec.mjs
   The game's windows on wide and narrow screens, the colors the author and the
   player choose, a hero's own traits, and equipment slots added in the Types
   tab. GPL-3.0-or-later (see LICENSE). */

import { test, expect } from "@playwright/test";
import { gotoWithAtlasQuest, atlasQuestJson } from "./fixtures/atlas-quest.mjs";

async function play(page, change = () => {}) {
  page.errors = [];
  page.on("pageerror", (err) => page.errors.push(String(err)));
  await gotoWithAtlasQuest(page, "/play.html", {
    transformProject(p) {
      p.system.party = [1, 2, 3, 4];
      p.maps.forEach((m) => { m.encounters = []; });
      p.commonEvents = [];
      change(p);
    },
  });
  await page.getByText("New Game", { exact: true }).click();
  await expect(page.locator(".titlewin")).toHaveCount(0);
  await openMenu(page);
}
async function openMenu(page) {
  await expect(async () => {
    await page.keyboard.press("Escape");
    await expect(page.locator(".mainmenu")).toBeVisible({ timeout: 500 });
  }).toPass({ timeout: 10_000 });
}
const choose = (page, label) => page.locator(".mainmenu").getByText(label, { exact: true }).click();
const color = (loc) => loc.evaluate((el) => getComputedStyle(el).color);

for (const [w, h] of [[1280, 720], [816, 624], [640, 480], [1680, 720]]) {
  test(`main menu fills a ${w}x${h} screen up to the commands, and never covers them`, async ({ page }) => {
    await page.setViewportSize({ width: Math.max(w, 1280), height: Math.max(h, 720) });
    await play(page, (p) => { Object.assign(p.system, { screenWidth: w, screenHeight: h }); });
    const look = () => page.evaluate(() => {
      const box = (s) => { const r = document.querySelector(s).getBoundingClientRect(); return { l: r.left, r: r.right, t: r.top, b: r.bottom, w: r.width }; };
      const all = box("#stage"), panel = box(".menupanel"), menu = box(".mainmenu");
      return {
        gap: (menu.l - panel.r) / all.w * 100, left: (panel.l - all.l) / all.w * 100,
        inside: panel.t >= all.t && panel.b <= all.b + 1 && menu.b <= all.b + 1,
        spill: [...document.querySelectorAll(".menupanel .arow")].filter((r) => r.scrollWidth > r.clientWidth + 1).length,
      };
    });
    await expect.poll(async () => (await look()).gap).toBeGreaterThan(0);
    const now = await look();
    expect(now.gap).toBeLessThan(4);   // no empty strip between the two
    expect(now.left).toBeLessThan(4);
    expect(now.inside).toBe(true);
    expect(now.spill).toBe(0);
    expect(page.errors).toEqual([]);
  });
}

test("HP, MP and EXP wear the author's colors, in the menu and in Status", async ({ page }) => {
  await play(page, (p) => { p.system.uiColors = { hpText: "#ff8800", mpText: "#11ccee", expText: "#ee66ff" }; });
  const words = (box, kind) => page.locator(`${box} .mn-gauge`, { hasText: kind }).first().locator(".mn-dim");
  expect(await color(words(".menupanel", "HP"))).toBe("rgb(255, 136, 0)");
  expect(await color(words(".menupanel", "MP"))).toBe("rgb(17, 204, 238)");
  await choose(page, "Status");
  expect(await color(words(".statusscene", "HP"))).toBe("rgb(255, 136, 0)");
  expect(await color(words(".statusscene", "EXP"))).toBe("rgb(238, 102, 255)");
  // The bars carry a picture.
  const fill = await page.locator(".statusscene .mn-track i").first().evaluate((el) => getComputedStyle(el).backgroundImage + getComputedStyle(el, "::after").backgroundImage);
  expect(fill).toContain("url(");
});

test("the player picks a window color and transparency, and the game remembers", async ({ page }) => {
  await play(page);
  await choose(page, "Options");
  const row = (label) => page.locator(".optionswin li", { hasText: label });
  const win = () => page.evaluate(() => { const s = getComputedStyle(document.querySelector("#stage")); return [s.getPropertyValue("--win-top-rgb").trim(), Number(s.getPropertyValue("--win-op"))]; });
  const before = await win();
  await row("Window Color").click({ position: { x: 20, y: 10 } }); // the first one is what this game already has
  await row("Window Color").click({ position: { x: 20, y: 10 } });
  await expect.poll(async () => (await win())[0]).not.toBe(before[0]);
  await row("Window Transparency").locator('[data-d="1"]').click();
  await expect.poll(async () => (await win())[1]).not.toBe(before[1]);
  const chosen = await win();
  await page.reload();
  await expect(page.locator(".titlemenu")).toBeVisible();
  expect(await win()).toEqual(chosen);
  await page.locator(".titlemenu").getByText("Options").click();
  await row("Back to the Game's Own Look").click();
  await expect.poll(win).toEqual(before);
});

test("Status lists a hero's own traits beside the class's, and they stay in a new class", async ({ page }) => {
  await play(page, (p) => { p.actors[0].traits = [{ type: "element", key: "fire", value: 50 }, { type: "special", key: "critChance", value: 7 }]; });
  await choose(page, "Status");
  const scene = page.locator(".statusscene");
  await expect(scene).toContainText("Traits");
  await expect(scene).toContainText("−50%");
  await page.evaluate(() => { window.Atlas.game.state().party[0].classId = 2; });
  await page.keyboard.press("KeyE");
  await page.keyboard.press("KeyQ");
  await expect(scene.locator(".mn-heroname")).toHaveText("Ardan");
  await expect(scene).toContainText("−60%"); // and the Mage's own 20% less on top
  expect(page.errors).toEqual([]);
});

test("an equipment type of the author's own is a slot heroes can fill", async ({ page }) => {
  await play(page, (p) => {
    p.system.types.equipTypes.push({ id: 6, name: "Pet collar" });
    p.armors.push({ id: 90, name: "Bell Collar", icon: 1, price: 5, etypeId: 6, params: { agi: 4 } });
  });
  await page.evaluate(() => { window.Atlas.game.state().inv.armor[90] = 1; });
  await choose(page, "Equip");
  await expect(page.locator(".equipscene")).toContainText("Pet collar");
  await page.locator(".equipscene").getByText("Pet collar").first().click();
  await page.locator(".equipscene").getByText("Bell Collar").first().click();
  await expect.poll(() => page.evaluate(() => JSON.stringify(window.Atlas.game.state().party[0]).includes("90"))).toBe(true);
  expect(await page.evaluate(() => window.Atlas.game.state().inv.armor[90] || 0)).toBe(0);
  expect(page.errors).toEqual([]);
});

test("editor: a new equipment type, a hero's traits, and a map where nobody runs", async ({ page }) => {
  const errors = [];
  page.on("pageerror", (err) => errors.push(String(err)));
  await page.addInitScript((json) => { if (!localStorage.getItem("rpgatlas_project")) localStorage.setItem("rpgatlas_project", json); }, atlasQuestJson());
  await page.goto("/index.html");
  await expect(page.locator("#save-ind")).toBeVisible({ timeout: 20_000 });
  const saved = (path) => page.evaluate((p) => p.split(".").reduce((o, k) => o?.[k], JSON.parse(localStorage.getItem("rpgatlas_project"))), path);
  await page.locator("#menus .menu-label", { hasText: "Tools" }).dispatchEvent("mousedown");
  await page.locator(".menu-drop .menu-item", { hasText: "Database" }).click();
  const db = page.locator(".db-modal"), tab = (name) => db.locator(".dbtabs-vert button", { hasText: name }).first().click();
  const slots = await saved("system.types.equipTypes.length");
  await tab("Types");
  await db.locator(".types-col", { hasText: "Equipment Types" }).getByText("+ Add", { exact: true }).click();
  await expect.poll(() => saved("system.types.equipTypes.length"), { timeout: 10_000 }).toBe(slots + 1);
  const name = await saved(`system.types.equipTypes.${slots}.name`);
  for (const page of ["Actors", "Classes"]) {
    await tab(page);
    await db.getByRole("button", { name: "Equipment", exact: true }).click();
    await expect(db.locator(".fld.tick", { hasText: name }).first()).toBeVisible();
  }
  await tab("Actors");
  await db.getByRole("button", { name: "Traits", exact: true }).click();
  await db.getByText("+ Add trait").click();
  await expect.poll(() => saved("actors.0.traits.length"), { timeout: 10_000 }).toBe(1);
  await db.getByText("Close", { exact: true }).click();
  await page.locator("#menus .menu-label", { hasText: "Game" }).dispatchEvent("mousedown");
  await page.locator(".menu-drop .menu-item", { hasText: "Map Properties" }).click();
  await page.locator(".fld.tick", { hasText: "No running here" }).locator("input").check();
  await page.locator(".modal").getByText("OK", { exact: true }).click();
  await expect.poll(() => saved("maps.0.noRunning"), { timeout: 10_000 }).toBe(true);
  expect(errors).toEqual([]);
});
