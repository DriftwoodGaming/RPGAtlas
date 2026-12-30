/* RPGAtlas — tests-e2e/gear-parts.spec.mjs
   Prefixes & Suffixes and Custom Values: switched on in the editor, then found in a
   chest, bought in a shop and changed by a blacksmith. GPL-3.0-or-later (see LICENSE). */

import { test, expect } from "@playwright/test";
import { gotoWithAtlasQuest } from "./fixtures/atlas-quest.mjs";

const readProject = (page) => page.evaluate(() => JSON.parse(localStorage.getItem("rpgatlas_project")));
/** Set SHOTS to a folder to look at what the test sees. */
const shot = async (page, name) => { if (process.env.SHOTS) await page.screenshot({ path: process.env.SHOTS + "/" + name + ".png" }); };
const openTab = (page, name) => page.locator(".dbtabs-vert button").getByText(name, { exact: true }).click();
const fld = (page, name) => page.locator(".dbform .fld").filter({ has: page.locator(":scope > span").getByText(name, { exact: true }) });

test("nothing of it shows until it is switched on, then the ready-made ones are a click away", async ({ page }) => {
  const errors = [];
  page.on("pageerror", (err) => errors.push(String(err)));
  await page.setViewportSize({ width: 1500, height: 950 });
  await page.goto("/index.html");
  await expect(page.locator("#save-ind")).toBeVisible();
  await page.locator("#menus .menu-label", { hasText: "Tools" }).dispatchEvent("mousedown");
  await page.locator(".menu-drop .menu-item", { hasText: "Database" }).click();
  await openTab(page, "Weapons");
  await expect(page.getByText("Never gets a prefix or suffix")).toHaveCount(0);
  await expect(page.getByText("Your own values")).toHaveCount(0);

  await openTab(page, "Prefixes & Suffixes");
  await shot(page, "parts-off");
  await page.getByText("Use prefixes and suffixes in this game").click();
  await page.getByRole("button", { name: /Add the ready-made ones/ }).click();
  await page.locator(".dblist li", { hasText: "Jagged" }).click();
  await expect(page.locator(".part-example strong")).toContainText("Jagged ");
  await fld(page, "Name").locator("input").first().fill("");
  await fld(page, "Name").locator("input").first().pressSequentially("Toothy");
  await expect(page.locator(".part-example strong")).toContainText("Toothy ");
  await shot(page, "parts-one");
  await page.locator(".dbtab button", { hasText: "Built-in…" }).click();
  await expect(page.locator(".part-card", { hasText: "Jagged" })).not.toContainText("in this game");
  await shot(page, "parts-gallery");
  await page.locator(".modal").last().getByRole("button", { name: "Close" }).click();
  await page.locator(".dbsubtabs button", { hasText: "How often" }).click();
  await page.getByRole("button", { name: "Find ten things" }).click();
  await expect(page.locator(".part-example")).toHaveCount(10);
  await shot(page, "parts-often");

  await openTab(page, "Custom Values");
  await page.locator(".dbtab button", { hasText: "+ New" }).click();
  await fld(page, "Name").locator("input").fill("Holy Power");
  await expect(page.locator(".values-unused")).toBeVisible();
  await shot(page, "values");
  await openTab(page, "Weapons");
  await fld(page, "Holy Power").locator("input").fill("7");
  await page.getByText("Never gets a prefix or suffix").scrollIntoViewIfNeeded();
  await shot(page, "weapon");
  await openTab(page, "Skills");
  await page.locator(".dbsubtabs button", { hasText: "Effects" }).click();
  await expect(page.getByRole("button", { name: "+ Holy Power (user)" })).toBeAttached();
  await openTab(page, "Enemies");
  await shot(page, "enemies");
  await expect.poll(async () => {
    const p = await readProject(page);
    return [p.gearParts?.on, p.gearParts?.list.length > 40, p.gearParts?.list[0]?.name, p.weapons[0].custom];
  }).toEqual([true, true, "Toothy", { 1: 7 }]);
  expect(errors).toEqual([]);
});

