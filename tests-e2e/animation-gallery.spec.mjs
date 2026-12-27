/* RPGAtlas — tests-e2e/animation-gallery.spec.mjs
   The built-in animation library in the editor: older games are given the ones they
   lack (once), the gallery picks and adds them, and "Flying pictures" has its own
   settings. GPL-3.0-or-later (see LICENSE). */

import { test, expect } from "@playwright/test";

const readProject = (page) => page.evaluate(() => JSON.parse(localStorage.getItem("rpgatlas_project")));
const saved = (page) => expect(page.locator("#save-ind")).toHaveText(/^✓ /, { timeout: 5000 });

/** Open the editor on the standard project after `change(project, arg)` was done to it. */
async function openWith(page, change, arg) {
  await page.goto("/index.html");
  await expect(page.locator("#save-ind")).toBeVisible();
  const p = await readProject(page);
  change(p, arg);
  // Once only, and before the editor starts: later reloads keep what was saved.
  await page.addInitScript((json) => {
    if (sessionStorage.getItem("seeded")) return;
    sessionStorage.setItem("seeded", "1");
    localStorage.setItem("rpgatlas_project", json);
  }, JSON.stringify(p));
  await page.reload();
  await expect(page.locator("#save-ind")).toBeVisible();
  await saved(page);
}
async function openTab(page, name) {
  if (!(await page.locator(".db-modal").count())) {
    await page.locator("#menus .menu-label", { hasText: "Tools" }).dispatchEvent("mousedown");
    await page.locator(".menu-drop .menu-item", { hasText: "Database" }).click();
  }
  await page.locator(".dbtabs-vert button", { hasText: name }).click();
}
const stockCount = (page) => page.evaluate(() => window.RA.stockAnimations().length);

test("an older game gets the missing animations once, and keeps its own", async ({ page }) => {
  await openWith(page, (p) => {
    delete p.meta.animLibrary;
    p.animations = p.animations.slice(0, 3).map((a) => ({ ...a, group: undefined })).concat({ id: 4, name: "AnimationTest", items: [{ at: 0, type: "sound", se: "hit" }] });
  });
  const all = await stockCount(page), p = await readProject(page);
  expect(p.animations.length).toBe(all + 1);
  expect(p.animations[3]).toEqual({ id: 4, name: "AnimationTest", items: [{ at: 0, type: "sound", se: "hit" }] });

  // One that is deleted stays deleted.
  await openTab(page, "Animations");
  await page.locator(".dblist li", { hasText: "Big Bang" }).click();
  await page.locator(".dbbtns button", { hasText: "Delete" }).click();
  await page.locator(".modal-btns button", { hasText: /^(OK|Yes|Delete)$/ }).last().click();
  await expect(page.locator(".dblist li", { hasText: "Big Bang" })).toHaveCount(0);
  await page.locator(".db-modal .modal-btns button", { hasText: "Close" }).click();
  await expect.poll(async () => (await readProject(page)).animations.length).toBe(all);
  await page.reload();
  await expect(page.locator("#save-ind")).toBeVisible();
  expect((await readProject(page)).animations.length).toBe(all);
});

test("Browse picks an animation for a skill, and adds it if the game has none", async ({ page }) => {
  await openWith(page, (p) => { p.animations = p.animations.slice(0, 5); });
  await openTab(page, "Skills");
  await page.locator(".dblist li", { hasText: "Fireball" }).click();
  const field = page.locator(".dbform .fld", { hasText: "Battle animation" });
  await field.locator("button", { hasText: "Browse" }).click();
  const gallery = page.locator(".anim-gallery");
  await expect(gallery.locator(".anim-card.sel")).toContainText("Fire Burst");
  await gallery.locator("input[type=search]").fill("exploding");
  await expect(gallery.locator(".anim-card")).toHaveCount(1);
  await gallery.locator(".anim-card").click();
  await expect(gallery.locator(".anim-chosen")).toHaveText("Exploding Star");
  await gallery.locator(".modal-btns button", { hasText: "Use this one" }).click();
  await expect(gallery).toHaveCount(0);
  await expect(field.locator("select")).toHaveValue("6");
  await expect(field.locator("select option:checked")).toHaveText("6: Exploding Star");
  await expect.poll(async () => { const p = await readProject(page); return [p.skills[0].animationId, p.animations[5] && p.animations[5].name]; }).toEqual([6, "Exploding Star"]);
});

test("the Animations tab adds built-in ones and shows one heading at a time", async ({ page }) => {
  await openWith(page, (p) => { p.animations = p.animations.slice(0, 5); });
  const all = await stockCount(page), rows = page.locator(".dblist li:not(.db-empty)");
  await openTab(page, "Animations");
  await expect(rows).toHaveCount(5);
  await page.locator(".dbbtns button", { hasText: "Built-in" }).click();
  const gallery = page.locator(".anim-gallery");
  await gallery.locator("select").first().selectOption("Shadow");
  await gallery.locator(".anim-card").first().click();
  await gallery.locator(".modal-btns button", { hasText: "Add to my game" }).click();
  await expect(rows).toHaveCount(6);
  await expect(gallery.locator(".anim-card").first()).toContainText("in this game");
  await gallery.locator("button", { hasText: "Add all that are missing" }).click();
  await gallery.locator(".modal-btns button", { hasText: "Close" }).click();
  await expect(rows).toHaveCount(all);
  await page.locator(".db-group").selectOption("Fire");
  const fire = await rows.count();
  expect(fire).toBeGreaterThan(5);
  expect(fire).toBeLessThan(all / 2);
});

test("Flying pictures has its own settings, and Stop ends a preview", async ({ page }) => {
  await openWith(page, () => {});
  await openTab(page, "Animations");
  await page.locator(".dbbtns button", { hasText: "+ New" }).click();
  await page.locator(".anim-add-row button", { hasText: "Painted effect" }).click();
  const set = (name) => page.locator(".dbform .fld").filter({ has: page.locator(":scope > span").getByText(name, { exact: true }) }).locator("select").first();
  await set("Effect").selectOption("pictures");
  await set("Picture").selectOption("crown");
  await set("Movement").selectOption("pop");
  await expect(page.locator(".dbform .fld", { hasText: "How many" })).toHaveCount(0);
  await set("Movement").selectOption("circle");
  await expect(page.locator(".dbform .fld", { hasText: "How many" })).toHaveCount(1);
  const play = page.locator(".anim-preview button", { hasText: "Play" });
  await page.locator(".anim-options .fld", { hasText: "Repeat" }).locator("input").check();
  await play.click();
  await expect(play).toBeDisabled();
  await page.locator(".anim-preview button", { hasText: "Stop" }).click();
  await expect(play).toBeEnabled();
  await expect.poll(async () => (await readProject(page)).animations.at(-1).items.find((i) => i.effect === "pictures")).toMatchObject({ of: "crown", motion: "circle" });
});
