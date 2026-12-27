/* RPGAtlas — tests-e2e/studio.spec.mjs
   Atlas Studio, the default editor layout: building with 3D pieces, the
   Library, Outline, moods, hills from a picture, the live playtest and the
   switch back to the classic layout. Every other editor spec runs in the
   classic layout (see playwright.config.mjs). GPL-3.0-or-later. */

import { test, expect } from "@playwright/test";

test.use({ storageState: { cookies: [], origins: [] }, viewport: { width: 1400, height: 860 } });

/** A small meadow with a two-tile cliff, stairs up to it and a grouped pair. */
function meadow() {
  const D = window.DataDefaults, T = window.Assets.T;
  const p = D.newProject(), m = p.maps[0];
  const W = 20, H = 14, n = W * H, zeros = () => Array(n).fill(0);
  Object.assign(m, {
    width: W, height: H, events: [], shadows: zeros(), passOv: zeros(), heights: zeros(), regions: zeros(), lights: [],
    encounters: { troops: [], rate: 0 },
    layers: { ground: Array(n).fill(T.grass), decor: zeros(), decor2: zeros(), over: zeros() },
    hd2d: { enabled: true, tilt: 50, ambient: 1, shadows: 0.4 },
    build: { pieces: [
      { id: 1, kind: "block", name: "Cliff", x: 3, y: 2, z: 0, w: 5, d: 3, h: 2, top: T.grass, front: T.cliff },
      { id: 2, kind: "stairs", name: "Steps", x: 4, y: 5, z: 0, w: 1, d: 2, h: 2, dir: 3, top: T.stonefloor, front: T.wall_stone },
      { id: 3, kind: "block", name: "Crate", x: 14, y: 3, z: 0, w: 1, d: 1, h: 1, top: T.crate, front: T.crate },
    ] },
  });
  delete m.layersAdv; delete m.zones;
  p.system.startMapId = m.id; p.system.startX = 4; p.system.startY = 7;
  return p;
}

async function seed(page) {
  await page.goto("/play.html");
  await page.waitForFunction(() => window.DataDefaults && window.Assets);
  await page.evaluate((src) => {
    localStorage.setItem("rpgatlas_project", JSON.stringify((0, eval)("(" + src + ")")()));
  }, meadow.toString());
}
async function openStudio(page) {
  await seed(page);
  await page.goto("/index.html");
  await expect(page.locator("#save-ind")).toBeVisible({ timeout: 20_000 });
  await expect(page.locator("body")).toHaveClass(/ui-studio/);
  await expect(page.locator("[data-task=ground]")).toBeVisible();
}
/** The first map as it was last saved. */
const saved = (page) => page.evaluate(() => JSON.parse(localStorage.getItem("rpgatlas_project")));
const pieces = async (page) => (await saved(page)).maps[0].build.pieces;
async function middle(page) {
  const box = await page.locator("#stage").boundingBox();
  return [box.x + box.width * 0.55, box.y + box.height * 0.62];
}

test("Studio is the default layout, with its five tasks", async ({ page }) => {
  const problems = [];
  page.on("pageerror", (e) => problems.push(e.message));
  await openStudio(page);
  for (const task of ["build", "events", "light", "rules", "ground"]) {
    await page.click(`[data-task=${task}]`);
    await expect(page.locator(`[data-task=${task}]`)).toHaveAttribute("aria-pressed", "true");
  }
  await expect(page.locator("#panel-library")).toBeVisible();
  await expect(page.locator("#panel-outline")).toBeVisible();
  await expect(page.locator("#panel-settings")).toBeVisible();
  expect(problems).toEqual([]);
});

test("the Save button saves right away and shows a tick", async ({ page }) => {
  await openStudio(page);
  const save = page.locator("#toolbar [data-act=save]");
  // Right beside Undo and Redo.
  expect(await page.locator("#toolbar .bar-group").first().locator("button").evaluateAll((all) => all.map((b) => b.dataset.act))).toEqual(["undo", "redo", "save"]);
  await page.evaluate(() => localStorage.removeItem("rpgatlas_project"));
  await save.click();
  await expect(save).toHaveClass(/\bsaved\b/);
  expect((await pieces(page)).length).toBe(3);
  await expect(save).not.toHaveClass(/\bsaved\b/);
});

