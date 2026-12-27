/* RPGAtlas — tests-e2e/piece-menu.spec.mjs
   Right-clicking 3D pieces: the menu on the map (3D and flat) and in the
   Outline, "Show in Outline", the Properties window, and no trace of the
   browser's own menu or keys. GPL-3.0-or-later (see LICENSE). */

import { test, expect } from "@playwright/test";

test.use({ storageState: { cookies: [], origins: [] }, viewport: { width: 1400, height: 860 } });

function meadow() {
  const D = window.DataDefaults, T = window.Assets.T, p = D.newProject(), m = p.maps[0];
  const W = 20, H = 14, n = W * H, zeros = () => Array(n).fill(0);
  const tree = T.tree;
  Object.assign(m, {
    width: W, height: H, events: [], shadows: zeros(), passOv: zeros(), heights: zeros(), regions: zeros(), lights: [],
    encounters: { troops: [], rate: 0 },
    layers: { ground: Array(n).fill(T.grass), decor: zeros(), decor2: zeros(), over: zeros() },
    hd2d: { enabled: true, tilt: 50, ambient: 1, shadows: 0.4 },
    build: { pieces: [
      { id: 1, kind: "block", name: "Cliff", x: 3, y: 2, z: 0, w: 5, d: 3, h: 2, top: T.grass, front: T.cliff },
      { id: 2, kind: "prop", name: "Oak", x: 9, y: 8, z: 0, w: 2, d: 1, h: 2, front: tree, stretch: true },
      { id: 3, kind: "prop", name: "Little oak", x: 4, y: 9, z: 0, w: 1, d: 1, h: 1, front: tree },
      { id: 4, kind: "block", name: "Crate A", x: 14, y: 7, z: 0, w: 1, d: 1, h: 1, top: T.crate, front: T.crate, group: 1 },
      { id: 5, kind: "block", name: "Crate B", x: 14, y: 7, z: 1, w: 1, d: 1, h: 1, top: T.crate, front: T.crate, group: 1 },
      { id: 6, kind: "block", name: "Statue", x: 17, y: 3, z: 0, w: 1, d: 1, h: 1, top: T.stonefloor, front: T.wall_stone, locked: true },
    ] },
  });
  delete m.layersAdv; delete m.zones;
  p.system.startMapId = m.id; p.system.startX = 1; p.system.startY = 12;
  return p;
}
async function open(page) {
  page.problems = [];
  page.on("pageerror", (e) => page.problems.push(e.message));
  // What would the browser have done with each right-click? (Last listener.)
  await page.addInitScript(() => {
    window.menus = []; window.keys = [];
    addEventListener("load", () => {
      addEventListener("contextmenu", (e) => window.menus.push(e.defaultPrevented));
      addEventListener("keydown", (e) => window.keys.push([e.key, e.defaultPrevented]));
    });
  });
  await page.goto("/play.html");
  await page.waitForFunction(() => window.DataDefaults && window.Assets);
  await page.evaluate((src) => localStorage.setItem("rpgatlas_project", JSON.stringify((0, eval)("(" + src + ")")())), meadow.toString());
  await page.goto("/index.html");
  await expect(page.locator("#save-ind")).toBeVisible({ timeout: 20_000 });
  await page.click("[data-task=build]");
}
const pieces = (page) => page.evaluate(() => JSON.parse(localStorage.getItem("rpgatlas_project")).maps[0].build.pieces);
const piece = async (page, id) => (await pieces(page)).find((p) => p.id === id);
const row = (page, key) => page.locator(`.out-row[data-key="${key}"]`);
const item = (page, name) => page.locator(".menu-drop .menu-item", { has: page.locator(".mi-label", { hasText: name instanceof RegExp ? name : new RegExp("^" + name + "$") }) }).first();
const choose = async (page, name) => { await item(page, name).click(); await expect(page.locator(".menu-drop")).toHaveCount(/^How|^Oak/.test(name) ? 1 : 0); };
/** Where a tile of the flat view is on the screen. */
const flatAt = (page, x, y) => page.evaluate(([cx, cy]) => {
  const r = document.querySelector("#mapcanvas").getBoundingClientRect(), z = r.width / 20;
  return [r.left + cx * z, r.top + cy * z];
}, [x, y]);
/** Bring a piece to the middle of the 3D view, and return that point. */
async function centre(page, key) {
  await row(page, key).click({ button: "right" });
  await choose(page, "Go to it on the map");
  await page.waitForTimeout(150);
  const box = await page.locator("#stage").boundingBox();
  return [box.x + box.width / 2, box.y + box.height / 2 - 12];
}

