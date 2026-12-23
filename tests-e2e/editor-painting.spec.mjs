/* RPGAtlas — tests-e2e/editor-painting.spec.mjs
   Freehand strokes on the Standard map canvas: the eraser takes one layer per
   stroke, quick drags leave no gaps, and the partial redraw used while the mouse
   moves gives exactly the picture a full redraw does. GPL-3.0-or-later. */
/* global at, pixels -- page helpers installed by boot() */
import { test, expect } from "@playwright/test";
import { atlasQuestJson } from "./fixtures/atlas-quest.mjs";

const W = 14, H = 11;
/** One small map with something on every layer (and events near the strokes). */
function smallMap(project) {
  const src = project.maps.flatMap((m) => m.events).find((e) => e.pages[0].charset);
  const fill = (v) => new Array(W * H).fill(v);
  const events = [[4, 4], [8, 6]].map(([x, y], i) => {
    const e = JSON.parse(JSON.stringify(src));
    return { ...e, id: i + 1, x, y };
  });
  const decor = fill(17), over = fill(0);
  over[3 * W + 3] = 17;
  project.maps = [{
    ...project.maps[0], id: 1, name: "Paint", width: W, height: H, folderId: undefined, parentId: undefined,
    layers: { ground: fill(1), decor, decor2: fill(18), over }, layersAdv: undefined, zones: undefined,
    shadows: fill(0).map((_, i) => (i % 5 === 0 ? 9 : 0)), passOv: fill(0), heights: fill(0), regions: fill(0), events,
  }];
  Object.assign(project.system, { startMapId: 1, startX: 6, startY: 5 });
  return project;
}

async function boot(page) {
  // Seed before any page script runs. (gotoWithAtlasQuest seeds after a first
  // load, and the editor saves its own project over that seed on the way out.)
  await page.addInitScript((json) => {
    if (!localStorage.getItem("rpgatlas_project")) localStorage.setItem("rpgatlas_project", json);
  }, JSON.stringify(smallMap(JSON.parse(atlasQuestJson()))));
  await page.goto("/index.html");
  await expect(page.locator("#save-ind")).toHaveText(/^✓ /);
  expect((await readMap(page)).width, "the editor opened the seeded map").toBe(W);
  // Mouse events aimed at map cells, whatever the zoom or scroll position.
  await page.evaluate(({ W, H }) => {
    const c = document.getElementById("mapcanvas");
    window.at = (type, x, y, init = {}) => {
      const b = c.getBoundingClientRect();
      const target = type === "mouseup" ? window : c;
      target.dispatchEvent(new MouseEvent(type, {
        bubbles: true, button: 0, clientX: b.left + (x * b.width) / W, clientY: b.top + (y * b.height) / H, ...init,
      }));
    };
    window.pixels = () => c.getContext("2d").getImageData(0, 0, c.width, c.height).data;
  }, { W, H });
}
const readMap = (page) => page.evaluate(() => JSON.parse(localStorage.getItem("rpgatlas_project")).maps[0]);
const tool = (page, name) => page.evaluate((n) => {
  const b = [...document.querySelectorAll("button")].find((x) => (x.title || x.getAttribute("aria-label") || "").startsWith(n));
  if (!b) throw new Error("no tool button " + n);
  b.click();
}, name);

test("one eraser stroke takes only the top tile off each cell, however the mouse wobbles", async ({ page }) => {
  await boot(page);
  await tool(page, "Eraser");
  await page.evaluate(() => {
    at("mousemove", 2.5, 2.5); at("mousedown", 2.5, 2.5);
    for (let i = 0; i < 8; i++) at("mousemove", 2.4 + (i % 3) * 0.1, 2.5);
    at("mousemove", 3.5, 2.5); at("mousemove", 2.5, 2.5); // and back over it
    at("mouseup", 2.5, 2.5);
  });
  await expect.poll(async () => (await readMap(page)).layers.decor2[2 * W + 2]).toBe(0);
  const m = await readMap(page);
  for (const x of [2, 3]) {
    expect(m.layers.decor2[2 * W + x]).toBe(0);
    expect(m.layers.decor[2 * W + x], "the layer below survives").toBe(17);
    expect(m.layers.ground[2 * W + x], "the ground survives").toBe(1);
  }
});

test("a quick drag paints every tile it crosses", async ({ page }) => {
  await boot(page);
  await tool(page, "Eraser");
  await page.evaluate(() => {
    at("mousemove", 1.5, 8.5); at("mousedown", 1.5, 8.5);
    at("mousemove", 11.5, 8.5); // one jump, as a fast mouse reports it
    at("mouseup", 11.5, 8.5);
  });
  await expect.poll(async () => (await readMap(page)).layers.decor2.slice(8 * W, 9 * W).join(""))
    .toBe("18" + "0".repeat(11) + "1818");
});

test("painting and hovering redraw exactly what a full redraw would", async ({ page }) => {
  await boot(page);
  const result = await page.evaluate(async (W) => {
    const c = document.getElementById("mapcanvas");
    const scroll = document.getElementById("mapscroll");
    const out = [];
    for (const wheel of [0, 120, 120, 120, -120, -120, -120, -120, -120]) {
      if (wheel) scroll.dispatchEvent(new WheelEvent("wheel", { deltaY: wheel, ctrlKey: true, bubbles: true, cancelable: true }));
      at("mousemove", 2.5, 5.5);
      at("mousedown", 2.5, 5.5);
      at("mousemove", 5.5, 4.5); at("mousemove", 9.5, 7.5); at("mousemove", 9.5, 1.5);
      const partial = pixels().slice();
      at("mouseup", 9.5, 1.5); // ends the stroke with a full redraw
      const full = pixels();
      let diff = 0;
      const size = c.width / W, strong = {}; // clearly different pixels in each map cell
      for (let i = 0; i < full.length; i += 4) {
        const d = Math.max(...[0, 1, 2, 3].map((k) => Math.abs(full[i + k] - partial[i + k])));
        if (!d) continue;
        diff++;
        if (d <= 40) continue;
        const x = (i / 4) % c.width, y = Math.floor(i / 4 / c.width);
        const cell = Math.floor(x / size) + "," + Math.floor(y / size);
        strong[cell] = (strong[cell] || 0) + 1;
      }
      out.push({ width: c.width, size, share: (diff * 4) / full.length, strong: Math.max(0, ...Object.values(strong)) });
    }
    return out;
  }, W);
  expect(new Set(result.map((r) => r.width)).size, "several zoom levels were covered").toBeGreaterThan(3);
  for (const r of result) {
    // Zoomed out, a screen pixel can land exactly between two tile pixels and
    // the browser may round either way: a few scattered pixels. A leftover
    // hover box is at least one whole side of a cell, a missing layer far more.
    const zoomedOut = r.width < W * 48;
    expect(r.strong, "canvas width " + r.width).toBeLessThan(zoomedOut ? r.size / 2 : 1);
    expect(r.share, "canvas width " + r.width).toBeLessThan(0.005);
  }
});
