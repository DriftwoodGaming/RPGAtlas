/* RPGAtlas — tests-e2e/name-input.spec.mjs
   Name Input takes a keyboard like any text field, a gamepad one key at a time,
   and any sign a player puts in a name. Real key presses, never fill().
   GPL-3.0-or-later (see LICENSE). */

import { test, expect } from "@playwright/test";
import { gotoWithAtlasQuest } from "./fixtures/atlas-quest.mjs";

/** A quiet map, with `commands` running as soon as the game begins. */
async function ask(page, commands, setup = () => {}) {
  page.errors = [];
  page.on("pageerror", (err) => page.errors.push(String(err)));
  await gotoWithAtlasQuest(page, "/play.html", { transformProject(p) {
    p.system.party = [1, 2];
    p.maps.forEach((m) => { m.encounters = []; m.events = []; });
    p.commonEvents = [{ id: 1, name: "Ask", trigger: "auto", switchId: 90, commands: [...commands, { t: "switch", id: 90, val: false }] }];
    setup(p);
    return p;
  } });
  await page.locator(".titlewin li, .titlemenu li, .listwin li").first().click();
  await expect.poll(() => page.evaluate(() => window.Atlas?.atlas.scene), { timeout: 10_000 }).toBe("map");
  await page.evaluate(() => { window.Atlas.game.state().switches[90] = true; });
}
const NAME = { t: "nameInput", actorId: 1, maxChars: 12 };
const heroName = (page) => page.evaluate(() => window.Atlas.game.state().party[0].name);
const field = (page) => page.locator(".name-field");
const press = (page, action) => page.evaluate((a) => window.__padTap(a), action);

test("typing spells the name, Backspace erases, Enter is done", async ({ page }) => {
  await ask(page, [NAME, { t: "text", text: "Hello \\n[1]!", shrinkWidth: true }]);
  await expect(field(page)).toBeFocused();
  await expect(field(page)).toHaveValue("Ardan");
  await expect(page.locator(".name-key.sel")).toHaveCount(0);
  for (let i = 0; i < 5; i++) await page.keyboard.press("Backspace");
  await expect(field(page)).toHaveValue("");
  // Every one of these is also a game key: Confirm, Cancel, walking, Dash, the map.
  await page.keyboard.type("zx WasdMfq", { delay: 5 });
  await expect(field(page)).toHaveValue("zx WasdMfq");
  await page.keyboard.press("Home");
  await page.keyboard.press("Delete");
  await page.keyboard.press("ArrowRight");
  await page.keyboard.type("é");
  await expect(field(page)).toHaveValue("xé WasdMfq");
  await expect(page.locator(".name-count")).toHaveText("10/12");
  // A click beside the field does not take the keyboard away.
  await page.mouse.click(8, 300);
  await page.keyboard.press("End");
  await page.keyboard.type("&<3");
  await expect(field(page)).toHaveValue("xé WasdMfq&<"); // full at 12
  await page.keyboard.press("Escape");
  await expect(field(page)).toHaveValue("Ardan");
  await page.keyboard.press("Control+A");
  await page.keyboard.type("[b]\\c[2]<i>");
  await page.keyboard.press("Enter");
  await expect(page.locator(".nameinputwin")).toHaveCount(0);
  expect(await heroName(page)).toBe("[b]\\c[2]<i>");
  await expect(page.locator(".msg-text")).toHaveText("Hello [b]\\c[2]<i>!");
  await expect(page.locator(".msg-text b, .msg-text i")).toHaveCount(0);
  expect(page.errors).toEqual([]);
});

test("the key that closed the message types nothing, and an empty name brings the old one back", async ({ page }) => {
  await ask(page, [{ t: "text", text: "Hi" }, NAME]);
  await expect(page.locator(".msgwin")).toHaveClass(/msg-done/);
  await page.keyboard.down("z");
  await expect(field(page)).toBeVisible();
  for (let i = 0; i < 4; i++) await page.keyboard.down("z"); // held, it repeats
  await expect(field(page)).toHaveValue("Ardan");
  await page.keyboard.up("z");
  await page.keyboard.press("z");
  await expect(field(page)).toHaveValue("Ardanz");
  await page.keyboard.press("Control+A");
  await page.keyboard.press("Backspace");
  await page.keyboard.press("Enter");
  await expect(field(page)).toHaveValue("Ardan");
  await page.keyboard.press("Enter");
  await expect(page.locator(".nameinputwin")).toHaveCount(0);
  expect(await heroName(page)).toBe("Ardan");
  expect(page.errors).toEqual([]);
});

test("a renamed hero comes back from a saved game with the name, also one outside the party", async ({ page }) => {
  await ask(page, [{ t: "changeName", actorId: 2, name: "Nia" }, { t: "party", op: "remove", actorId: 2 }, { t: "changeName", actorId: 3, name: "Oz" }, { t: "autosave" }]);
  const saved = () => page.evaluate(() => Object.values(localStorage).map((v) => { try { return JSON.parse(v).data?.heroNames; } catch { return null; } }).find(Boolean));
  await expect.poll(saved).toEqual({ 2: "Nia", 3: "Oz" });
  await page.reload();
  await page.locator(".listwin li", { hasText: "Continue" }).click();
  await page.locator(".savewin li:not(.disabled)").first().click();
  await expect.poll(() => page.evaluate(() => window.Atlas.game.state().heroNames)).toEqual({ 2: "Nia", 3: "Oz" });
  expect(page.errors).toEqual([]);
});