test("the same menu opens on the map and in the Outline, and never the browser's", async ({ page }) => {
  await open(page);
  const labels = () => page.locator(".menu-drop .mi-label").allTextContents();
  await row(page, "p2").click({ button: "right" });
  const listed = await labels();
  await page.keyboard.press("Escape");
  await expect(page.locator(".menu-drop")).toHaveCount(0);
  await page.mouse.click(...(await centre(page, "p2")), { button: "right" });
  await expect(item(page, "Show in Outline")).toBeVisible();
  const mapped = await labels();
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Flat", exact: true }).click();
  await page.mouse.click(...(await flatAt(page, 10, 8.7)), { button: "right" });
  expect(await labels()).toEqual(mapped);
  // They differ only in what leads from one to the other.
  const own = ["Show in Outline", "Go to it on the map", "Paste here", "Paste"];
  expect(listed).not.toContain("Show in Outline");
  expect(listed.filter((l) => !own.includes(l))).toEqual(mapped.filter((l) => !own.includes(l)));
  for (const l of ["Properties…", "Cut", "Copy", "Duplicate", "Delete", "Lock", "Rename…", "Replace with…"]) expect(mapped).toContain(l);
  await page.keyboard.press("Escape");
  // Everywhere else: nothing of the browser's, except in a text field.
  await page.evaluate(() => { window.menus = []; });
  for (const at of [[700, 17], [60, 700], [1250, 390], [700, 848], [450, 780]]) { await page.mouse.click(...at, { button: "right" }); await page.keyboard.press("Escape"); }
  const menus = await page.evaluate(() => window.menus);
  expect(menus.length).toBeGreaterThan(3);
  expect(menus.every(Boolean)).toBe(true);
  await page.evaluate(() => { window.menus = []; });
  await page.locator("#panel-outline .lib-search").click({ button: "right" });
  expect(await page.evaluate(() => window.menus)).toEqual([false]);
  expect(page.problems).toEqual([]);
});

test("Ctrl+R, Ctrl+P and F5 no longer reach the browser", async ({ page }) => {
  await open(page);
  await page.evaluate(() => { window.stillHere = true; });
  for (const k of ["Control+r", "Control+Shift+r", "Control+f", "Alt+ArrowLeft", "Control+p"]) await page.keyboard.press(k);
  expect((await page.evaluate(() => window.keys)).filter(([k, stopped]) => !stopped && !["Control", "Shift", "Alt"].includes(k))).toEqual([]);
  // Ctrl+P is the editor's own search for commands, and still is.
  await expect(page.locator(".cmdpal-input")).toBeVisible();
  expect(await page.evaluate(() => window.stillHere)).toBe(true);
});

test("Show in Outline finds a piece behind a search, a folded section and a folded group", async ({ page }) => {
  await open(page);
  const point = await centre(page, "g1");
  await page.locator("#panel-outline .lib-search").fill("oak");
  await expect(row(page, "g1")).toHaveCount(0);
  await page.mouse.click(...point, { button: "right" });
  await choose(page, "Show in Outline");
  await expect(page.locator("#panel-outline .lib-search")).toHaveValue("");
  // The group is open, and the very piece that was clicked is the one lit up.
  await expect(page.locator(".out-row.found")).toHaveCount(1);
  await expect(page.locator(".out-row.found")).toHaveAttribute("data-key", /^p[45]$/);
  await expect(page.locator(".out-row.found")).toBeInViewport();
  await page.locator(".out-head", { hasText: "Pieces" }).click();
  await expect(row(page, "p2")).toHaveCount(0);
  await page.mouse.click(...point, { button: "right" });
  await choose(page, "Show in Outline");
  await expect(page.locator(".out-row.found")).toBeInViewport();
});

