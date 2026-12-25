/* RPGAtlas — tests-e2e/above-layers-3d.spec.mjs
   Added layers in the "above" slot used to show in the 3D view only over tiles
   of the core Overhead layer, and see-through ones hardly at all. These specs
   play a map in 3D and look at the pixels. GPL-3.0-or-later. */

import { test, expect } from "@playwright/test";
import { gotoWithAtlasQuest } from "./fixtures/atlas-quest.mjs";

test.use({ viewport: { width: 816, height: 624 } });

const GRASS = 1, ROOF = 5; // any two solid tiles that differ do

/** Start the game on map 1 with `sky` as its overhead layers; returns the picture. */
async function shot(page, sky, hd2d = {}) {
  await gotoWithAtlasQuest(page, "/play.html?hd2d=1", {
    installClock: true, rngSeed: 0x5eed,
    transformProject: (p) => {
      const m = p.maps[0], n = m.width * m.height;
      const core = (id, role) => ({ id, name: role, type: "core", role });
      // a band of roof from above the hero's head to below the feet
      const band = Array.from({ length: n }, (_, i) => {
        const x = i % m.width, y = Math.floor(i / m.width);
        return Math.abs(y - p.system.startY) < 3 && Math.abs(x - p.system.startX) < 4 ? sky.tile : 0;
      });
      Object.assign(m.hd2d, { ambient: 1, lights: false }, hd2d);
      // Plain grass and nobody about: nothing moves, so it does not matter which
      // moment a slow machine captures.
      m.events = [];
      for (const role of ["ground", "decor", "decor2"]) m.layers[role] = Array(n).fill(role === "ground" ? GRASS : 0);
      m.layers.over = sky.core ? band : Array(n).fill(0);
      m.layersAdv = [core(1, "ground"), core(2, "decor"), core(3, "decor2"), core(4, "over")];
      if (sky.opacity) m.layersAdv.push({ id: 5, name: "Sky", type: "tile", slot: "above", opacity: sky.opacity, data: band });
      return p;
    },
  });
  await expect(page.getByText("New Game", { exact: true })).toBeVisible({ timeout: 15_000 });
  await page.clock.runFor(50);
  await page.getByText("New Game", { exact: true }).click();
  await page.clock.runFor(700);
  await expect(page.locator(".titlewin")).toHaveCount(0);
  await page.clock.runFor(500);
  return (await page.locator("#stage").screenshot()).toString("base64");
}

/** How many pixels differ between two pictures, and by how much at most. */
const compare = (page, a, b) => page.evaluate(async (both) => {
  const [p, q] = await Promise.all(both.map(async (s) => {
    const img = await createImageBitmap(await (await fetch("data:image/png;base64," + s)).blob());
    const g = new OffscreenCanvas(img.width, img.height).getContext("2d");
    g.drawImage(img, 0, 0);
    return g.getImageData(0, 0, img.width, img.height).data;
  }));
  let pixels = 0, most = 0;
  for (let i = 0; i < p.length; i += 4) {
    const d = Math.max(...[0, 1, 2].map((k) => Math.abs(p[i + k] - q[i + k])));
    if (d) pixels++;
    most = Math.max(most, d);
  }
  return { pixels, most };
}, [a, b]);


test("a solid added layer above the hero looks like the core Overhead layer", async ({ page }) => {
  const none = await shot(page, { tile: 0 });
  const core = await shot(page, { tile: ROOF, core: true });
  const added = await shot(page, { tile: ROOF, opacity: 1 });
  expect((await compare(page, core, none)).pixels, "the core layer shows").toBeGreaterThan(20_000);
  expect(await compare(page, added, core)).toEqual({ pixels: 0, most: 0 });
});

for (const opacity of [0.1, 0.3]) {
  test(`a layer at ${opacity * 100}% shows as a light veil, with no shadow`, async ({ page }) => {
    const hd2d = { shadows: 1 };
    const none = await shot(page, { tile: 0 }, hd2d);
    const veil = await compare(page, await shot(page, { tile: ROOF, opacity }, hd2d), none);
    expect(veil.pixels, "the layer shows").toBeGreaterThan(20_000);
    // A veil can move a colour by its own strength at most. A shadow under it, or the
    // outline of a hero hidden behind something, would change it by far more.
    expect(veil.most).toBeLessThanOrEqual(Math.ceil(opacity * 255) + 1);
  });
}
