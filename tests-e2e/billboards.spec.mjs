/* RPGAtlas — tests-e2e/billboards.spec.mjs
   The four ways to show flat pictures on 3D maps (src/shared/billboard.ts),
   measured on the game's own picture: a tree and a person at the back and right
   at the front, for the whole game and for one prop or event page, plus the
   places to choose them. GPL-3.0-or-later (see LICENSE). */

import { test, expect } from "@playwright/test";
import { gotoWithAtlasQuest } from "./fixtures/atlas-quest.mjs";

const BACK = [8, 4], FRONT = [8, 11];

/** Play a bare meadow with one tree or one person at `at`, and photograph it. */
async function photo(page, { what = "tree", at = FRONT, own, system, none } = {}) {
  await gotoWithAtlasQuest(page, "/play.html", {
    transformProject: (p) => {
      const W = 20, H = 15, n = W * H, m = p.maps[0], flat = () => Array(n).fill(0);
      Object.assign(m, {
        width: W, height: H, events: [], lights: [], encounters: { troops: [], rate: 0 },
        layers: { ground: Array(n).fill(1), decor: flat(), decor2: flat(), over: flat() },
        shadows: flat(), passOv: flat(), heights: flat(), regions: flat(),
        hd2d: { enabled: true, tilt: 50, ambient: 1, lights: false, shadows: 0 },
        build: { pieces: [] },
      });
      if (!none && what === "tree") m.build.pieces.push({ id: 1, kind: "block", x: 0, y: 0, z: 0, w: 1, d: 1, h: 1, top: 1, front: 1 },
        { id: 2, kind: "prop", x: at[0], y: at[1], z: 0, w: 2, d: 1, h: 2, stretch: true, front: 15, ...(own ? { billboard: own } : {}) });
      if (none && what === "tree") m.build.pieces.push({ id: 1, kind: "block", x: 0, y: 0, z: 0, w: 1, d: 1, h: 1, top: 1, front: 1 });
      if (!none && what === "person") m.events.push({ id: 1, name: "N", x: at[0], y: at[1], pages: [{ name: "", cond: {}, charset: "elder", dir: 0, moveType: "fixed", trigger: "action", priority: "same", commands: [], ...(own ? { billboard: own } : {}) }] });
      delete m.layersAdv; delete m.zones; delete m.loop;
      p.system.startMapId = m.id; p.system.startX = 14; p.system.startY = 7; p.system.followers = false;
      if (system) p.system.billboard = system;
      return p;
    },
  });
  await page.getByText("New Game", { exact: true }).click();
  await page.waitForFunction(() => window.Atlas.atlas.scene === "map" && window.Atlas.atlas.player);
  await expect(page.locator(".titlewin")).toHaveCount(0);
  await page.waitForTimeout(1200); // the fade from the title
  return (await page.locator("#stage").screenshot()).toString("base64");
}
/** The box around everything that differs between two photos. */
const differs = (page, a, b) => page.evaluate(async (both) => {
  const [p, q] = await Promise.all(both.map(async (src) => {
    const img = await createImageBitmap(await (await fetch("data:image/png;base64," + src)).blob());
    const g = new OffscreenCanvas(img.width, img.height).getContext("2d");
    g.drawImage(img, 0, 0);
    return g.getImageData(0, 0, img.width, img.height);
  }));
  let [x0, y0, x1, y1] = [1e9, 1e9, -1, -1];
  for (let y = 0; y < p.height; y++) for (let x = 0; x < p.width * 0.55; x++) { // the hero idles on the right
    const i = (y * p.width + x) * 4;
    if (Math.abs(p.data[i] - q.data[i]) + Math.abs(p.data[i + 1] - q.data[i + 1]) + Math.abs(p.data[i + 2] - q.data[i + 2]) < 40) continue;
    x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
  }
  return { wide: x1 - x0 + 1, tall: y1 - y0 + 1, foot: y1, middle: (x0 + x1) / 2 };
}, [a, b]);