test("the menu acts on everything selected, or on what was clicked; each step can be undone", async ({ page }) => {
  await open(page);
  await row(page, "p2").click();
  await row(page, "p3").click({ modifiers: ["Shift"] });
  await row(page, "p3").click({ button: "right" });
  await choose(page, "Raise");
  await expect.poll(async () => [(await piece(page, 2)).z, (await piece(page, 3)).z]).toEqual([0.5, 0.5]);
  await row(page, "p2").click({ button: "right" });
  await choose(page, "Move to the ground");
  await expect.poll(async () => [(await piece(page, 2)).z, (await piece(page, 3)).z]).toEqual([0, 0]);
  await page.keyboard.press("Control+z");
  await expect.poll(async () => (await piece(page, 3)).z).toBe(0.5);
  await page.keyboard.press("Control+z");
  // Not part of the selection: only that one.
  await row(page, "p1").click({ button: "right" });
  await choose(page, "Delete");
  await expect.poll(async () => (await pieces(page)).map((p) => p.id)).toEqual([2, 3, 4, 5, 6]);
  await page.keyboard.press("Control+z");
  await expect.poll(async () => (await pieces(page)).length).toBe(6);
  // All the same oaks, then as one group.
  await row(page, "p2").click({ button: "right" });
  await choose(page, "Select all like this");
  await expect(page.locator(".out-row.sel")).toHaveCount(2);
  await row(page, "p2").click({ button: "right" });
  await choose(page, "Group");
  await expect.poll(async () => (await piece(page, 2)).group === (await piece(page, 3)).group && !!(await piece(page, 2)).group).toBe(true);
});

test("a locked piece: nothing changes it but Unlock", async ({ page }) => {
  await open(page);
  await row(page, "p6").click({ button: "right" });
  for (const l of ["Cut", "Delete", "Turn", "Raise", "Rename…", "Replace with…"]) await expect(item(page, l)).toHaveClass(/disabled/);
  for (const l of ["Copy", "Duplicate", "Properties…"]) await expect(item(page, l)).not.toHaveClass(/disabled/);
  await choose(page, "Properties…");
  await expect(page.locator(".piece-props fieldset.plain input").first()).toBeDisabled();
  await page.keyboard.press("Escape");
  await row(page, "p6").click({ button: "right" });
  await choose(page, "Unlock");
  await expect.poll(async () => (await piece(page, 6)).locked).toBeUndefined();
});

test("copy, paste here, rename and replace", async ({ page }) => {
  await open(page);
  await page.getByRole("button", { name: "Flat", exact: true }).click();
  await page.mouse.click(...(await flatAt(page, 4.5, 9.5)), { button: "right" });
  await choose(page, "Copy");
  await page.mouse.click(...(await flatAt(page, 12.5, 11.5)), { button: "right" });
  await choose(page, "Paste here");
  await expect.poll(async () => (await pieces(page)).length).toBe(7);
  expect((await pieces(page))[6]).toMatchObject({ kind: "prop", name: "Little oak", x: 12, y: 11, z: 0 });
  await page.mouse.click(...(await flatAt(page, 12.5, 11.5)), { button: "right" });
  await choose(page, "Rename…");
  await page.locator(".modal input[type=text]").fill("Sapling");
  await page.keyboard.press("Enter");
  await expect.poll(async () => (await pieces(page))[6].name).toBe("Sapling");
  await page.mouse.click(...(await flatAt(page, 12.5, 11.5)), { button: "right" });
  await choose(page, "Replace with…");
  await page.locator(".modal .lib-tab", { hasText: "Blocks" }).click();
  await page.locator('.modal [data-item="shelf:stone"]').click();
  await expect.poll(async () => { const p = (await pieces(page))[6]; return [p.kind, p.x, p.y]; }).toEqual(["block", 12, 11]);
  await page.keyboard.press("Control+z");
  await expect.poll(async () => (await pieces(page))[6].name).toBe("Sapling");
});

