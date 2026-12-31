/* RPGAtlas — tests-e2e/show-text.spec.mjs
   The message window and the Show Text dialog: auto-shrink in play, the Dim
   backdrop, the text-code buttons, and a preview that is the game's own window.
   GPL-3.0-or-later (see LICENSE). */

import { test, expect } from "@playwright/test";
import { atlasQuestJson, gotoWithAtlasQuest } from "./fixtures/atlas-quest.mjs";

const TWO = "Last night, for the first time,\nthe lighthouse went dark.";
const FIT = { shrinkWidth: true, shrinkHeight: true };

/** Start the game with these messages waiting. */
async function play(page, texts) {
  await gotoWithAtlasQuest(page, "/play.html", { transformProject(p) {
    p.commonEvents = [{ id: 1, name: "Say", trigger: "parallel", switchId: 0, commands: [
      { t: "if", cond: { kind: "switch", id: 951, val: false }, else: [], then: [
        ...texts.map((c) => ({ t: "text", ...c })), { t: "switch", id: 951, val: true }] }] }];
    return p;
  } });
  await page.getByText("New Game", { exact: true }).click();
}
const boxOf = (el) => ({ w: el.offsetWidth, h: el.offsetHeight, left: el.offsetLeft, right: el.offsetParent.clientWidth - el.offsetLeft - el.offsetWidth });

test("a message shrinks to its words, has its final size from the first letter, and an older one stays big", async ({ page }) => {
  // Measured by the page itself while the letters come: a slow machine may ask only after the last one.
  await page.addInitScript((box) => {
    const boxOf = new Function("return " + box)();
    const watch = new MutationObserver(() => {
      const win = document.querySelector(".msgwin"), n = win?.querySelector(".msg-text")?.textContent.length;
      if (!n) return;
      window.__firstLetters = { n, box: boxOf(win) };
      watch.disconnect();
    });
    watch.observe(document, { childList: true, subtree: true, characterData: true });
  }, boxOf.toString());
  await play(page, [{ text: TWO, ...FIT }, { text: TWO }, { text: "Hi", name: "Old Fisherman Bartholomew", ...FIT }]);
  const win = page.locator(".msgwin");
  await expect(win).toBeVisible();
  const { n, box: first } = await (await page.waitForFunction(() => window.__firstLetters)).jsonValue();
  expect(n).toBeLessThan(TWO.length);
  await expect(win).toHaveClass(/msg-done/);
  expect(await win.evaluate(boxOf)).toEqual(first);
  expect(first.w).toBeLessThan(400);
  expect(first.h).toBeLessThan(100);
  expect(Math.abs(first.left - first.right)).toBeLessThanOrEqual(1); // centred

  await page.locator("#stage").click({ position: { x: 20, y: 20 } }); // anywhere will do
  await expect(win).not.toHaveClass(/msg-fit-w/);
  const big = await win.evaluate(boxOf);
  expect(big).toEqual({ w: 792, h: 152, left: 12, right: 12 });
  await expect(win).toHaveClass(/msg-done/);
  await win.click();

  await expect(win).toHaveClass(/msg-fit-w/);
  const [name, box] = await win.evaluate((el) => [el.querySelector(".msg-name").offsetWidth, el.offsetWidth]);
  expect(box).toBeGreaterThan(name); // a long name still fits over a short line
});

test("Dim stays dark to the bottom edge", async ({ page }) => {
  await play(page, [{ text: TWO, background: 1, position: 1 }]);
  const alphas = await page.locator(".msgwin").evaluate((el) =>
    [...getComputedStyle(el).backgroundImage.matchAll(/rgba\([^)]*, ([\d.]+)\)/g)].map((m) => Number(m[1])));
  expect(Math.max(...alphas)).toBeGreaterThan(0.8);
  expect(Math.min(...alphas)).toBeGreaterThan(0.6);
});

