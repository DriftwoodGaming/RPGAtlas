/* RPGAtlas — tests-e2e/text-editor.spec.mjs
   Tools ▸ Edit Game Text: finding a line, changing it, and where it ends up.
   GPL-3.0-or-later (see LICENSE). */

import { test, expect } from "@playwright/test";

test.use({ storageState: { cookies: [], origins: [] }, viewport: { width: 1400, height: 860 } });

function world() {
  const D = window.DataDefaults, p = D.newProject(), m = p.maps[0];
  const say = (name, text) => ({ t: "text", name, face: "", text });
  const event = (id, name, commands) => { const pg = D.newPage(); pg.commands = commands; return { id, name, x: 3 + id, y: 5, pages: [pg] }; };
  m.name = "Market";
  m.events = [
    event(1, "Baker", [say("Ann", "Fresh bread today, {name}!"), say("Ann", "Mind the step."),
      { t: "choices", options: ["One loaf", "Nothing"], branches: [[say("Ann", "Here you are.")], []] },
      { t: "script", code: `deed("You bought bread from Ann.", 3);` }]),
    event(2, "Door", [say("Ann", "Mind the step.")]),
  ];
  return p;
}
async function open(page) {
  await page.goto("/play.html");
  await page.waitForFunction(() => window.DataDefaults);
  await page.evaluate((src) => localStorage.setItem("rpgatlas_project", JSON.stringify((0, eval)("(" + src + ")")())), world.toString());
  await page.goto("/index.html");
  await expect(page.locator("#save-ind")).toBeVisible({ timeout: 20_000 });
  await page.locator("#menus .menu-label", { hasText: "Tools" }).dispatchEvent("mousedown");
  await page.locator(".menu-drop .menu-item", { hasText: "Edit Game Text" }).click();
  await expect(page.locator(".gt-modal")).toBeVisible();
}
const commands = (page, event) => page.evaluate((i) => JSON.parse(localStorage.getItem("rpgatlas_project")).maps[0].events[i].pages[0].commands, event);

test("a line can be found, changed and put back, and its copies change with it", async ({ page }) => {
  await open(page);
  await page.locator(".gt-search").fill("mind the");
  const rows = page.locator(".gt-row");
  await expect(rows).toHaveCount(2);
  await rows.first().evaluate((el) => { el.__same = true; });
  const first = rows.first().locator("textarea"), second = rows.nth(1).locator("textarea");
  await first.fill("Watch your feet.");
  await expect(second).toHaveValue("Watch your feet.");
  expect(await rows.first().evaluate((el) => !!el.__same)).toBe(true); // typing rebuilds nothing
  await expect.poll(async () => (await commands(page, 1))[0].text).toBe("Watch your feet.");

  await rows.first().locator(".gt-same input").uncheck();
  await rows.first().getByRole("button", { name: "Put back" }).click();
  await expect(first).toHaveValue("Mind the step.");
  await expect(second).toHaveValue("Watch your feet.");
});

test("a copy that was given its own words keeps them", async ({ page }) => {
  await open(page);
  await page.locator(".gt-search").fill("mind the");
  const rows = page.locator(".gt-row");
  await rows.first().locator(".gt-same input").uncheck();
  await rows.first().locator("textarea").fill("Mind my cat.");
  await rows.nth(1).locator("textarea").fill("Wipe your feet.");
  await expect(rows.first().locator("textarea")).toHaveValue("Mind my cat.");
  await expect.poll(async () => (await commands(page, 1))[0].text).toBe("Wipe your feet.");
  expect((await commands(page, 0))[1].text).toBe("Mind my cat.");
});

test("words in scripts change without their code, and a lost fill-in is pointed out", async ({ page }) => {
  await open(page);
  await page.locator(".gt-nav button", { hasText: "Market" }).first().click();
  const line = page.locator(".gt-row").first();
  await line.locator("textarea").fill("Fresh bread!");
  await expect(line.locator(".gt-warn")).toContainText("{name}");
  await page.locator(".gt-row").last().scrollIntoViewIfNeeded();
  await page.locator(".gt-search").fill("You bought");
  await expect(page.locator(".gt-row")).toHaveCount(1);
  await page.locator(".gt-row textarea").fill("You said \"hi\".");
  await expect.poll(async () => (await commands(page, 0))[3].code).toBe(`deed("You said \\"hi\\".", 3);`);
});

test("Replace All renames someone everywhere in one step that Undo takes back", async ({ page }) => {
  await open(page);
  await page.locator(".gt-search").fill("Ann");
  await page.getByRole("checkbox", { name: "Whole words" }).check();
  await page.getByRole("textbox", { name: "Replace with…" }).fill("Mary");
  await page.getByRole("button", { name: "Replace All" }).click();
  await expect(page.locator(".gt-said")).toContainText("Texts changed: 2");
  await expect.poll(async () => (await commands(page, 0)).map((c) => c.name || c.code).filter(Boolean))
    .toEqual(["Mary", "Mary", `deed("You bought bread from Mary.", 3);`]);
  await page.getByRole("button", { name: "Undo", exact: true }).last().click();
  await expect.poll(async () => (await commands(page, 0))[0].name).toBe("Ann");
});

test("Open event goes to where a line is said", async ({ page }) => {
  await open(page);
  await page.locator(".gt-search").fill("bread today");
  await expect(page.locator(".gt-row")).toHaveCount(1);
  await page.getByRole("button", { name: "Open event" }).click();
  await expect(page.locator(".gt-modal")).toHaveCount(0);
  await expect(page.locator(".event-modal .event-name-input")).toHaveValue("Baker");
});