test("in Ground, a right-click on a tree offers its menu; on the ground it still picks up the tile", async ({ page }) => {
  await open(page);
  await page.getByRole("button", { name: "Flat", exact: true }).click();
  await page.click("[data-task=ground]");
  await page.mouse.click(...(await flatAt(page, 1.5, 11.5)), { button: "right" });
  await expect(page.locator(".menu-drop")).toHaveCount(0);
  await page.mouse.click(...(await flatAt(page, 10, 8.7)), { button: "right" });
  await expect(item(page, "Pick up this picture")).toBeVisible();
  await choose(page, "Raise");
  await expect(page.locator("[data-task=build]")).toHaveAttribute("aria-pressed", "true");
  await expect.poll(async () => (await piece(page, 2)).z).toBe(0.5);
  // In Events, the event menu leads on to it.
  await page.click("[data-task=events]");
  await page.mouse.click(...(await flatAt(page, 10, 8.2)), { button: "right" });
  await choose(page, "Oak…");
  await expect(item(page, "Show in Outline")).toBeVisible();
  await page.keyboard.press("Escape");
  // And beside every piece, Build has a short menu of its own.
  await page.click("[data-task=build]");
  await page.mouse.click(...(await flatAt(page, 1.5, 11.5)), { button: "right" });
  await expect(item(page, "Paste here")).toHaveClass(/disabled/);
  await choose(page, "Select all pieces");
  await expect(page.locator(".out-row.sel")).toHaveCount(5); // four pieces and the group
});

test("Properties: one undo step for everything, nothing on Cancel, and all selected pieces at once", async ({ page }) => {
  await open(page);
  await row(page, "p2").click();
  await page.keyboard.press("Enter");
  const win = page.locator(".props-modal"), field = (name) => win.locator(".fld", { hasText: name }).locator("input, select").first();
  await expect(win).toBeVisible();
  await field("Name").fill("Great oak");
  await field("Height").fill("4");
  await win.locator(".way-card select").selectOption("same");
  await expect(win.locator(".way-hint")).toContainText("Ignores where the camera is");
  await win.getByRole("button", { name: "Cancel" }).click();
  await page.waitForTimeout(700);
  expect(await piece(page, 2)).toMatchObject({ name: "Oak", h: 2 });
  await row(page, "p2").click({ button: "right" });
  await choose(page, "Properties…");
  await field("Name").fill("Great oak");
  await field("Height").fill("4");
  await field("Across").fill("11");
  await win.locator(".way-card select").selectOption("turn");
  await win.getByRole("button", { name: "OK" }).click();
  await expect.poll(() => piece(page, 2)).toMatchObject({ name: "Great oak", h: 4, x: 11, billboard: "turn" });
  await page.keyboard.press("Control+z");
  await expect.poll(async () => { const p = await piece(page, 2); return [p.name, p.h, p.x, p.billboard]; }).toEqual(["Oak", 2, 9, undefined]);
  // Two at once: only what was changed, on both.
  await row(page, "p3").click({ modifiers: ["Shift"] });
  await page.keyboard.press("Enter");
  await win.locator(".way-card select").selectOption("screen");
  await win.getByRole("button", { name: "OK" }).click();
  await expect.poll(async () => [(await piece(page, 2)).billboard, (await piece(page, 3)).billboard]).toEqual(["screen", "screen"]);
  expect([(await piece(page, 2)).name, (await piece(page, 3)).name, (await piece(page, 3)).h]).toEqual(["Oak", "Little oak", 1]);
  // The quick way there, and back to the game's setting.
  await row(page, "p3").click({ button: "right" });
  await item(page, "How it is shown").hover();
  await page.locator(".menu-sub .menu-item").first().click();
  await expect.poll(async () => (await piece(page, 3)).billboard).toBeUndefined();
  expect(page.problems).toEqual([]);
});