test("a question stays on the screen while the player picks an answer, and only then", async ({ page }) => {
  const ask = { text: "Do you want an apple?", name: "Pip", ...FIT };
  const pick = { t: "choices", options: ["Yes", "No"], branches: [[], []] };
  await gotoWithAtlasQuest(page, "/play.html", { transformProject(p) {
    p.commonEvents = [{ id: 1, name: "Ask", trigger: "parallel", switchId: 0, commands: [
      { t: "if", cond: { kind: "switch", id: 951, val: false }, else: [], then: [
        { t: "text", ...ask }, pick, { t: "text", text: "Much later.", ...FIT }, { t: "wait", frames: 60 }, pick,
        { t: "switch", id: 951, val: true }] }] }];
    return p;
  } });
  await page.getByText("New Game", { exact: true }).click();
  const message = page.locator(".msgwin"), choices = page.locator(".choicewin");
  await expect(message).toHaveClass(/msg-done/);
  await page.keyboard.press("Enter");
  await expect(choices).toBeVisible();
  // The whole question, name and all: no arrow, no second window.
  await expect(message).toHaveCount(1);
  await expect(message).toContainText("Do you want an apple?");
  await expect(message).toContainText("Pip");
  await expect(message).not.toHaveClass(/msg-done/);
  // The mouse goes through it to the answers.
  await choices.getByText("No", { exact: true }).click();
  await expect(choices).toHaveCount(0);
  await expect(message).toContainText("Much later.");
  await expect(message).toHaveClass(/msg-done/);
  await page.keyboard.press("Enter");
  // After a pause it is not that message's question any more.
  await expect(choices).toBeVisible();
  await expect(message).toHaveCount(0);
});

/** The editor with one event that says `commands`, opened, on its first command. */
async function openEvent(page, commands, change = () => {}) {
  const p = JSON.parse(atlasQuestJson());
  const map = p.maps.find((m) => m.id === p.system.startMapId), event = map.events[0];
  event.name = "Speaker";
  event.pages = [{ ...event.pages[0], commands }];
  map.events = [event];
  change(p);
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
  await page.locator(".search-bar input").fill("e");
  await page.locator(".search-bar button", { hasText: "Search" }).click();
  await page.locator(".search-row", { hasText: "Speaker" }).first().click(); // the event's name
  await expect(page.locator(".event-modal")).toBeVisible();
}
const dialog = (page) => page.locator(".showtext-modal");
const select = (ta, start, end) => ta.evaluate((el, [a, b]) => { el.focus(); el.setSelectionRange(a, b); }, [start, end]);

test("a new Show Text has both shrink options on; an older one keeps its size until asked", async ({ page }) => {
  await openEvent(page, [{ t: "text", name: "", face: "", text: TWO }]);
  await page.locator(".event-modal .cmdrow").first().dblclick();
  const box = dialog(page);
  const width = box.getByLabel("Auto-shrink width"), height = box.getByLabel("Auto-shrink height");
  await expect(width).not.toBeChecked();
  await expect(height).not.toBeChecked();
  const shown = box.locator(".msgprev-view .msgwin");
  await expect.poll(() => shown.evaluate((el) => [el.offsetWidth, el.offsetHeight])).toEqual([792, 152]);
  await height.check();
  await expect.poll(() => shown.evaluate((el) => [el.offsetWidth, el.offsetHeight])).toEqual([792, 87]);
  await box.getByRole("button", { name: "Cancel" }).click();

  await page.locator(".event-modal").getByRole("button", { name: "+ Add" }).click();
  await page.locator(".pick-modal").getByRole("button", { name: "Show Text", exact: true }).click();
  await expect(width).toBeChecked();
  await expect(height).toBeChecked();
});