test("a gamepad still picks one key at a time, and turns the pages", async ({ page }) => {
  await page.addInitScript(() => {
    const pad = { index: 0, id: "Xbox", connected: true, axes: [0, 0, 0, 0], buttons: Array.from({ length: 16 }, () => ({ pressed: false, value: 0 })) };
    navigator.getGamepads = () => (window.__padOn ? [pad] : []);
    const frames = (n) => new Promise((done) => { const f = () => (n-- ? requestAnimationFrame(f) : done()); f(); });
    window.__padTap = async (b) => {
      window.__padOn = true;
      await frames(3);
      pad.buttons[b] = { pressed: true, value: 1 };
      await frames(4);
      pad.buttons[b] = { pressed: false, value: 0 };
      await frames(4);
    };
  });
  const [A, B, LB, RB, UP, DOWN, RIGHT] = [0, 1, 4, 5, 12, 13, 15];
  await ask(page, [{ t: "text", text: "Hi" }, { ...NAME, prompt: "Who is \\n[2]'s friend?" }]);
  await expect(page.locator(".msgwin")).toHaveClass(/msg-done/);
  await press(page, A);
  await expect(page.locator(".nameinputwin .win-title")).toHaveText("Who is Mira's friend?");
  const lit = page.locator(".name-key.sel");
  await expect(lit).toHaveText("A");
  await expect(page.locator(".nameinputwin .win-help")).toContainText("More letters");
  for (let i = 0; i < 5; i++) await press(page, B);
  await expect(field(page)).toHaveValue("");
  await press(page, RIGHT);
  await press(page, A); // B
  await press(page, RB);
  await expect(page.locator(".name-key.page.on")).toHaveText("ÀÉÑ");
  await expect(lit).toHaveText("Á");
  await press(page, A);
  await press(page, RB);
  await press(page, DOWN);
  await press(page, DOWN);
  await press(page, DOWN);
  await expect(lit).toHaveText("☆");
  await press(page, A);
  await press(page, LB);
  await expect(field(page)).toHaveValue("BÁ☆");
  // Typing in between puts the lit key out; the pad lights it again where it was.
  await page.keyboard.press("q");
  await expect(lit).toHaveCount(0);
  await press(page, UP);
  await expect(lit).toHaveCount(1);
  await press(page, DOWN);
  await press(page, DOWN);
  await press(page, RIGHT);
  await press(page, RIGHT);
  await expect(lit).toHaveText("✓ OK");
  await press(page, A);
  await expect.poll(() => heroName(page)).toBe("BÁ☆q");
  expect(page.errors).toEqual([]);
});

test("the window fits a small screen, in Japanese too, with the keys in reach of the mouse", async ({ page }) => {
  await ask(page, [NAME], (p) => { p.system.language = "ja"; });
  await expect(page.locator(".name-key.page")).toHaveText(["あ", "ア", "ABC", "ÀÉÑ", "&!★"]);
  const box = () => page.locator(".nameinputwin").evaluate((el) => [el.offsetWidth, el.offsetHeight]);
  const size = await box();
  await page.locator(".name-key", { hasText: /^ア$/ }).first().click();
  expect(await box()).toEqual(size);
  await page.keyboard.press("Control+A");
  for (const k of ["ミ", "ラ", "ー"]) await page.locator(".name-key", { hasText: new RegExp("^" + k + "$") }).click();
  await expect(field(page)).toHaveValue("ミラー");
  const stage = await page.locator("#stage").evaluate((el) => [el.offsetWidth, el.offsetHeight]);
  expect(size[0]).toBeLessThan(stage[0]);
  expect(size[1]).toBeLessThan(stage[1]);
  await page.locator(".name-ctrl .name-key").last().click();
  await expect.poll(() => heroName(page)).toBe("ミラー");
  expect(page.errors).toEqual([]);
});

test("a number can be typed, and the quick slot keys are digits here", async ({ page }) => {
  await ask(page, [{ t: "inputNumber", varId: 5, digits: 3 }]);
  const cells = async () => (await page.locator(".numcell").allTextContents()).join("");
  await expect(page.locator(".numinputwin")).toBeVisible();
  await page.keyboard.type("4217");
  expect(await cells()).toBe("217");
  await page.keyboard.press("Backspace");
  expect(await cells()).toBe("021");
  await page.keyboard.press("Enter");
  await expect.poll(() => page.evaluate(() => window.Atlas.game.state().vars[5])).toBe(21);
  expect(page.errors).toEqual([]);
});

test("the message on screen: bold ends, its color goes on", async ({ page }) => {
  await ask(page, [{ t: "text", text: "Hello I'm the [b]\\c[18]Renamer[/b] [u]slime[/u]\\c[0]. [s]no[/s]" }]);
  await expect(page.locator(".msgwin")).toHaveClass(/msg-done/);
  const looks = await page.locator(".msg-text").evaluate((el) => {
    const out = {};
    const walk = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    for (let n; (n = walk.nextNode()); ) if (n.nodeValue.trim()) { const s = getComputedStyle(n.parentElement); out[n.nodeValue.trim()] = [s.color, s.fontWeight, s.textDecorationLine]; }
    return out;
  });
  const green = "rgb(122, 208, 122)";
  expect(looks.Renamer).toEqual([green, "700", "none"]);
  expect(looks.slime).toEqual([green, "400", "underline"]);
  expect(looks.no[2]).toBe("line-through");
  expect(looks["."][0]).not.toBe(green);
  expect(page.errors).toEqual([]);
});