test("the Library sorts props and places a whole furnished scene", async ({ page }) => {
  await openStudio(page);
  await page.click("[data-task=build]");
  // Only the pictures near the visible part of the long Blocks list are drawn.
  await expect(page.locator(".lib-card canvas").first()).toBeVisible();
  const cards = await page.locator(".lib-card").count();
  expect(cards).toBeGreaterThan(300);
  expect(await page.locator(".lib-card canvas").count()).toBeLessThan(cards / 2);
  await page.locator(".lib-chips .chip", { hasText: "Scenes" }).click();
  await page.click('[data-item="shelf:scene-camp"]');
  await expect(page.locator('[data-item="shelf:scene-camp"]')).toHaveClass(/\bsel\b/);
  const [x, y] = await middle(page);
  await page.mouse.move(x, y);
  await page.mouse.click(x, y);
  await expect.poll(async () => (await pieces(page)).length).toBeGreaterThan(8);
  const camp = (await pieces(page)).slice(3);
  expect(new Set(camp.map((p) => p.group)).size).toBe(1);
  expect(camp.some((p) => p.light)).toBe(true);
  await page.locator(".lib-tab", { hasText: "Props" }).click();
  await page.locator(".lib-chips .chip", { hasText: "Seaside" }).click();
  await expect(page.locator(".lib-chips .chip.sel")).toHaveText("Seaside");
  await expect(page.locator(".lib-grid")).toBeVisible();
});

test("place a block, move it, duplicate it and undo it all", async ({ page }) => {
  await openStudio(page);
  await page.click("[data-task=build]");
  await page.click('[data-item="shelf:stone"]');
  const [x, y] = await middle(page);
  await page.mouse.move(x, y);
  await page.mouse.click(x, y);
  await expect.poll(async () => (await pieces(page)).length).toBe(4);
  const put = (await pieces(page))[3];
  await page.keyboard.press("Escape");
  await page.mouse.click(x, y - 8);
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("PageUp");
  await expect.poll(async () => { const p = (await pieces(page))[3]; return [p.x - put.x, p.z - put.z]; }).toEqual([1, 0.5]);
  await page.keyboard.press("Control+d");
  await expect.poll(async () => (await pieces(page)).length).toBe(5);
  for (let i = 0; i < 5; i++) await page.keyboard.press("Control+z");
  await expect.poll(async () => (await pieces(page)).length).toBe(3);
});

test("a roof clicked onto a house covers it, even with a shaky hand", async ({ page }) => {
  await openStudio(page);
  await page.click("[data-task=build]");
  await page.click('[data-item="shelf:plaster"]');
  const [x, y] = await middle(page);
  await page.mouse.move(x, y);
  await page.mouse.click(x, y);
  await expect.poll(async () => (await pieces(page)).length).toBe(4);
  await page.locator("#panel-library .chip", { hasText: "Roofs" }).click();
  await page.click('[data-item="shelf:roof_red"]');
  await page.mouse.move(x + 14, y - 20); // the top of the walls
  await page.mouse.down();
  await page.mouse.move(x + 16, y - 21);
  await page.mouse.up();
  await expect.poll(async () => (await pieces(page)).length).toBe(5);
  const [walls, roof] = (await pieces(page)).slice(3);
  expect([roof.x, roof.y, roof.z, roof.w, roof.d]).toEqual([walls.x, walls.y, walls.h, walls.w, walls.d]);
});

test("a Library search looks in every group when the chosen one has no match", async ({ page }) => {
  await openStudio(page);
  await page.click("[data-task=build]");
  const chip = page.locator(".lib-chips .chip.sel"), search = page.locator("#panel-library .lib-search");
  await page.locator(".lib-chips .chip", { hasText: "Slopes & Stairs" }).click();
  await search.fill("stairs");
  await expect(chip).toHaveText("Slopes & Stairs"); // it has matches of its own
  await search.fill("bridge");
  await expect(chip).toHaveText("All");
  await expect(page.locator(".lib-card", { hasText: "Wooden Bridge" })).toBeVisible();
  await page.locator(".lib-tab", { hasText: "Tiles" }).click();
  await search.fill("");
  await page.locator(".lib-chips .chip", { hasText: "Water" }).click();
  await search.fill("door");
  await expect(chip).toHaveText("All Tiles");
  await search.fill("no such thing");
  await expect(page.locator(".lib-empty")).toBeVisible();
});

