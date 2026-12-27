/* RPGAtlas — tests-e2e/map-edge.spec.mjs
   "Past the edge of the map" (map.hd2d.edge): the sky as always, plain black, or
   a camera that never shows it. Plays a small bright meadow in 3D and looks at
   the pixels, then sets the choice in both editor windows. GPL-3.0-or-later. */

import { test, expect } from "@playwright/test";
import { gotoWithAtlasQuest } from "./fixtures/atlas-quest.mjs";

const SKY = [255, 0, 255], BLACK = [0, 0, 0];

/** Start the game on a bare 20 x 15 meadow with a magenta sky. */
async function play(page, edge, at = [10, 7]) {
  await gotoWithAtlasQuest(page, "/play.html", {
    transformProject: (p) => {
      const W = 20, H = 15, n = W * H, m = p.maps[0], flat = () => Array(n).fill(0);
      Object.assign(m, {
        width: W, height: H, events: [], lights: [], encounters: { troops: [], rate: 0 },
        layers: { ground: Array(n).fill(1), decor: flat(), decor2: flat(), over: flat() },
        shadows: flat(), passOv: flat(), heights: flat(), regions: flat(),
        // The fog itself starts far away: only the sky has its color.
        hd2d: { enabled: true, tilt: 50, ambient: 1, lights: false, fog: { color: "#ff00ff", near: 90000, far: 99000 }, ...(edge ? { edge } : {}) },
      });
      delete m.layersAdv; delete m.zones; delete m.build; delete m.loop;
      p.system.startMapId = m.id;
      [p.system.startX, p.system.startY] = at;
      return p;
    },
  });
  await page.getByText("New Game", { exact: true }).click();
  await page.waitForFunction(() => window.Atlas.atlas.scene === "map" && window.Atlas.atlas.player);
  await expect(page.locator(".titlewin")).toHaveCount(0);
  await page.waitForTimeout(1200); // the fade from the title
}

/** How much of the picture has exactly this color, from 0 to 1. */
async function share(page, color) {
  const png = (await page.locator("#stage").screenshot()).toString("base64");
  return page.evaluate(async ([src, c]) => {
    const img = await createImageBitmap(await (await fetch("data:image/png;base64," + src)).blob());
    const g = new OffscreenCanvas(img.width, img.height).getContext("2d");
    g.drawImage(img, 0, 0);
    const d = g.getImageData(0, 0, img.width, img.height).data;
    let hit = 0;
    for (let i = 0; i < d.length; i += 4) if (c.every((v, k) => Math.abs(d[i + k] - v) < 3)) hit++;
    return hit / (d.length / 4);
  }, [png, color]);
}

test("the sky shows past the edge unless the map says otherwise", async ({ page }) => {
  await play(page, "");
  expect(await share(page, SKY)).toBeGreaterThan(0.08);
});

test("plain black takes the place of the sky", async ({ page }) => {
  await play(page, "black");
  expect(await share(page, SKY)).toBe(0);
  expect(await share(page, BLACK)).toBeGreaterThan(0.08);
});

for (const at of [[0, 0], [19, 14]]) {
  test(`"never show it" fills the picture with the map, with the hero at ${at}`, async ({ page }) => {
    await play(page, "fill", at);
    expect(await share(page, SKY)).toBe(0);
    expect(await share(page, BLACK)).toBeLessThan(0.002); // the hero's own outline at most
  });
}

test("a click walks to the tile under it when the map fills the picture", async ({ page }) => {
  await play(page, "fill", [16, 3]);
  const box = await page.locator("#stage").boundingBox();
  await page.mouse.click(box.x + box.width - 6, box.y + 6);
  await expect.poll(() => page.evaluate(() => [window.Atlas.atlas.player.x, window.Atlas.atlas.player.y])).toEqual([19, 0]);
});

test.describe("in the editor", () => {
  test.use({ storageState: { cookies: [], origins: [] }, viewport: { width: 1400, height: 860 } });

  test("the Light tab and Map Properties set the same choice", async ({ page }) => {
    const edge = () => page.evaluate(() => JSON.parse(localStorage.getItem("rpgatlas_project")).maps[0].hd2d.edge);
    await page.goto("/play.html");
    await page.waitForFunction(() => window.DataDefaults && window.Assets);
    await page.evaluate(() => localStorage.setItem("rpgatlas_project", JSON.stringify(window.DataDefaults.newProject())));
    await page.goto("/index.html");
    await expect(page.locator("#save-ind")).toBeVisible({ timeout: 20_000 });
    await page.click("[data-task=light]");
    const choice = page.locator("#panel-settings label", { hasText: "Past the edge of the map" }).locator("select");
    await choice.selectOption({ label: "Never show it" });
    await expect.poll(edge).toBe("fill");
    // A mood changes the light, never the camera.
    await page.click("[data-mood=night]");
    await expect(page.locator("[data-mood=night]")).toHaveClass(/sel/);
    await expect.poll(edge).toBe("fill");

    await page.click("[data-task=ground]");
    const open = async () => {
      await page.getByRole("button", { name: "Map Properties…" }).first().click();
      const box = page.locator(".modal").last();
      await box.getByText("HD-2D", { exact: true }).click();
      return { box, pick: box.locator("label", { hasText: "Past the edge of the map" }).locator("select") };
    };
    let { box, pick } = await open();
    await expect(pick).toHaveValue("fill");
    await box.getByRole("button", { name: "OK", exact: true }).click();
    await expect(page.locator(".modal")).toHaveCount(0);
    expect(await edge()).toBe("fill"); // OK without a change keeps it
    ({ box, pick } = await open());
    await pick.selectOption("");
    await box.getByRole("button", { name: "OK", exact: true }).click();
    await expect.poll(edge).toBeUndefined();
  });
});