test("buttons put the codes in, undo takes them out, and the preview is the game's window", async ({ page }) => {
  await openEvent(page, [{ t: "text", text: "The cave is dark.", name: "Rowan", ...FIT }]);
  await page.locator(".event-modal .cmdrow").first().dblclick();
  const box = dialog(page), ta = box.locator("textarea");
  const words = box.locator(".msgprev-view .msg-text");
  await expect(words).toHaveText("The cave is dark.");

  await select(ta, 4, 8);
  await box.getByRole("button", { name: "Bold" }).click();
  await expect(ta).toHaveValue("The [b]cave[/b] is dark.");
  await expect(words.locator('span[style*="font-weight"]')).toHaveText("cave");
  await box.getByRole("button", { name: "Color the selected words" }).click();
  await box.getByRole("button", { name: "Color 2", exact: true }).click();
  await expect(ta).toHaveValue("The [b]\\c[2]cave\\c[0][/b] is dark.");
  await expect(words.locator('span[style*="color"]')).toHaveText("cave");
  await page.keyboard.press("Control+z");
  await page.keyboard.press("Control+z");
  await expect(ta).toHaveValue("The cave is dark.");

  await select(ta, 17, 17);
  await box.getByRole("button", { name: "Put an icon in the text" }).click();
  await page.locator(".icon-choice").nth(12).click();
  await expect(ta).toHaveValue("The cave is dark.\\i[12]");
  await expect(words.locator(".msg-icon")).toHaveCount(1);
  await box.getByRole("button", { name: "Names, numbers, gold" }).click();
  await box.getByRole("button", { name: "Insert: Gold" }).click();
  await expect(words.locator(".msg-gold")).toHaveCount(1);
  await expect(box.locator(".msgprev-view .msg-name")).toHaveText("Rowan");

  // The same window in the game measures the same.
  const preview = await box.locator(".msgprev-view .msgwin").evaluate((el) => [el.offsetWidth, el.offsetHeight]);
  await box.getByRole("button", { name: "OK", exact: true }).click();
  await page.locator(".event-modal").getByRole("button", { name: "OK", exact: true }).click();
  const read = () => page.evaluate(() => {
    const p = JSON.parse(localStorage.getItem("rpgatlas_project"));
    return p.maps.find((m) => m.id === p.system.startMapId).events[0].pages[0].commands[0];
  });
  await expect.poll(async () => (await read()).text).toBe("The cave is dark.\\i[12]\\$");
  const made = await read();
  expect(made).toMatchObject(FIT);
  await play(page, [made]);
  expect(await page.locator(".msgwin").evaluate((el) => [el.offsetWidth, el.offsetHeight])).toEqual(preview);
});

test("Play types the message out with its pauses, then the finished picture comes back", async ({ page }) => {
  await openEvent(page, [{ t: "text", text: "One\\! two", ...FIT }]);
  await page.locator(".event-modal .cmdrow").first().dblclick();
  const box = dialog(page), words = box.locator(".msgprev-view .msg-text");
  await expect(words).toHaveText("One two");
  await box.getByRole("button", { name: "▶ Play" }).click();
  await expect(words).toHaveText("One");
  await box.locator(".msgprev-view").click(); // the \! wait
  await expect(words).toHaveText("One two");
  await box.locator(".msgprev-view").click();
  await expect(box.locator(".msgprev-view .msg-done")).toHaveCount(1);
});

test("with the text-code plugin off, the preview shows what players would see, and one click turns it on", async ({ page }) => {
  await openEvent(page, [{ t: "text", text: "[b]Hey[/b]", ...FIT }], (p) => {
    p.plugins.find((pl) => pl.key === "Atlas_TextCodes").on = false;
  });
  await page.locator(".event-modal .cmdrow").first().dblclick();
  const box = dialog(page), words = box.locator(".msgprev-view .msg-text");
  await expect(words).toHaveText("[b]Hey[/b]");
  await expect(box.getByRole("button", { name: "Bold" })).toHaveCount(0);
  await box.getByRole("button", { name: "Turn on the Atlas Text Codes plugin" }).click();
  await expect(words).toHaveText("Hey");
  await expect(box.getByRole("button", { name: "Bold" })).toBeVisible();
});

