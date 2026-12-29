/* RPGAtlas — tests-e2e/screen-fit.spec.mjs
   The game picture fills its window at every size and is never stretched
   (src/engine/screen.ts), full screen works from the keyboard, and the Database
   sets how a game behaves in a bigger window. GPL-3.0-or-later. */

import { test, expect } from "@playwright/test";
import { gotoWithAtlasQuest } from "./fixtures/atlas-quest.mjs";

/** Start the game on a bare field. Flat unless `hd`, so big windows stay quick. */
async function play(page, system = {}, hd = false) {
  await gotoWithAtlasQuest(page, "/play.html", {
    transformProject: (p) => {
      const W = 60, H = 40, n = W * H, m = p.maps[0], flat = () => Array(n).fill(0);
      Object.assign(m, {
        width: W, height: H, events: [], lights: [], encounters: { troops: [], rate: 0 },
        layers: { ground: Array(n).fill(1), decor: flat(), decor2: flat(), over: flat() },
        shadows: flat(), passOv: flat(), heights: flat(), regions: flat(),
        hd2d: { enabled: hd, tilt: 50, ambient: 1, lights: false },
      });
      delete m.layersAdv; delete m.zones; delete m.build; delete m.loop;
      Object.assign(p.system, { startMapId: m.id, startX: 30, startY: 20 }, system);
      return p;
    },
  });
}
async function newGame(page) {
  await page.getByText("New Game", { exact: true }).click();
  await page.waitForFunction(() => window.Atlas.atlas.scene === "map" && window.Atlas.atlas.player);
  await expect(page.locator(".titlewin")).toHaveCount(0);
}
const stage = (page) => page.evaluate(() => {
  const r = document.querySelector("#stage").getBoundingClientRect();
  return { x: r.x, y: r.y, w: r.width, h: r.height, game: window.Atlas.atlas.SCREEN_W };
});

test("the picture follows the window at every size and keeps its shape", async ({ page }) => {
  await play(page);
  await newGame(page);
  for (const [width, height] of [[1920, 1080], [2560, 1440], [700, 1000], [500, 300], [1300, 990]]) {
    await page.setViewportSize({ width, height });
    await expect.poll(async () => {
      const r = await stage(page);
      return Math.min(Math.abs(r.w - width), Math.abs(r.h - height)); // it touches two edges
    }).toBeLessThan(1);
    const r = await stage(page);
    expect(r.w / r.h).toBeCloseTo(816 / 624, 3);
    expect(r.w).toBeLessThanOrEqual(width + 1);
    expect(r.h).toBeLessThanOrEqual(height + 1);
    expect(Math.abs(r.x * 2 + r.w - width)).toBeLessThanOrEqual(1.5); // in the middle
    expect(Math.abs(r.y * 2 + r.h - height)).toBeLessThanOrEqual(1.5);
  }
});

test("a limit somebody picked before is kept", async ({ page }) => {
  await page.setViewportSize({ width: 1700, height: 1300 });
  await play(page, { screenFit: undefined, screenScale: 1.2 });
  await newGame(page);
  expect((await stage(page)).w).toBeCloseTo(816 * 1.2, 0);
});

test("a 3D map is drawn in the pixels of the window, and 3D Detail can lower that", async ({ page }) => {
  await page.setViewportSize({ width: 1224, height: 936 });
  await play(page, {}, true);
  await newGame(page);
  const drawn = () => page.evaluate(() => [document.querySelector("#glcanvas").width, document.querySelector("#gamecanvas").width]);
  await page.keyboard.press("Escape");
  await page.locator(".mainmenu").getByText("Options").click();
  const row = page.locator(".optionswin li", { hasText: "3D Detail" });
  // On its name: the middle of the row can be an arrow, which steps back.
  await row.click({ position: { x: 20, y: 10 } }); // Automatic to High: a slow test machine must not decide
  await expect(row).toContainText("High");
  await expect.poll(drawn).toEqual([1224, 816]);
  await row.click({ position: { x: 20, y: 10 } });
  await expect(row).toContainText("Low");
  await expect.poll(drawn).toEqual([816, 816]);
});

