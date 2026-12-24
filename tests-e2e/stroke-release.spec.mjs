/* RPGAtlas — tests-e2e/stroke-release.spec.mjs
   Letting go of the brush on the 3D map redraws only the tiles that changed and
   the few chunks of the scene they are in. These specs paint with the real
   tools, then check that nothing was rebuilt whole and that both ground pictures
   and the 3D view are, pixel for pixel, what opening the saved map from scratch
   gives. GPL-3.0-or-later (see LICENSE). */

import { test, expect } from "@playwright/test";

test.use({ storageState: { cookies: [], origins: [] }, viewport: { width: 1100, height: 700 } });

/** 44x24 tiles: six chunks of the scene, with hills, water, lava and treetops. */
function world(kind) {
  const D = window.DataDefaults, T = window.Assets.T, p = D.newProject(), m = p.maps[0], W = 44, H = 24, n = W * H;
  const each = (f) => Array.from({ length: n }, (_, i) => f(i % W, Math.floor(i / W))), zeros = () => Array(n).fill(0);
  Object.assign(m, {
    width: W, height: H, events: [], passOv: zeros(), regions: zeros(),
    lights: [{ rx: 22, ry: 12, color: "#ffe0b0", radius: 500 }], // dim light, so glow and shine show encounters: { troops: [], rate: 0 },
    shadows: each((x, y) => ((x + y) % 9 === 0 ? 5 : 0)),
    heights: each((x, y) => (x > 13 && y % 5 === 2 ? 1 : 0)),
    layers: {
      ground: each((x, y) => (x < 19 && y < 12 ? T.water : x > 23 && y > 9 ? T.lava : (x >> 2) % 2 ? T.dirt : T.grass)),
      decor: each((x, y) => ((x * 5 + y * 3) % 13 === 0 ? T.flowers : 0)), decor2: zeros(),
      over: each((x, y) => (x < 21 && y > 12 && (x + y) % 3 === 0 ? T.roof_red : 0)),
    },
    hd2d: { enabled: true, tilt: 50, ambient: 0.25, shadows: 0.4, water: 1, materials: true, cliffs: true },
  });
  delete m.layersAdv; delete m.zones; delete m.build;
  Object.assign(p.system, { startMapId: m.id, startX: 21, startY: 12 }); // the view opens where four chunks meet
  if (kind === "layers") {
    const core = (id, role, more) => ({ id, name: role, type: "core", role, ...more });
    m.layersAdv = [core(1, "ground"), core(2, "decor", { opacity: 0.7 }),
      { id: 5, name: "Mist", type: "tile", slot: "below", blend: "add", opacity: 0.4, data: each((x, y) => ((x + y) % 5 === 0 ? T.snow : 0)) },
      core(3, "decor2"), core(4, "over", { opacity: 0.8 }),
      { id: 6, name: "Sky", type: "tile", slot: "above", blend: "screen", opacity: 0.5, data: each((x) => (x % 7 === 0 ? T.water : 0)) }];
  }
  return JSON.stringify(p);
}

/** Watch for whole-map pictures being made, and allow the clock to stand still
 *  (water moves with it) and the 3D canvas to be read right after a frame. */
function instrument() {
  window.__made = [];
  const make = document.createElement;
  document.createElement = function (...a) {
    const el = make.apply(this, a);
    if (el instanceof HTMLCanvasElement) window.__made.push(el);
    return el;
  };
  window.__whole = () => window.__made.filter((c) => c.width === 44 * 48 && c.height === 24 * 48);
  const now = performance.now.bind(performance);
  performance.now = () => window.__still || now();
  let drew = false;
  const draw = WebGL2RenderingContext.prototype.drawArrays;
  WebGL2RenderingContext.prototype.drawArrays = function (...a) { drew = true; return draw.apply(this, a); };
  const raf = window.requestAnimationFrame.bind(window);
  window.requestAnimationFrame = (f) => raf((t) => {
    drew = false;
    f(t);
    const c = drew && window.__grab && document.querySelector(".hd-viewport-canvas");
    if (!c) return;
    const copy = make.call(document, "canvas");
    copy.width = c.width; copy.height = c.height;
    copy.getContext("2d").drawImage(c, 0, 0);
    const done = window.__grab; window.__grab = null;
    done(copy.toDataURL());
  });
}
async function ready(page) {
  await expect(page.locator("#save-ind")).toBeVisible({ timeout: 20_000 });
  await page.click("[data-task=ground]");
  // Classic maps have a flat view of the same size too, but only the 3D view makes its pictures in pairs.
  await expect.poll(() => page.evaluate(() => window.__whole().length), { timeout: 20_000 }).toBeGreaterThan(1);
  const lamp = page.locator(".stage-chip", { hasText: "Work light" });
  if (await lamp.evaluate((b) => b.classList.contains("sel"))) await lamp.click(); // show the map's own light
  await page.waitForTimeout(700);
}
async function open(page, kind) {
  await page.addInitScript(instrument);
  await page.goto("/play.html");
  await page.waitForFunction(() => window.DataDefaults && window.Assets);
  await page.evaluate(([src, k]) => localStorage.setItem("rpgatlas_project", (0, eval)("(" + src + ")")(k)), [world.toString(), kind]);
  await page.goto("/index.html");
  await ready(page);
}
const savedMap = (page) => page.evaluate(() => JSON.parse(localStorage.getItem("rpgatlas_project")).maps[0]);
/** The two ground pictures and the 3D view, with moving water held still. */
async function look(page) {
  await page.mouse.move(5, 5);
  await page.evaluate(() => { window.__still = 1e6; });
  await page.keyboard.press("Shift"); // any key wakes the view, and time no longer runs out
  await page.waitForTimeout(500);
  return page.evaluate(async () => {
    const view = await new Promise((done) => { window.__grab = done; });
    const [lower, upper] = window.__whole().slice(-2).map((c) => c.toDataURL());
    return { lower, upper, view };
  });
}

