/* RPGAtlas — tests-e2e/add-command.spec.mjs
   The Add Command window: groups, search, favorites, the keyboard, own buttons, and
   the commands that came with it, in the editor and in a game.
   GPL-3.0-or-later (see LICENSE). */

import { test, expect } from "@playwright/test";
import { atlasQuestJson } from "./fixtures/atlas-quest.mjs";

async function openEvent(page, commands = []) {
  const p = JSON.parse(atlasQuestJson());
  const map = p.maps.find((m) => m.id === p.system.startMapId), event = map.events[0];
  event.name = "Speaker";
  event.pages = [{ ...event.pages[0], commands }];
  map.events = [event];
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
const add = (page) => page.locator(".event-modal").getByRole("button", { name: "+ Add", exact: true }).click();
const pick = (page) => page.locator(".pick-modal");
const search = (page) => page.locator(".cmd-search");
const names = (page) => page.locator(".cmd-card .cmd-name").allTextContents();
const rows = (page) => page.locator(".event-modal .cmdrow");

test("typing finds a command, Enter adds it, and Enter in its window says OK", async ({ page }) => {
  await openEvent(page);
  await add(page);
  await expect(search(page)).toBeFocused();
  await search(page).pressSequentially("fadeout");
  expect((await names(page))[0]).toBe("Fade-Out Screen");
  await expect(page.locator(".cmd-card.sel .cmd-name")).toHaveText("Fade-Out Screen");
  await page.keyboard.press("Enter");
  await expect(pick(page)).toHaveCount(0);
  await expect(page.locator(".cmd-modal .modal-title")).toHaveText("Fade-Out Screen");
  await expect(rows(page)).toHaveCount(1); // not added before OK
  await page.keyboard.press("Enter");
  await expect(rows(page).first()).toContainText("Fade-Out Screen (0.5s)");

  // A command with nothing to set goes straight into the list.
  await add(page);
  await search(page).pressSequentially("press any key");
  await page.keyboard.press("Enter");
  await expect(rows(page).nth(1)).toContainText("Wait for OK Button");
});

test("words of everyday life, of RPG Maker and with a slip find it too", async ({ page }) => {
  await openEvent(page);
  await add(page);
  for (const [typed, name] of [["teleport", "Transfer Player"], ["letterbox", "Cinema Bars"], ["give money", "Change Gold"], ["comment", "Note"], ["wether", "Change Weather"], ["control variables", "Control Variable"]]) {
    await search(page).fill(typed);
    expect((await names(page))[0], typed).toBe(name);
  }
  await search(page).fill("zzzzqq");
  await expect(page.locator(".cmd-none")).toContainText("No command is called that");
  // Esc empties the box first, then closes the window.
  await search(page).press("Escape");
  await expect(search(page)).toHaveValue("");
  expect((await names(page)).length).toBeGreaterThan(100);
  await search(page).press("Escape");
  await expect(pick(page)).toHaveCount(0);
  await expect(page.locator(".event-modal")).toBeVisible();
});

test("groups, arrow keys, favorites and the last used ones", async ({ page }) => {
  await openEvent(page);
  await add(page);
  await page.locator('.cmd-tab[data-group="sound"]').click();
  expect((await names(page))[0]).toBe("Play Sound");
  await expect(search(page)).toBeFocused();
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("ArrowRight");
  await expect(page.locator(".cmd-card.sel .cmd-name")).toHaveText("Change Music");
  await page.locator(".cmd-card", { hasText: "Change Music" }).getByRole("button", { name: "Favorite: Change Music" }).click();
  await page.locator(".cmd-card", { hasText: "Change Music" }).locator(".cmd-go").click();
  await page.locator(".cmd-modal").getByRole("button", { name: "OK", exact: true }).click();

  await page.reload();
  await expect(page.locator("#save-ind")).toBeVisible({ timeout: 20_000 });
  expect(JSON.parse(await page.evaluate(() => localStorage.getItem("rpgatlas.addCommand")))).toEqual({ favorites: ["music"], recent: ["music"] });
});

test("an own button can be made, used, changed and deleted", async ({ page }) => {
  await openEvent(page);
  await add(page);
  await page.locator('.cmd-tab[data-group="mine"]').click();
  await page.locator(".cmdaddnew").click();
  const box = page.locator(".cmd-modal");
  await box.locator("input[type=text]").fill("Confetti");
  await box.locator("textarea").fill("game.addGold(1)");
  await box.getByRole("button", { name: "Save", exact: true }).click();
  await search(page).fill("confetti");
  await page.locator(".cmd-card").getByRole("button", { name: "Edit: Confetti" }).click();
  await box.locator("input[type=text]").fill("Party");
  await box.getByRole("button", { name: "Save", exact: true }).click();
  await pick(page).getByRole("button", { name: "Party", exact: true }).first().click();
  await box.getByRole("button", { name: "OK", exact: true }).click();
  await expect(rows(page).first()).toContainText("game.addGold(1)");
  await add(page);
  await page.locator('.cmd-tab[data-group="mine"]').click();
  await page.locator(".cmd-card").getByRole("button", { name: "Edit: Party" }).click();
  await box.getByRole("button", { name: "Delete", exact: true }).click();
  await page.locator(".modal").last().getByRole("button", { name: "OK", exact: true }).click();
  await expect(page.locator(".cmd-card")).toHaveCount(0);
});

test("every command opens its window, and OK keeps what make() gave it", async ({ page }) => {
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  await openEvent(page);
  // Clicked from inside the page: there are more than a hundred of them.
  const stuck = await page.evaluate(() => {
    const open = () => [...document.querySelectorAll(".event-modal button")].find((b) => b.textContent === "+ Add").click();
    open();
    const names = [...document.querySelectorAll(".cmd-card .cmd-go")].map((b) => b.getAttribute("aria-label")), wrong = [];
    [...document.querySelectorAll(".pick-modal .modal-btns button")].at(-1).click();
    for (const name of names) {
      open();
      [...document.querySelectorAll(".cmd-card .cmd-go")].find((b) => b.getAttribute("aria-label") === name).click();
      const box = document.querySelector(".cmd-modal");
      if (box) box.querySelector(".modal-btns .primary").click();
      if (document.querySelector(".cmd-modal, .pick-modal")) { wrong.push(name); break; }
    }
    return names.length > 100 ? wrong : ["only " + names.length];
  });
  expect(stuck).toEqual([]);
  expect(errors).toEqual([]);
  await expect(rows(page).filter({ hasText: /^◆ \w+[a-z][A-Z]\w+$/ })).toHaveCount(0); // none reads as its code name
});
