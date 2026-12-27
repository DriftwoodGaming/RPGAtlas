/* RPGAtlas — tests-e2e/fixtures/fake-game.mjs
   A game in the ?fakehost test host's pretend folder, and a playtest window that
   reads that folder the way the real one does. GPL-3.0-or-later (see LICENSE). */

import { expect } from "@playwright/test";

export async function newGame(page, name) {
  await page.goto("/index.html?fakehost");
  await page.goto("/index.html?fakehost");
  await page.evaluate(() => window.__ATLAS_TEST_HOST__.setNextDirectory("/Games"));
  await page.locator(".pm-bigbtn", { hasText: "New Project" }).click();
  await page.locator(".pm-form .pm-input").fill(name);
  await page.locator(".pm-template", { hasText: "Empty map" }).click();
  await page.locator(".pm-btn", { hasText: "Choose folder…" }).click();
  await page.locator(".pm-btn", { hasText: "Make my game" }).click();
  await expect(page.locator("#save-ind")).toBeVisible();
  return "/Games/" + name;
}

/** The person comes back to the editor's window. */
export const comeBack = (page) => page.evaluate(() => window.dispatchEvent(new Event("focus")));

/** The playtest window has no editor in it: only the game's folder to read from. */
export async function playtest(page, address = "/play.html") {
  const game = await page.context().newPage();
  await game.addInitScript(() => {
    const read = (what) => JSON.parse(localStorage.getItem("atlas.fakehost." + what) || "{}");
    window.__ATLAS_TEST_HOST__ = {
      assetIndexRead: async (r) => read("assetindex")[r] || "[]",
      assetRead: async (r, rel, hash) => {
        const data = rel ? ((read("assetfiles")[r] || {})[rel] || {}).data : (read("assetcache")[r] || {})[hash];
        return data ? { data, mime: "image/png" } : null;
      },
    };
  });
  await game.goto(address);
  return game;
}