test("a chest, a shop and a blacksmith have special gear, and a save keeps it", async ({ page }) => {
  const errors = [];
  page.on("pageerror", (err) => errors.push(String(err)));
  await gotoWithAtlasQuest(page, "/play.html", {
    transformProject(p) {
      Object.assign(p.system, { party: [1], autosave: false, startGold: 9000 });
      p.maps.forEach((m) => { m.encounters = []; m.events = []; });
      const sword = p.weapons[0];
      p.gearParts = {
        on: true, chance: { weapon: { before: 100, after: 100 }, armor: { before: 0, after: 0 }, item: { before: 0, after: 0 } },
        list: [
          { id: 1, name: "Jagged", place: "before", fits: { weapon: true }, rows: [{ stat: "atk", from: 1, to: 4 }], price: 20 },
          { id: 2, name: "of the Bear", place: "after", fits: { weapon: true }, rows: [{ stat: "def", from: 1, to: 3 }], rarityId: 3 },
          { id: 3, name: "Sharp", place: "before", fits: { weapon: true }, rows: [{ stat: "atk", from: 5, to: 9 }], price: 40 },
        ],
      };
      p.commonEvents = [
        { id: 1, name: "Chest", trigger: "none", switchId: 0, commands: [{ t: "item", kind: "weapon", id: sword.id, op: "add", val: 1, parts: { before: 1, after: 2 } }, { t: "text", name: "", text: "Found \\weapon[" + sword.id + "]!" }] },
        { id: 2, name: "Shop", trigger: "none", switchId: 0, commands: [{ t: "shop", goods: [{ kind: "weapon", id: sword.id }, { kind: "item", id: 1 }], special: { count: 2, every: -1 } }] },
        { id: 3, name: "Forge", trigger: "none", switchId: 0, commands: [{ t: "forge", add: true, price: 10, rate: 0 }] },
        { id: 4, name: "Save", trigger: "none", switchId: 0, commands: [{ t: "save" }] },
      ];
    },
  });
  await page.getByText("New Game", { exact: true }).click();
  await expect.poll(() => page.evaluate(() => window.Atlas?.atlas?.scene)).toBe("map");
  const call = (id) => page.evaluate((n) => { window.Atlas.game.callCommonEvent(n); }, id);
  const G = (f) => page.evaluate(f);

  await call(1);
  await expect(page.locator(".msgwin")).toContainText(/Found .*Jagged .* of the Bear/);
  await shot(page, "game-chest");
  await page.keyboard.press("Enter");
  await page.keyboard.press("Enter");
  await expect(page.locator(".msgwin")).toHaveCount(0);

  await call(2);
  await page.getByText("Buy", { exact: true }).click();
  const shopRows = page.locator(".shopgoods .menu-list li");
  await expect(shopRows).toHaveCount(4);
  await shopRows.nth(2).hover();
  await shot(page, "game-shop");
  await shopRows.nth(2).click();
  await expect(shopRows).toHaveCount(3);
  for (let i = 0; i < 2; i++) await page.keyboard.press("Escape");
  await expect(page.locator(".shopwin")).toHaveCount(0);
  // Counted, not listed: when the dice make the same sword twice, the two stack.
  expect(await G(() => Object.entries(window.Atlas.game.state().inv.weapon).filter(([id]) => id >= 1000000).reduce((s, [, n]) => s + n, 0))).toBe(2);

  await call(3);
  const pieces = page.locator(".shopwin .menu-list li");
  await expect(pieces.first()).toBeVisible();
  await shot(page, "game-forge");
  await pieces.first().click(); // what the hero is holding
  await expect(pieces.first()).toContainText("Add a prefix");
  await pieces.first().click();
  await expect(pieces.first()).toContainText("New prefix");
  await shot(page, "game-forged");
  for (let i = 0; i < 2; i++) await page.keyboard.press("Escape");
  await expect(page.locator(".shopwin")).toHaveCount(0);
  const worn = await G(() => window.Atlas.game.state().party[0].weaponId);
  expect(worn).toBeGreaterThanOrEqual(1000000);
  expect(await G(() => window.Atlas.game.state().gold)).toBeLessThan(9000);

  // Save, start the program again, and carry on.
  const mine = () => G(() => {
    const g = window.Atlas.game.state(), name = (id) => window.Atlas.atlas.project.weapons.find((w) => w.id === Number(id))?.name;
    return [name(g.party[0].weaponId), Object.entries(g.inv.weapon).map(([id, n]) => name(id) + n).sort()];
  });
  const before = await mine();
  await call(4);
  await page.locator(".menu-list li", { hasText: "Slot 1" }).click();
  await expect.poll(() => G(() => Object.keys(localStorage).some((k) => /save/i.test(k)))).toBe(true);
  await page.reload();
  await page.getByText("Continue", { exact: true }).click();
  await page.locator(".menu-list li", { hasText: "Slot 1" }).click();
  await expect.poll(() => page.evaluate(() => window.Atlas?.atlas?.scene)).toBe("map");
  expect(await mine()).toEqual(before);
  expect(errors).toEqual([]);
});
