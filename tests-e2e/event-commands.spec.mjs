/* RPGAtlas — tests-e2e/event-commands.spec.mjs
   The event editor's command list: where + Add puts a new command, and the
   plain names in the pick lists. GPL-3.0-or-later (see LICENSE). */

import { test, expect } from "@playwright/test";
import { atlasQuestJson } from "./fixtures/atlas-quest.mjs";

const say = (text) => ({ t: "text", name: "", face: "", text });

/** The editor with one event that runs `commands`, opened. */
async function openEvent(page, commands) {
  const p = JSON.parse(atlasQuestJson());
  const map = p.maps.find((m) => m.id === p.system.startMapId), event = map.events[0];
  event.name = "Speaker";
  event.pages = [{ ...event.pages[0], commands }];
  map.events = [event];
  // The editor saves its own project when a page unloads, so seed before boot.
  await page.addInitScript((json) => {
    if (sessionStorage.getItem("seeded")) return;
    sessionStorage.setItem("seeded", "1");
    localStorage.setItem("rpgatlas_project", json);
  }, JSON.stringify(p));
  await page.goto("/index.html");
  await expect(page.locator("#save-ind")).toBeVisible({ timeout: 20_000 });
  await page.locator("#menus .menu-label", { hasText: "Tools" }).dispatchEvent("mousedown");
  await page.locator(".menu-drop .menu-item", { hasText: "Event Searcher" }).click();
  await page.locator(".search-kind").selectOption("name");
  await page.locator(".search-bar input").fill("Speaker");
  await page.locator(".search-bar button", { hasText: "Search" }).click();
  await page.locator(".search-row", { hasText: "Speaker" }).first().click();
  await expect(page.locator(".event-modal")).toBeVisible();
}

const rows = (page) => page.locator(".event-modal .cmdrow");
const row = (page, text) => rows(page).filter({ hasText: text }).first();
const addButton = (page) => page.locator(".event-modal").getByRole("button", { name: "+ Add", exact: true });

/** In the command picker: choose `name`, fill the first text box, press OK. */
async function choose(page, name, text) {
  await page.locator(".pick-modal").getByRole("button", { name, exact: true }).click();
  const box = page.locator(".modal").last();
  if (text != null) await box.locator("textarea").first().fill(text);
  await box.getByRole("button", { name: "OK", exact: true }).click();
  await expect(page.locator(".pick-modal")).toHaveCount(0);
}
async function add(page, name, text) {
  await addButton(page).click();
  await choose(page, name, text);
}
/** The list's rows, shortened to the words the tests use. */
const list = async (page) => (await rows(page).allTextContents()).map((s) => {
  const known = s.match(/Add command|Choices|When \[\w+\]|Msg\w+/);
  return known ? known[0] : s;
});

test("pressing + Add again and again keeps the commands in order", async ({ page }) => {
  await openEvent(page, []);
  await add(page, "Show Text", "MsgA");
  await add(page, "Show Choices");
  await add(page, "Show Text", "MsgB");
  const all = await list(page);
  expect(all[0]).toBe("MsgA");
  expect(all[1]).toBe("Choices");
  // Below the whole Show Choices, branches and all.
  expect(all.slice(-2)).toEqual(["MsgB", "Add command"]);

  // One undo takes back one + Add.
  await page.locator(".event-modal .cmdlist").press("Control+z");
  await expect(row(page, "MsgB")).toHaveCount(0);
  await expect(row(page, "Choices")).toBeVisible();
});

test("+ Add goes below the selected command or block, and into the slot that was clicked", async ({ page }) => {
  const choices = { t: "choices", options: ["Yes", "No"], branches: [[say("MsgYes")], []] };
  await openEvent(page, [say("MsgA"), say("MsgB"), say("MsgC"), choices]);

  await row(page, "MsgA").click();
  await add(page, "Show Text", "MsgNext");
  expect((await list(page)).slice(0, 4)).toEqual(["MsgA", "MsgNext", "MsgB", "MsgC"]);

  // A block picked from the bottom up still gets it below its last command.
  await row(page, "MsgC").click();
  await row(page, "MsgB").click({ modifiers: ["Shift"] });
  await add(page, "Show Text", "MsgBlock");
  expect((await list(page)).slice(2, 5)).toEqual(["MsgB", "MsgC", "MsgBlock"]);

  // Right-click > Add… does the same.
  await row(page, "MsgA").click({ button: "right" });
  await page.locator(".menu-drop .menu-item", { hasText: "Add…" }).click();
  await choose(page, "Show Text", "MsgMenu");
  expect((await list(page)).slice(0, 3)).toEqual(["MsgA", "MsgMenu", "MsgNext"]);

  // Inside a branch: after its command, then in an empty branch's slot, twice.
  await row(page, "MsgYes").click();
  await add(page, "Show Text", "MsgYesTwo");
  const slot = rows(page).filter({ hasText: "Add command" }).nth(1);
  await slot.click();
  await add(page, "Show Text", "MsgNo");
  await add(page, "Show Text", "MsgNoTwo");
  // A double-click on a slot adds there too: here, the end of the first branch.
  await rows(page).filter({ hasText: "Add command" }).first().dblclick();
  await choose(page, "Show Text", "MsgYesEnd");
  expect((await list(page)).slice(6)).toEqual([
    "Choices",
    "When [Yes]", "MsgYes", "MsgYesTwo", "MsgYesEnd", "Add command",
    "When [No]", "MsgNo", "MsgNoTwo", "Add command",
    "Add command",
  ]);
});

test("pick lists name an item without its icon number", async ({ page }) => {
  await openEvent(page, []);
  await addButton(page).click();
  await page.locator(".pick-modal").getByRole("button", { name: /^(Gain\/Lose|Change) Items?$/ }).click();
  const names = (await page.locator(".cmd-modal option").allTextContents());
  expect(names).toContain("1: Potion");
  expect(names.filter((n) => /Icon \d/.test(n))).toEqual([]);
});
