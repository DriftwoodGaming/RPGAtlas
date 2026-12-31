/* RPGAtlas — tests-e2e/updates.spec.mjs
   The offer of a newer RPGAtlas when a game is started or opened, turning that
   off and on, and updating, with the ?fakehost test host's pretend GitHub.
   src-tauri/src/update.rs has its own tests. GPL-3.0-or-later (see LICENSE). */

import { test, expect } from "@playwright/test";
import { newGame } from "./fixtures/fake-game.mjs";

test.use({ storageState: { cookies: [], origins: [] }, viewport: { width: 1280, height: 800 } });

const NOTES = "Big news.\n\n## Which file do I download?\nThe big one.\n\n## What's new\n- **Dragons** can fly\n";
/** What GitHub will say, from the next page on (once: pages keep notes in it). */
const github = (page, says) => page.addInitScript((v) => {
  if (!localStorage.getItem("atlas.fakehost.update")) localStorage.setItem("atlas.fakehost.update", v);
}, JSON.stringify(says));
const told = (page) => page.evaluate(() => JSON.parse(localStorage.getItem("atlas.fakehost.update") || "{}"));
const win = (page) => page.locator(".update-modal");
const button = (page, name) => win(page).getByRole("button", { name, exact: true });
/** Open the newest game in the list again, as after a restart. */
async function reopen(page) {
  await page.goto("/index.html?fakehost");
  await page.locator(".pm-overlay").getByText("Quest One").first().click();
  await expect(page.locator("#save-ind")).toBeVisible();
}
async function fromHelp(page) {
  await page.locator("#menus .menu-label", { hasText: "Help" }).dispatchEvent("mousedown");
  await page.locator(".menu-drop .menu-item", { hasText: "Check for Updates" }).click();
}

test("a new version is offered for new and existing games, until the box is unticked", async ({ page }) => {
  await github(page, { latest: "2.14.0", notes: NOTES });
  await newGame(page, "Quest One");
  await expect(win(page)).toContainText("RPGAtlas 2.14.0 is out. You have 2.13.0.");
  await expect(win(page).locator(".update-notes")).toHaveText("Big news.What's newDragons can fly");
  const box = win(page).getByLabel("Automatically check for updates");
  await expect(box).toBeChecked();
  await expect(button(page, "Keep This Version")).toBeFocused();
  await button(page, "Keep This Version").click();
  await expect(win(page)).toHaveCount(0);
  expect((await told(page)).installed).toBeUndefined();

  await reopen(page);
  await box.uncheck();
  await page.keyboard.press("Escape");
  await expect(win(page)).toHaveCount(0);

  const checks = (await told(page)).checks;
  await reopen(page);
  await page.waitForTimeout(800);
  await expect(win(page)).toHaveCount(0);
  expect((await told(page)).checks).toBe(checks); // GitHub was not even asked

  await fromHelp(page); // still works by hand, and is where it can be turned on again
  await expect(win(page)).toContainText("2.14.0 is out");
  await expect(box).not.toBeChecked();
  await box.check();
  await button(page, "Keep This Version").click();
  await reopen(page);
  await expect(win(page)).toContainText("2.14.0 is out");
});

test("Update Now saves the game, can be stopped, and restarts into the same game", async ({ page }) => {
  await github(page, { latest: "2.14.0", slow: true });
  const root = await newGame(page, "Quest One");
  await button(page, "Update Now").click();
  await expect(win(page)).toContainText("Fetching RPGAtlas 2.14.0");
  await page.keyboard.press("Escape"); // no leaving halfway
  await button(page, "Stop").click();
  await expect(button(page, "Keep This Version")).toBeVisible();
  expect((await told(page)).installed).toBeUndefined();

  await page.evaluate(() => localStorage.setItem("atlas.fakehost.update", JSON.stringify({ latest: "2.14.0" })));
  await button(page, "Update Now").click();
  await expect(win(page)).toContainText("Starting the new version");
  expect((await told(page)).installed).toEqual({ game: root });
});

test("trouble is explained, and being offline or up to date bothers nobody", async ({ page }) => {
  await github(page, { fail: "OFFLINE" });
  await newGame(page, "Quest One");
  await page.waitForTimeout(500);
  await expect(win(page)).toHaveCount(0);
  await fromHelp(page);
  await expect(win(page)).toContainText("could not reach GitHub");

  const now = (v) => page.evaluate((s) => localStorage.setItem("atlas.fakehost.update", s), JSON.stringify(v));
  await now({});
  await button(page, "Try Again").click();
  await expect(win(page)).toContainText("You have the newest version, RPGAtlas 2.13.0.");
  await button(page, "Close").click();

  await now({ latest: "2.14.0", installFails: "FOLDER" });
  await fromHelp(page);
  await button(page, "Update Now").click();
  await expect(win(page)).toContainText("may not change files in the folder it is in");
  await button(page, "Download Page").click();
  expect((await told(page)).page).toBe(true);
  await button(page, "Keep This Version").click();
  await expect(win(page)).toHaveCount(0);
});
