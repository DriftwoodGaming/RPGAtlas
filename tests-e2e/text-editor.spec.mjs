/* RPGAtlas — tests-e2e/text-editor.spec.mjs
   Tools ▸ Edit Game Text: finding a line, changing it, and where it ends up.
   GPL-3.0-or-later (see LICENSE). */

import { test, expect } from "@playwright/test";

test.use({ storageState: { cookies: [], origins: [] }, viewport: { width: 1400, height: 860 } });

function world() {
  const D = window.DataDefaults, p = D.newProject(), m = p.maps[0];
  const say = (name, text) => ({ t: "text", name, face: "", text });
  const event = (id, name, commands) => { const pg = D.newPage(); pg.commands = commands; return { id, name, x: 3 + id, y: 5, pages: [pg] }; };
  p.dialogues = [{ id: 1, name: "Evening", startNodeId: 1, speakers: [], topics: [], nodes: [{ id: 1, kind: "line", speakerId: 0, portrait: "", voice: "", text: "Good day.", key: "", nextId: 0 }] }];
  m.name = "Market";
  m.events = [
    event(1, "Baker", [say("Ann", "Fresh bread today, {name}!"), say("Ann", "Mind the step."),
      { t: "choices", options: ["One loaf", "Nothing"], branches: [[say("Ann", "Here you are.")], []] },
      { t: "script", code: `deed("You bought bread from Ann.", 3);` }]),
    event(2, "Door", [say("Ann", "Mind the step.")]),
  ];
  return p;
}
async function open(page, game = world) {
  await page.goto("/play.html");
  await page.waitForFunction(() => window.DataDefaults);
  await page.evaluate((src) => localStorage.setItem("rpgatlas_project", JSON.stringify((0, eval)("(" + src + ")")())), game.toString());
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

const top = (page) => page.locator("#modal-root > .overlay").last();
const row = (page, text) => page.locator(".gt-row").filter({ has: page.locator("textarea") }).nth(text);
const texts = (page) => page.locator(".gt-list .gt-line textarea").evaluateAll((all) => all.map((x) => x.value));
const market = (page) => page.locator('.gt-nav button[data-section="map1"]').click();

test("an event opens on top, at its line, and closing it leads back to the same place", async ({ page }) => {
  await open(page);
  await page.locator(".gt-search").fill("the step");
  await expect(page.locator(".gt-row")).toHaveCount(2);
  await page.locator(".gt-row").first().evaluate((el) => { el.__same = true; });
  await page.getByRole("button", { name: "Open event" }).first().click();
  await expect(page.locator(".event-modal .event-name-input")).toHaveValue("Baker");
  await expect(page.locator(".event-modal .cmdrow.sel")).toContainText("Mind the step.");
  await expect(page.locator(".gt-modal")).toBeVisible();
  // Change the line in there.
  await page.locator(".event-modal .event-inspector textarea").first().fill("Mind the steps!");
  await page.locator(".event-footer button.primary").click();
  await expect(page.locator(".event-modal")).toHaveCount(0);
  const first = page.locator(".gt-row").first();
  await expect(first.locator("textarea")).toHaveValue("Mind the steps!");
  await expect(page.locator(".gt-search")).toHaveValue("the step");
  await expect(page.locator(".gt-row")).toHaveCount(2);
  expect(await first.evaluate((el) => !!el.__same)).toBe(true); // the same list, not a new one
  // Its Undo also takes back what was done in there, and typing still works.
  await page.locator(".gt-foot").getByRole("button", { name: "Undo" }).click();
  await expect(first.locator("textarea")).toHaveValue("Mind the step.");
  await first.locator(".gt-same input").uncheck();
  await first.locator("textarea").fill("Careful.");
  await expect.poll(async () => (await commands(page, 0))[1].text).toBe("Careful.");
});

test("dialogues and the Database open on top too", async ({ page }) => {
  await open(page);
  await page.locator('.gt-nav button[data-section="actors"]').click();
  await page.getByRole("button", { name: "Open in Database" }).first().click();
  await expect(page.locator(".db-modal")).toBeVisible();
  await page.locator(".db-modal .modal-btns button").click();
  await expect(top(page).locator(".gt-modal")).toBeVisible();
  await expect(page.locator('.gt-nav button.sel')).toHaveAttribute("data-section", "actors");
  await page.locator('.gt-nav button[data-section^="dialogue"]').click();
  await page.getByRole("button", { name: "Open dialogue" }).first().click();
  await page.locator(".dialogue-modal .dialogue-inspector textarea").fill("Good evening.");
  await page.locator(".dialogue-modal > .modal-btns button").click();
  await expect(top(page).locator(".gt-modal")).toBeVisible();
  await expect(page.locator(".gt-row textarea").first()).toHaveValue("Good evening.");
});

test("lines are added above and below, and removed after asking; Undo takes each step back", async ({ page }) => {
  await open(page);
  await market(page);
  await row(page, 1).evaluate((el) => { el.__same = true; });
  await row(page, 0).getByRole("button", { name: "Add a line below." }).click();
  await expect(page.locator(".gt-row textarea").nth(1)).toBeFocused();
  await page.keyboard.type("Still warm.");
  await row(page, 0).getByRole("button", { name: "Add a line above." }).click();
  await page.keyboard.type("Good day!");
  const now = ["Good day!", "Fresh bread today, {name}!", "Still warm.", "Mind the step.", "Here you are.", "Mind the step."];
  expect(await texts(page)).toEqual(now);
  expect(await row(page, 3).evaluate((el) => !!el.__same)).toBe(true); // only the new rows were made
  await expect.poll(async () => (await commands(page, 0)).filter((c) => c.t === "text").map((c) => c.name + ": " + c.text))
    .toEqual(now.slice(0, 4).map((x) => "Ann: " + x));

  const trash = row(page, 1).getByRole("button", { name: "Remove the line." });
  await expect(trash).toHaveAttribute("title", "Remove the line.");
  await trash.click();
  await expect(top(page)).toContainText("Are you sure you want to remove this dialogue line from the event?");
  await expect(top(page)).toContainText("Fresh bread today");
  await page.getByRole("button", { name: "No, keep this line." }).click();
  expect(await texts(page)).toEqual(now);
  await trash.click();
  await page.getByRole("button", { name: "Yes, remove this line." }).click();
  expect(await texts(page)).toEqual(now.filter((x) => !x.startsWith("Fresh")));
  await expect.poll(async () => (await commands(page, 0))[1].text).toBe("Still warm.");

  const undo = page.locator(".gt-foot").getByRole("button", { name: "Undo" }), redo = page.locator(".gt-foot").getByRole("button", { name: "Redo" });
  await undo.click();
  expect(await texts(page)).toEqual(now);
  await redo.click();
  expect((await texts(page)).length).toBe(5);
  for (let i = 0; i < 5; i++) await undo.click(); // the removal, two texts, two lines
  expect(await texts(page)).toEqual(["Fresh bread today, {name}!", "Mind the step.", "Here you are.", "Mind the step."]);
  await undo.click();
  await expect(page.locator(".gt-said")).toContainText("There is no text change to undo.");
});

test("Ctrl+Enter writes on, and another person can say the line", async ({ page }) => {
  await open(page);
  await market(page);
  await row(page, 0).locator("textarea").focus();
  await page.keyboard.press("Control+Enter");
  await page.keyboard.type("Who is there?");
  await row(page, 1).locator(".gt-name").click();
  await page.locator(".menu-drop .menu-item", { hasText: "Someone else…" }).click();
  await page.locator(".gt-ask input").fill("Bo");
  await page.keyboard.press("Enter");
  await expect(row(page, 1).locator(".gt-name")).toHaveText("Bo");
  await expect.poll(async () => (await commands(page, 0)).slice(0, 2).map((c) => c.name)).toEqual(["Ann", "Bo"]);
  await page.getByRole("checkbox", { name: "Only what I changed" }).check();
  await expect(page.locator(".gt-row")).toHaveCount(1);
  await page.locator(".gt-foot button.primary").click();
  await expect(page.locator(".gt-modal")).toHaveCount(0);
});

test("opens again where it was", async ({ page }) => {
  await open(page);
  await page.locator('.gt-nav button[data-section="skills"]').click();
  await page.locator(".gt-list").evaluate((el) => { el.scrollTop = 1500; });
  const title = () => page.locator(".gt-list").evaluate((el) => [...el.querySelectorAll(".gt-part")].find((x) => x.getBoundingClientRect().bottom > el.getBoundingClientRect().top + 1).textContent);
  const was = await title();
  await page.locator(".gt-foot button.primary").click();
  await page.locator("#menus .menu-label", { hasText: "Tools" }).dispatchEvent("mousedown");
  await page.locator(".menu-drop .menu-item", { hasText: "Edit Game Text" }).click();
  await expect(page.locator(".gt-nav button.sel")).toHaveAttribute("data-section", "skills");
  expect(await title()).toBe(was);
});

test("the list does not move while another window is open", async ({ page }) => {
  await open(page);
  await page.locator('.gt-nav button[data-section="skills"]').click();
  const at = () => page.locator(".gt-list").evaluate((el) => Math.round(el.scrollTop));
  await page.locator(".gt-list").evaluate((el) => { el.scrollTop = 2500; });
  const was = await at();
  expect(was).toBeGreaterThan(2000);
  // A button that can be seen, so that the test itself scrolls nothing.
  await page.locator(".gt-list").evaluate((el) => {
    const box = el.getBoundingClientRect();
    [...el.querySelectorAll(".gt-block button")].find((b) => b.getBoundingClientRect().top > box.top + 200).click();
  });
  await expect(page.locator(".db-modal")).toBeVisible();
  await page.locator(".db-modal .modal-btns button").click();
  await expect(top(page).locator(".gt-modal")).toBeVisible();
  expect(await at()).toBe(was);
});

// ---- Undo never takes a box away ----
const undoButton = (page) => page.locator(".gt-foot").getByRole("button", { name: "Undo" });
const boxes = (page) => page.locator(".gt-list textarea").evaluateAll((all) => all.map((x) => x.value));
const stepOver = (page) => page.waitForTimeout(950); // a step of undo closes after 800 ms
/** Two maps that say the same, and things with a name, a description and words in a script. */
function twins() {
  const D = window.DataDefaults, p = D.newProject(), old = p.maps[0];
  const event = (id, name, commands) => { const pg = D.newPage(); pg.commands = commands; return { id, name, x: 3 + id, y: 5, pages: [pg] }; };
  const said = () => [{ t: "text", name: "Ann", face: "", text: "Numbers don't lie, my friend." },
    { t: "choices", options: ["Count again", "Leave"], branches: [[], []] }, { t: "script", code: 'deed("You counted the coins.", 3);' }];
  p.maps = [1, 2].map((id) => ({ ...structuredClone(old), id, name: id === 1 ? "Market" : "Harbor", events: [event(1, "Banker", said())] }));
  p.items = [{ ...p.items[0], id: 1, name: "Lucky coin", desc: "Always lands on its edge." }, { ...p.items[0], id: 2, name: "Coin purse", desc: "It jingles." }];
  return p;
}
const openTwins = (page) => open(page, twins);

test("Undo leaves both boxes of a line that is said twice, also when they are empty", async ({ page }) => {
  await openTwins(page);
  for (const [find, words] of [["don't lie", "Numbers don't lie, my friend."], ["Count again", "Count again"], ["counted the", "You counted the coins."]]) {
    await page.locator(".gt-search").fill(find);
    const rows = page.locator(".gt-row"), first = rows.first();
    await expect(rows).toHaveCount(2);
    await expect(first.locator("textarea")).toHaveValue(words);
    await first.locator(".gt-same input").check();
    await first.locator("textarea").fill("");
    await stepOver(page);
    await first.locator(".gt-same input").uncheck();
    await first.getByRole("button", { name: "Put back" }).click();
    await stepOver(page);
    expect(await boxes(page)).toEqual([words, ""]);
    await undoButton(page).click();
    expect(await boxes(page)).toEqual(["", ""]);
    await undoButton(page).click();
    expect(await boxes(page)).toEqual([words, words]);
    await expect(first.locator(".gt-same input")).not.toBeChecked(); // as it was left
    await page.locator(".gt-foot").getByRole("button", { name: "Redo" }).click();
    expect(await boxes(page)).toEqual(["", ""]);
    await undoButton(page).click();
    await expect.poll(async () => JSON.stringify(await page.evaluate(() => JSON.parse(localStorage.getItem("rpgatlas_project")).maps)).split(words).length).toBe(3);
  }
});

test("Undo keeps the boxes, their order and their place when they no longer fit the search", async ({ page }) => {
  await openTwins(page);
  await page.locator(".gt-search").fill("coin");
  await expect(page.locator(".gt-nav button.sel")).toContainText("Everything found");
  const before = await boxes(page), list = page.locator(".gt-list textarea");
  expect(before.length).toBeGreaterThan(3);
  const at = before.indexOf("Lucky coin");
  await list.nth(at).fill("Lucky stone");
  await stepOver(page);
  await list.nth(at + 1).fill("Worthless.");
  await stepOver(page);
  await undoButton(page).click();
  expect(await boxes(page)).toEqual(before.map((x, i) => (i === at ? "Lucky stone" : x)));
  // Another part of the game: worked out again.
  await page.locator('.gt-nav button[data-section="items"]').click();
  expect(await boxes(page)).toEqual(["Coin purse"]);
});

test("two different texts that were emptied stay apart", async ({ page }) => {
  await openTwins(page);
  await page.locator('.gt-nav button[data-section="items"]').click();
  const list = page.locator(".gt-list textarea");
  const was = await boxes(page);
  await list.nth(1).fill("");
  await stepOver(page);
  await list.nth(3).fill("");
  await stepOver(page);
  await list.nth(0).fill("Coin");
  await stepOver(page);
  await undoButton(page).click();
  expect(await boxes(page)).toEqual([was[0], "", was[2], ""]);
  await list.nth(1).fill("Shiny.");
  expect(await boxes(page)).toEqual([was[0], "Shiny.", was[2], ""]);
  // Emptied here: still listed, until the window closes.
  await page.locator('.gt-nav button[data-section="places"]').click();
  await page.locator('.gt-nav button[data-section="items"]').click();
  expect(await boxes(page)).toEqual([was[0], "Shiny.", was[2], ""]);
});

test("a person whose name was emptied or shared keeps a box after Undo", async ({ page }) => {
  await openTwins(page);
  await page.locator('.gt-nav button[data-section="people"]').click();
  const name = page.locator(".gt-list textarea").first();
  await expect(name).toHaveValue("Ann");
  await name.fill("");
  await stepOver(page);
  await name.fill("Mary");
  await stepOver(page);
  await undoButton(page).click();
  await expect(name).toHaveValue("");
  await name.fill("Ruth");
  await expect.poll(async () => (await commands(page, 0))[0].name).toBe("Ruth");
  await undoButton(page).click();
  await undoButton(page).click();
  await expect(name).toHaveValue("Ann");
  await expect.poll(async () => (await commands(page, 0))[0].name).toBe("Ann");
});