for (const what of ["tree", "person"]) {
  const key = what === "tree" ? "props" : "characters";
  test(`a ${what}: squashed near the camera as always, and cured by facing the screen`, async ({ page }) => {
    test.setTimeout(90_000);
    const none = await photo(page, { what, none: true });
    const look = async (o) => differs(page, none, await photo(page, { what, ...o }));
    const stand = await look({}), screen = await look({ system: { [key]: "screen" } }), same = await look({ system: { [key]: "same" } });
    const shape = (b) => b.tall / b.wide;
    expect(shape(screen)).toBeGreaterThan(shape(stand) * 1.6);
    expect(Math.abs(shape(same) / shape(screen) - 1)).toBeLessThan(0.06);
    // The feet stay on their tile.
    for (const b of [screen, same]) {
      expect(Math.abs(b.foot - stand.foot)).toBeLessThan(5);
      expect(Math.abs(b.middle - stand.middle)).toBeLessThan(12);
    }
    // At the back: smaller when facing the screen, just as big when always the same.
    const screenBack = await look({ at: BACK, system: { [key]: "screen" } }), sameBack = await look({ at: BACK, system: { [key]: "same" } });
    expect(screenBack.tall).toBeLessThan(screen.tall * 0.85);
    expect(Math.abs(sameBack.tall - same.tall)).toBeLessThan(3);
    expect(Math.abs(sameBack.wide - same.wide)).toBeLessThan(3);
  });
}

test("one prop or event page can differ from the rest of the game", async ({ page }) => {
  test.setTimeout(60_000);
  for (const [what, key] of [["tree", "props"], ["person", "characters"]]) {
    const all = await photo(page, { what, system: { [key]: "screen" } });
    expect((await differs(page, all, await photo(page, { what, own: "screen" }))).tall).toBeLessThan(1);
    expect((await differs(page, all, await photo(page, { what, own: "stand", system: { [key]: "screen" } }))).tall).toBeGreaterThan(10);
  }
});

test.describe("in the editor", () => {
  test("Database, System, Screen sets the ways for the whole game, and leaves nothing behind when undone", async ({ page }) => {
    await gotoWithAtlasQuest(page, "/index.html");
    await expect(page.locator("#save-ind")).toBeVisible();
    const way = () => page.evaluate(() => JSON.parse(localStorage.getItem("rpgatlas_project")).system.billboard);
    await page.getByRole("button", { name: "Database" }).first().click();
    await page.getByRole("button", { name: "Screen", exact: true }).click();
    const card = (id) => page.locator(`.way-card[data-way=${id}]`);
    await expect(card("characters").locator(".way-hint")).toContainText("squashed");
    await expect(card("player").locator("select")).toHaveValue("");
    await card("characters").locator("select").selectOption("screen");
    // The player follows, picture and words.
    await expect(card("player").locator(".way-hint")).toContainText("Never squashed");
    await card("player").locator("select").selectOption("same");
    await card("props").locator("select").selectOption("turn");
    await expect(card("props").locator(".way-hint")).toContainText("Y-billboarding");
    await expect.poll(way).toEqual({ characters: "screen", player: "same", props: "turn" });
    await card("characters").locator("select").selectOption("stand");
    await card("player").locator("select").selectOption("");
    await card("props").locator("select").selectOption("stand");
    await expect.poll(way).toBeUndefined();
  });

  test("an event page has its own choice under Appearance", async ({ page }) => {
    await gotoWithAtlasQuest(page, "/index.html");
    await expect(page.locator("#save-ind")).toBeVisible();
    const ev = await page.evaluate(() => { const p = JSON.parse(localStorage.getItem("rpgatlas_project")); const m = p.maps[0]; const e = m.events.find((v) => v.pages[0].charset) || m.events[0]; return { id: e.id, x: e.x, y: e.y, w: m.width }; });
    await page.keyboard.press("Tab"); await expect(page.locator("#status").first()).toContainText("Event");
    await page.evaluate((e) => {
      const c = document.querySelector("#mapcanvas"), r = c.getBoundingClientRect(), z = r.width / e.w;
      document.querySelector("#mapscroll").scrollTo((e.x - 3) * z, (e.y - 3) * z);
    }, ev);
    const at = await page.evaluate((e) => { const r = document.querySelector("#mapcanvas").getBoundingClientRect(), z = r.width / e.w; return [r.left + (e.x + 0.5) * z, r.top + (e.y + 0.5) * z]; }, ev);
    await page.mouse.dblclick(...at);
    const row = page.locator(".prop-row", { hasText: "On 3D maps" }).locator("select");
    await expect(row).toHaveValue("");
    await row.selectOption("same");
    await expect(page.locator(".way-hint")).toContainText("Ignores where the camera is");
    await page.getByRole("button", { name: "OK", exact: true }).click();
    await expect.poll(() => page.evaluate((id) => JSON.parse(localStorage.getItem("rpgatlas_project")).maps[0].events.find((v) => v.id === id).pages[0].billboard, ev.id)).toBe("same");
  });
});