test("letters make a sound while they appear: steady, silent where asked, and off when the player says so", async ({ page }) => {
  const long = "The wood has woken up, and every night it creeps closer to the village and its people.";
  await gotoWithAtlasQuest(page, "/play.html", { transformProject(p) {
    p.system.textSound = { se: "talk", pitch: 100, vary: 0, vol: 50 };
    p.commonEvents = [{ id: 1, name: "Say", trigger: "parallel", switchId: 0, commands: [{ t: "if", cond: { kind: "switch", id: 951, val: false }, else: [], then: [
      { t: "text", text: long }, { t: "text", text: long, voice: "off" }, { t: "text", text: "\\>" + long }, { t: "text", text: long, voice: "talk_deep", voicePitch: 150 }, { t: "text", text: long }, { t: "switch", id: 951, val: true }] }] }];
    return p;
  } });
  await page.evaluate(() => { window.heard = []; const play = window.Sfx.playAt; window.Sfx.playAt = (name, pan, vol, rate) => { if (/^talk/.test(name)) window.heard.push([name, vol, rate]); return play(name, pan, vol, rate); }; });
  // Both the switch and how it is set are in the player's Options.
  await page.getByText("Options", { exact: true }).click();
  await expect(page.locator(".optionswin")).toContainText("Text Sounds");
  await page.keyboard.press("Escape");
  await page.getByText("New Game", { exact: true }).click();
  const win = page.locator(".msgwin");
  const next = async () => {
    await expect(win).toHaveClass(/msg-done/);
    const heard = await page.evaluate(() => window.heard.splice(0));
    await win.click();
    return heard;
  };
  const first = await next();
  expect(first.length).toBeGreaterThan(6);
  expect(first.length).toBeLessThan(long.length / 5); // a beat, not a sound per letter
  expect(first[0]).toEqual(["talk", 0.5, 1]);
  expect(await next()).toEqual([]);       // "Silent"
  expect(await next()).toEqual([]);       // text that appears at once
  expect((await next())[0]).toEqual(["talk_deep", 0.5, 1.5]);
  // Skipped: the rest of the letters come without a sound.
  await expect(win).toBeVisible();
  await win.click();
  await expect(win).toHaveClass(/msg-done/);
  const cut = (await page.evaluate(() => window.heard.length));
  await page.waitForTimeout(300);
  expect(await page.evaluate(() => window.heard.length)).toBe(cut);
});

test("a message has its own text sound, and forgets it when it is like the game again", async ({ page }) => {
  await openEvent(page, [{ t: "text", text: "Hello there", ...FIT }], (p) => { p.system.textSound = { se: "talk", pitch: 100, vary: 12, vol: 60 }; });
  const read = () => page.evaluate(() => {
    const p = JSON.parse(localStorage.getItem("rpgatlas_project"));
    const c = p.maps.find((m) => m.id === p.system.startMapId).events[0].pages[0].commands[0];
    return [c.voice, c.voicePitch, c.voiceVary];
  });
  const box = dialog(page), voice = box.locator(".showtext-voice"), pitch = voice.locator("input[type=range]").first();
  const edit = async (change) => {
    await page.locator(".event-modal .cmdrow").first().dblclick();
    await change();
    await box.getByRole("button", { name: "OK", exact: true }).click();
    await page.locator(".event-modal").getByRole("button", { name: /^(OK|Apply)$/ }).last().waitFor();
  };
  await edit(async () => {
    await expect(pitch).toHaveValue("100"); // the game's own, until it is moved
    await pitch.fill("140");
    await expect(voice.getByRole("button", { name: "Like the game" })).toBeVisible();
  });
  await edit(async () => {
    await expect(pitch).toHaveValue("140");
    await voice.getByRole("button", { name: "Like the game" }).click();
    await expect(pitch).toHaveValue("100");
    await voice.locator("select").selectOption("off");
    await expect(voice.locator("input[type=range]")).toHaveCount(0);
  });
  await page.locator(".event-modal").getByRole("button", { name: "OK", exact: true }).click();
  await expect.poll(read).toEqual(["off", undefined, undefined]);
});