test("a wide game shows more of the map instead of bars, live", async ({ page }) => {
  await page.setViewportSize({ width: 816, height: 624 });
  await play(page, { screenFit: "wide" });
  await newGame(page);
  expect((await stage(page)).game).toBe(816);
  await page.setViewportSize({ width: 1600, height: 900 });
  await expect.poll(async () => (await stage(page)).game).toBe(1110);
  const r = await stage(page);
  expect(r.x).toBeLessThanOrEqual(0);
  expect(r.x + r.w).toBeGreaterThanOrEqual(1600);
  expect(r.h).toBeCloseTo(900, 0);
  // A click at the far side still lands on the tile under it: the hero stands in
  // the middle, and a tile is 48 game pixels.
  await page.waitForTimeout(600);
  const px = 900 / 624, from = await page.evaluate(() => window.Atlas.atlas.player.x);
  await page.mouse.click(800 + 9 * 48 * px, 450);
  await expect.poll(() => page.evaluate(() => window.Atlas.atlas.player.x), { timeout: 15000 }).toBe(from + 9);
  await page.setViewportSize({ width: 816, height: 900 });
  await expect.poll(async () => (await stage(page)).game).toBe(816);
});

test("F11 and Alt+Enter fill the screen, without pressing OK", async ({ page }) => {
  await play(page);
  await expect(page.locator(".titlemenu")).toBeVisible();
  const full = () => page.evaluate(() => !!document.fullscreenElement);
  await page.keyboard.press("F11");
  await expect.poll(full).toBe(true);
  await page.keyboard.press("Alt+Enter");
  await expect.poll(full).toBe(false);
  expect(await page.evaluate(() => window.Atlas.atlas.scene)).toBe("title");
  await expect(page.locator(".titlemenu")).toBeVisible();
});

test("fighters find their places again when a wide game changes shape mid-battle", async ({ page }) => {
  await page.setViewportSize({ width: 816, height: 624 });
  await play(page, { screenFit: "wide" });
  await newGame(page);
  await page.evaluate(() => { void window.Atlas.atlas.startBattle(1); });
  const hero = page.locator(".battlewin .actor-name").first();
  await expect(hero).toBeVisible();
  // Where the hero stands, as a share of the picture's width.
  const share = () => hero.evaluate((el) => {
    const r = el.getBoundingClientRect(), all = document.querySelector("#stage").getBoundingClientRect();
    return (r.x + r.width / 2 - all.x) / all.width;
  });
  await expect.poll(share).toBeGreaterThan(0.5);
  const before = await share();
  await page.setViewportSize({ width: 1400, height: 624 });
  await expect.poll(async () => (await stage(page)).game).toBe(1400);
  await expect.poll(async () => Math.abs((await share()) - before)).toBeLessThan(0.06);
});

test("an exported game starts in full screen on the first press, until the player says no", async ({ page }) => {
  await play(page);
  const project = await page.evaluate(() => JSON.parse(localStorage.getItem("rpgatlas_project")));
  project.system.startFullscreen = true;
  await page.addInitScript((p) => { window.RPGATLAS_PROJECT = p; }, project);
  const full = () => page.evaluate(() => !!document.fullscreenElement);
  await page.reload();
  await expect(page.locator(".titlemenu")).toBeVisible();
  expect(await full()).toBe(false);
  await page.keyboard.press("ArrowDown");
  await expect.poll(full).toBe(true);
  await page.keyboard.press("F11");
  await expect.poll(full).toBe(false);
  await page.reload();
  await expect(page.locator(".titlemenu")).toBeVisible();
  await page.keyboard.press("ArrowDown");
  await page.waitForTimeout(500);
  expect(await full()).toBe(false);
});

test.describe("in the editor", () => {
  test.use({ storageState: { cookies: [], origins: [] }, viewport: { width: 1400, height: 860 } });

  test("the Screen page sets the shape and what happens in a bigger window", async ({ page }) => {
    await page.goto("/play.html");
    await page.waitForFunction(() => window.DataDefaults && window.Assets);
    await page.evaluate(() => localStorage.setItem("rpgatlas_project", JSON.stringify(window.DataDefaults.newProject())));
    await page.goto("/index.html");
    await expect(page.locator("#save-ind")).toBeVisible({ timeout: 20_000 });
    await page.keyboard.press("F1");
    await page.locator(".dbtabs-vert button", { hasText: /^System$/ }).click();
    await page.getByRole("button", { name: "Screen", exact: true }).click();
    const pick = (label) => page.locator("label", { hasText: label }).locator("select").first();
    await pick("Screen shape").selectOption("1280x720");
    await pick("In a bigger window").selectOption("limit");
    await expect(page.getByText("Biggest size (×)")).toBeVisible();
    await pick("In a bigger window").selectOption("wide");
    await expect(page.getByText("Biggest size (×)")).toHaveCount(0);
    await page.getByText("Start in full screen").click();
    await page.locator(".modal").getByRole("button", { name: "Close", exact: true }).click();
    await expect.poll(() => page.evaluate(() => {
      const s = JSON.parse(localStorage.getItem("rpgatlas_project")).system;
      return [s.screenWidth, s.screenHeight, s.screenFit, s.startFullscreen];
    })).toEqual([1280, 720, "wide", true]);
  });
});