for (const kind of ["plain", "layers"]) {
  test("painting patches the 3D map exactly: " + kind, async ({ page }) => {
    test.setTimeout(180_000); // software rendering, and the map is drawn twice
    await open(page, kind);
    const box = await page.locator("#stage").boundingBox();
    const at = (fx, fy) => [box.x + box.width * fx, box.y + box.height * fy];
    const drag = async (from, to) => {
      await page.mouse.move(...at(...from));
      await page.mouse.down();
      await page.mouse.move(...at(...to), { steps: 8 });
      await page.mouse.up();
      await page.waitForTimeout(350);
    };
    const pick = async (name, layer) => {
      await page.click("[data-act=tool-pen]");
      await page.getByLabel("Layer", { exact: true }).selectOption(layer);
      await page.locator("#panel-library input").first().fill(name);
      await page.locator("#panel-library canvas").first().click({ position: { x: 24, y: 24 } });
    };
    const first = await savedMap(page), whole = await page.evaluate(() => window.__whole().length);

    await pick("Lava", "ground");
    await drag([0.25, 0.3], [0.7, 0.55]);
    await pick("Water", "ground");
    await drag([0.55, 0.3], [0.8, 0.7]);
    await pick("Sand", "ground"); // over lava: its glow must go too
    await drag([0.72, 0.85], [0.95, 0.8]);
    await pick("Stairs", "decor2");
    await drag([0.4, 0.25], [0.8, 0.75]); // over the hills, so some become ramps
    await pick("Blue Roof", "over"); // also where no treetops were before
    await drag([0.6, 0.6], [0.75, 0.75]);
    if (kind === "layers") {
      await pick("Snow", "adv:5");
      await drag([0.35, 0.6], [0.65, 0.35]);
      await pick("Lava", "adv:6");
      await drag([0.25, 0.7], [0.6, 0.7]);
    }
    await page.click("[data-act=tool-erase]");
    await page.getByLabel("Layer", { exact: true }).selectOption("over");
    await drag([0.25, 0.75], [0.7, 0.68]);
    await page.click("[data-act=tool-shadow]");
    await drag([0.3, 0.5], [0.6, 0.5]);
    await page.click("[data-act=undo]");
    await page.click("[data-act=redo]");
    await page.mouse.move(5, 5);
    await page.waitForTimeout(1200); // past the autosave

    const m = await savedMap(page);
    for (const layer of ["ground", "decor2", "over"]) expect(m.layers[layer], layer + " was painted").not.toEqual(first.layers[layer]);
    expect(m.shadows).not.toEqual(first.shadows);
    expect(await page.evaluate(() => window.__whole().length), "the whole map was never redrawn").toBe(whole);

    const patched = await look(page);
    await page.goto("/index.html");
    await ready(page);
    const fresh = await look(page);
    for (const part of ["lower", "upper", "view"]) expect(patched[part].length, part + " is a real picture").toBeGreaterThan(50_000);
    for (const part of ["lower", "upper", "view"]) expect(patched[part] === fresh[part], part + " is the same as drawn from scratch").toBe(true);
  });
}

test("a tinted layer still gets the full redraw it needs", async ({ page }) => {
  await open(page, "layers");
  await page.evaluate(() => {
    const p = JSON.parse(localStorage.getItem("rpgatlas_project"));
    p.maps[0].layersAdv[2].tint = "#9db4ff";
    window.__seed = JSON.stringify(p);
  });
  const seed = await page.evaluate(() => window.__seed);
  await page.addInitScript((json) => localStorage.setItem("rpgatlas_project", json), seed);
  await page.goto("/index.html");
  await ready(page);
  const whole = await page.evaluate(() => window.__whole().length);
  const box = await page.locator("#stage").boundingBox();
  await page.click("[data-act=tool-erase]");
  await page.mouse.move(box.x + box.width * 0.4, box.y + box.height * 0.5);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width * 0.6, box.y + box.height * 0.5, { steps: 5 });
  await page.mouse.up();
  await expect.poll(() => page.evaluate(() => window.__whole().length)).toBeGreaterThan(whole);
});