test("regions can be painted as a rectangle, filled, and erased", async ({ page }) => {
  await openStudio(page);
  await page.click("[data-task=rules]");
  await page.click(".stage-rail [data-act=mode-region]");
  // Where the painted squares are: they must fill a whole box, not a line.
  const box = async () => {
    await expect(page.locator("#save-ind")).toHaveText(/^✓ /, { timeout: 5000 });
    const m = (await saved(page)).maps[0], at = m.regions.flatMap((v, i) => (v === 1 ? [[i % m.width, Math.floor(i / m.width)]] : []));
    const span = (k) => (at.length ? Math.max(...at.map((q) => q[k])) - Math.min(...at.map((q) => q[k])) + 1 : 0);
    return { n: at.length, w: span(0), h: span(1) };
  };
  await page.click(".stage-strip [data-act=tool-rect]");
  await expect(page.locator(".stage-rail [data-act=mode-region]")).toHaveClass(/sel/); // still painting regions
  const [x, y] = await middle(page);
  await page.mouse.move(x - 90, y - 50); await page.mouse.down();
  await page.mouse.move(x, y, { steps: 4 }); await page.mouse.move(x + 60, y + 50, { steps: 4 }); await page.mouse.up();
  await expect(page.locator("#save-ind")).toHaveText(/^● /);
  const drawn = await box();
  expect(drawn.w).toBeGreaterThan(1); expect(drawn.h).toBeGreaterThan(1);
  expect(drawn.n).toBe(drawn.w * drawn.h);
  await page.click(".stage-strip [data-act=tool-erase]");
  await page.mouse.click(x, y);
  await expect(page.locator("#save-ind")).toHaveText(/^● /);
  expect((await box()).n).toBe(drawn.n - 1);
});

test("group pieces from the Outline, save them, and use them again", async ({ page }) => {
  await openStudio(page);
  await page.click("[data-task=build]");
  await page.click('.out-row[data-key="p1"]');
  await page.click('.out-row[data-key="p2"]', { modifiers: ["Shift"] });
  await page.keyboard.press("Control+g");
  await expect(page.locator('.out-row[data-key^="g"]')).toHaveCount(1);
  // A search left over from choosing a window must not hide the saved piece.
  await page.locator("#panel-library .lib-search").fill("window");
  await page.getByRole("button", { name: "Save to My Pieces…" }).click();
  await page.locator(".modal input[type=text]").fill("Lookout");
  await page.locator(".modal button.primary").click();
  await expect(page.locator("#panel-library").getByRole("tab", { name: "Mine", exact: true })).toHaveClass(/sel/);
  await expect(page.locator("#panel-library .lib-search")).toHaveValue("");
  await page.click('[data-item^="mine:"]');
  const [x, y] = await middle(page);
  await page.mouse.move(x, y);
  await page.mouse.click(x, y);
  await expect.poll(async () => (await pieces(page)).length).toBe(5);
  const all = await pieces(page);
  expect(all[3].group).toBe(all[4].group);
  expect(all[3].group).not.toBe(all[0].group);
  expect((await saved(page)).piecePresets.map((q) => q.name)).toEqual(["Lookout"]);
});

test("a locked piece stays put; a hidden one is only hidden here", async ({ page }) => {
  await openStudio(page);
  await page.click("[data-task=build]");
  const row = page.locator('.out-row[data-key="p3"]');
  await row.hover();
  await row.getByRole("button", { name: "Lock", exact: true }).click();
  await row.click();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("Delete");
  await expect.poll(async () => (await pieces(page))[2]).toMatchObject({ x: 14, locked: true });
  await row.getByRole("button", { name: "Hide in the editor" }).click();
  await expect(row.getByRole("button", { name: "Show in the editor" })).toBeVisible();
  expect(JSON.stringify(await saved(page))).not.toContain("hidden\":[");
});

