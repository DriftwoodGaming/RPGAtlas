/* RPGAtlas — tests-e2e/typing-perf.spec.mjs
   Typing must stay smooth on big projects. These specs count the work a key
   causes instead of timing it, so they mean the same on any machine: a 3D scene
   rebuild is the one thing that uploads whole ground textures.
   GPL-3.0-or-later (see LICENSE). */

import { test, expect } from "@playwright/test";

test.use({ storageState: { cookies: [], origins: [] }, viewport: { width: 1400, height: 860 } });

function world() {
  const D = window.DataDefaults, T = window.Assets.T;
  const p = D.newProject(), m = p.maps[0], n = 20 * 14, zeros = () => Array(n).fill(0);
  Object.assign(m, {
    width: 20, height: 14, shadows: zeros(), passOv: zeros(), heights: zeros(), regions: zeros(), lights: [],
    layers: { ground: Array(n).fill(T.grass), decor: zeros(), decor2: zeros(), over: zeros() },
    hd2d: { enabled: true, tilt: 50, ambient: 1, shadows: 0.4 },
  });
  delete m.layersAdv; delete m.zones; delete m.build;
  const pg = D.newPage();
  pg.commands = [{ t: "text", name: "Ann", face: "", text: "Hello" }, { t: "text", name: "Ben", face: "", text: "Bye" }];
  m.events = [{ id: 1, name: "Greeter", x: 5, y: 5, pages: [pg] }];
  return p;
}
async function open(page) {
  await page.addInitScript(() => {
    // Whole-chunk texture uploads = the ground was rebuilt.
    window.__uploads = 0;
    for (const name of ["texImage2D", "texSubImage2D"]) {
      const real = WebGL2RenderingContext.prototype[name];
      WebGL2RenderingContext.prototype[name] = function (...a) {
        const src = a[a.length - 1];
        if (src instanceof HTMLCanvasElement && src.width >= 256) window.__uploads++;
        return real.apply(this, a);
      };
    }
  });
  await page.goto("/play.html");
  await page.waitForFunction(() => window.DataDefaults && window.Assets);
  await page.evaluate((src) => localStorage.setItem("rpgatlas_project", JSON.stringify((0, eval)("(" + src + ")")())), world.toString());
  await page.goto("/index.html");
  await expect(page.locator("#save-ind")).toBeVisible({ timeout: 20_000 });
  await expect.poll(() => page.evaluate(() => window.__uploads), { timeout: 20_000 }).toBeGreaterThan(0);
  await page.waitForTimeout(600);
}
const uploads = (page) => page.evaluate(() => window.__uploads);
const saved = (page) => page.evaluate(() => JSON.parse(localStorage.getItem("rpgatlas_project")));

test("typing in Show Text neither redraws the map nor saves until OK", async ({ page }) => {
  await open(page);
  await page.click("[data-task=events]");
  await page.locator('.out-row[data-key="e1"]').dblclick();
  await page.locator(".modal .cmdrow").first().dblclick();
  const form = page.locator(".modal").last();
  await expect(form.locator(".modal-title")).toHaveText("Show Text");
  const before = await uploads(page);
  const name = form.locator("input[type=text]").first();
  await name.fill("");
  await name.pressSequentially("Angel", { delay: 60 });
  await page.waitForTimeout(900); // longer than the autosave wait
  expect(await uploads(page)).toBe(before);
  await expect(page.locator("#save-ind")).toHaveText(/✓/);
  await form.getByRole("button", { name: "OK", exact: true }).click();
  await expect(page.locator(".modal .cmdrow").first()).toContainText("Angel");
  await page.locator(".modal").last().getByRole("button", { name: "OK", exact: true }).click();
  await expect.poll(async () => (await saved(page)).maps[0].events[0].pages[0].commands[0].name).toBe("Angel");
  await page.waitForTimeout(500);
  expect(await uploads(page)).toBe(before); // a name can't be seen on the map
});

test("the side form keeps its row and the saved event in step with typing", async ({ page }) => {
  await open(page);
  await page.click("[data-task=events]");
  await page.locator('.out-row[data-key="e1"]').dblclick();
  const rows = page.locator(".modal .cmdrow");
  await rows.nth(1).click();
  await rows.nth(1).evaluate((el) => { el.__same = true; });
  const text = page.locator(".ev-insp-form textarea").first();
  await text.fill("");
  await text.pressSequentially("See you soon", { delay: 20 });
  await expect(rows.nth(1)).toContainText("See you soon");
  expect(await rows.nth(1).evaluate((el) => !!el.__same)).toBe(true); // the row was updated, not rebuilt
  await page.locator(".modal").last().getByRole("button", { name: "OK", exact: true }).click();
  await expect.poll(async () => (await saved(page)).maps[0].events[0].pages[0].commands[1].text).toBe("See you soon");
});

test("an edit made in a dialog shows on the 3D map once it closes", async ({ page }) => {
  await open(page);
  const before = await uploads(page);
  await page.click("[data-task=ground]");
  await page.getByRole("button", { name: "Map Properties…" }).first().click();
  const box = page.locator(".modal").last();
  await box.locator("input[type=number]").first().fill("24");
  await page.waitForTimeout(500);
  expect(await uploads(page)).toBe(before);
  await box.getByRole("button", { name: "OK", exact: true }).click();
  await expect.poll(() => uploads(page)).toBeGreaterThan(before);
  await expect.poll(async () => (await saved(page)).maps[0].width).toBe(24);
});

test("renaming a database entry updates its row in place, and search still filters", async ({ page }) => {
  await open(page);
  await page.keyboard.press("F1");
  await page.locator(".dbtabs-vert button", { hasText: "Items" }).first().click();
  const rows = page.locator(".dblist li");
  const total = await rows.count();
  expect(total).toBeGreaterThan(2);
  await rows.first().evaluate((el) => { el.__same = true; });
  const name = page.locator(".dbform input[type=text]").first();
  await name.fill("");
  await name.pressSequentially("Moon Tea", { delay: 20 });
  await expect(rows.first()).toContainText("Moon Tea");
  expect(await rows.first().evaluate((el) => !!el.__same)).toBe(true);
  await page.locator(".dbsearch").fill("moon tea");
  await expect(rows).toHaveCount(1);
  await page.locator(".dbsearch").fill("no such thing");
  await expect(page.locator(".dblist .db-empty")).toBeVisible();
  await page.locator(".dbsearch").fill("");
  await expect(rows).toHaveCount(total);
  await rows.nth(1).click();
  await expect(rows.nth(1)).toHaveClass("sel");
  await expect(rows.first()).not.toHaveClass("sel");
});