test("one click on a mood changes the map's light, and undo brings it back", async ({ page }) => {
  await openStudio(page);
  await page.click("[data-task=light]");
  await page.click("[data-mood=night]");
  await expect.poll(async () => (await saved(page)).maps[0].hd2d.timeOfDay).toBe(22);
  await expect(page.locator("[data-mood=night]")).toHaveClass(/\bon\b|sel/);
  await page.keyboard.press("Control+z");
  await expect.poll(async () => (await saved(page)).maps[0].hd2d.timeOfDay ?? null).toBeNull();
});

test("a picture turns into hills", async ({ page }) => {
  await openStudio(page);
  await page.click("[data-task=build]");
  await page.getByRole("button", { name: "Hills from a Picture…" }).click();
  const png = await page.evaluate(() => {
    const c = document.createElement("canvas");
    c.width = c.height = 40;
    const g = c.getContext("2d");
    g.fillStyle = "#000"; g.fillRect(0, 0, 40, 40);
    g.fillStyle = "#fff"; g.fillRect(20, 0, 20, 40);
    return c.toDataURL().split(",")[1];
  });
  await page.setInputFiles(".height-dialog input[type=file]", { name: "hills.png", mimeType: "image/png", buffer: Buffer.from(png, "base64") });
  await page.locator(".modal button.primary").click();
  await expect.poll(async () => { const h = (await saved(page)).maps[0].heights; return [h[0], h[19]]; }).toEqual([0, 4]);
});

test("Flat view and 3D view switch with one click", async ({ page }) => {
  await openStudio(page);
  const flat = page.locator(".stage-corner").getByRole("button", { name: "Flat", exact: true });
  await flat.click();
  await expect(flat).toHaveAttribute("aria-pressed", "true");
  await page.locator(".stage-corner").getByRole("button", { name: "3D", exact: true }).click();
  await expect(flat).toHaveAttribute("aria-pressed", "false");
});

test("the View menu switches to the classic layout and back, keeping the map", async ({ page }) => {
  await openStudio(page);
  const flip = async () => {
    await page.locator(".menu-label", { hasText: "View" }).click();
    await page.locator(".menu-item", { hasText: "Classic Editor Layout" }).click();
  };
  await flip();
  await expect(page.locator("body")).not.toHaveClass(/ui-studio/);
  await expect(page.locator("#panel-tiles")).toBeVisible();
  await flip();
  await expect(page.locator("body")).toHaveClass(/ui-studio/);
  await page.reload();
  await expect(page.locator("body")).toHaveClass(/ui-studio/);
  expect((await pieces(page)).length).toBe(3);
});

test("the hero climbs the stairs, and the cliff edge stops them", async ({ page }) => {
  await seed(page);
  await page.goto("/play.html?playtest=1");
  await page.getByText("New Game", { exact: true }).click();
  await expect.poll(() => page.evaluate(() => window.Atlas?.atlas?.scene)).toBe("map");
  const at = () => page.evaluate(() => [window.Atlas.atlas.player.x, window.Atlas.atlas.player.y]);
  const hold = async (key, there) => {
    await page.keyboard.down(key);
    try { await expect.poll(at, { intervals: [30], timeout: 8000 }).toEqual(there); } finally { await page.keyboard.up(key); }
    await page.waitForTimeout(400);
  };
  // up two steps, over the lip and on to the cliff's back edge
  await hold("ArrowUp", [4, 2]);
  expect(await at()).toEqual([4, 2]); // the far edge is a drop: no further
  await page.keyboard.down("ArrowLeft"); await page.waitForTimeout(900); await page.keyboard.up("ArrowLeft");
  expect(await at()).toEqual([3, 2]); // and the side edge too
});

test("a map change shows up in the running game", async ({ page, context }) => {
  await openStudio(page);
  const [game] = await Promise.all([context.waitForEvent("page"), page.locator('[data-act="play"]').click()]);
  await expect.poll(() => game.evaluate(() => window.Atlas?.atlas?.scene).catch(() => null), { timeout: 20_000 }).toBeTruthy();
  const title = game.getByText("New Game", { exact: true });
  if (await title.count()) await title.click();
  await expect.poll(() => game.evaluate(() => window.Atlas?.atlas?.scene)).toBe("map");
  const count = () => game.evaluate(() => window.Atlas.atlas.map.build.pieces.length);
  expect(await count()).toBe(3);
  const where = await game.evaluate(() => window.Atlas.atlas.player.x);
  await page.bringToFront();
  await page.click("[data-task=build]");
  await page.click('[data-item="shelf:stone"]');
  const [x, y] = await middle(page);
  await page.mouse.move(x, y);
  await page.mouse.click(x, y);
  await expect.poll(count, { timeout: 10_000 }).toBe(4);
  expect(await game.evaluate(() => window.Atlas.atlas.player.x)).toBe(where);
});

test("a big, busy map opens and draws inside its budget", async ({ page }) => {
  await seed(page);
  await page.evaluate(() => {
    const p = JSON.parse(localStorage.getItem("rpgatlas_project")), m = p.maps[0], W = 120, H = 120, n = W * H, T = window.Assets.T;
    Object.assign(m, { width: W, height: H, heights: Array(n).fill(0), shadows: Array(n).fill(0), passOv: Array(n).fill(0), regions: Array(n).fill(0),
      layers: { ground: Array(n).fill(T.grass), decor: Array(n).fill(0), decor2: Array(n).fill(0), over: Array(n).fill(0) } });
    m.build.pieces = Array.from({ length: 600 }, (_, i) => ({ id: i + 1, kind: ["block", "roof", "prop", "stairs"][i % 4], x: (i * 7) % 116, y: Math.floor(i / 16) * 3, z: 0, w: 2, d: 2, h: 1 + (i % 3), top: T.woodfloor, front: T.wall_wood }));
    localStorage.setItem("rpgatlas_project", JSON.stringify(p));
  });
  await page.goto("/index.html");
  await expect(page.locator("#save-ind")).toBeVisible({ timeout: 25_000 });
  expect(await page.evaluate(() => window.RPGATLAS_BOOT_MS)).toBeLessThan(15_000);
  await expect(page.locator(".out-row").first()).toBeAttached();
  // Moving over the map must stay fluid even in software rendering.
  const [x, y] = await middle(page);
  const t0 = Date.now();
  for (let i = 0; i < 20; i++) await page.mouse.move(x + i * 6, y - i * 3);
  await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
  expect(Date.now() - t0).toBeLessThan(12_000);
});

test("right-click a map, choose Edit Map, and tick an option by its name", async ({ page }) => {
  await openStudio(page);
  const second = page.locator("#maplist li").nth(1);
  const name = (await second.textContent()).replace(/^\d+: /, "");
  await second.click({ button: "right" });
  await expect(second).toHaveClass("sel"); // the menu acts on the map under the pointer
  await page.locator(".menu-item", { hasText: "Edit Map" }).click();
  await expect(page.locator(".menu-drop")).toHaveCount(0);
  const box = page.locator(".modal.map-props");
  await expect(box.locator("input[type=text]").first()).toHaveValue(name);

  await box.locator(".dbsubtabs button", { hasText: "HD-2D" }).click();
  const option = box.locator(".tick", { hasText: "Water surface" });
  const tickBox = option.locator("input[type=checkbox]"), words = option.locator(".tick-name");
  const [a, b] = [await tickBox.boundingBox(), await words.boundingBox()];
  expect(a.x + a.width).toBeLessThan(b.x); // the box is on the left, on the same line
  expect(Math.abs(a.y + a.height / 2 - (b.y + b.height / 2))).toBeLessThan(6);
  const was = await tickBox.isChecked();
  await words.click();
  expect(await tickBox.isChecked()).toBe(!was);
  await box.getByRole("button", { name: "OK", exact: true }).click();
  await expect.poll(async () => !!(await saved(page)).maps[1].hd2d?.water).toBe(!was);
});
