/* RPGAtlas — tests-e2e/editor-themes.spec.mjs
   View ▸ Theme, and the shortcut buttons at the top right of Atlas Studio.
   GPL-3.0-or-later (see LICENSE). */

import { test, expect } from "@playwright/test";
import { newGame } from "./fixtures/fake-game.mjs";

test.use({ storageState: { cookies: [], origins: [] }, viewport: { width: 1500, height: 860 } });

const pick = async (page, menu, item) => {
  await page.locator("#menus .menu-label", { hasText: menu }).dispatchEvent("mousedown");
  await page.locator(".menu-drop .menu-item", { hasText: item }).click();
};
const barColor = (page) => page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue("--bar").trim());

test("a theme is tried on, taken back, kept, and there before the editor starts", async ({ page }) => {
  const problems = [];
  page.on("pageerror", (e) => problems.push(e.message));
  await page.goto("/index.html");
  await expect(page.locator("#save-ind")).toBeVisible();
  const html = page.locator("html"), usual = await barColor(page);
  await expect(html).not.toHaveAttribute("data-theme", /./);

  await pick(page, "View", "Theme…");
  await expect(page.locator(".theme-card")).toHaveCount(15);
  await page.click("[data-theme-id=daylight]");
  await expect(html).toHaveAttribute("data-theme", "daylight");
  await expect(page.locator("[data-theme-id=daylight]")).toHaveAttribute("aria-pressed", "true");
  await page.locator(".theme-modal .modal-btns button", { hasText: "Cancel" }).click();
  await expect(html).not.toHaveAttribute("data-theme", /./);
  expect(await barColor(page)).toBe(usual);

  await pick(page, "View", "Theme…");
  await page.click("[data-theme-id=custom]");
  await page.locator("[data-color=base]").fill("#f0fff0");
  await page.locator(".theme-modal .modal-btns button", { hasText: "OK" }).click();
  await expect(html).toHaveAttribute("data-theme", "custom");
  expect(await barColor(page)).toBe("#f0fff0");

  expect(problems).toEqual([]);
  // Without the editor's own code, only the little script in index.html can have done it.
  await page.route(/\.(ts|js|mjs)(\?.*)?$/, (route) => route.abort());
  await page.goto("/index.html");
  expect(await barColor(page)).toBe("#f0fff0");
  expect(await html.evaluate((e) => e.style.colorScheme)).toBe("light");
  problems.length = 0; // half a page complains, as it should
  await page.unroute(/\.(ts|js|mjs)(\?.*)?$/);
  await page.goto("/index.html");
  await expect(page.locator("#save-ind")).toBeVisible();
  expect(await barColor(page)).toBe("#f0fff0");
  expect(problems).toEqual([]);
});

test("Import, Resources and Plugins sit left of Database and open their windows", async ({ page }) => {
  const root = await newGame(page, "Shortcuts");
  const right = page.locator(".bar-group").last().locator("button");
  await expect(right).toHaveText(["Import", "Resources", "Plugins", "Database", "Live", "Play"]);
  for (const button of await right.all()) await expect(button.locator("svg")).toHaveCount(1);
  await right.nth(1).click();
  await expect(page.locator(".modal-title", { hasText: "Resource Manager" })).toBeVisible();
  await page.locator(".modal .modal-btns button", { hasText: "Close" }).click();
  await right.nth(2).click();
  await expect(page.locator(".modal-title", { hasText: "Plugin Manager" })).toBeVisible();
  await page.locator(".modal .modal-btns button", { hasText: "Close" }).click();
  await right.nth(0).click();
  await expect.poll(() => page.evaluate(() => window.__ATLAS_TEST_HOST__.revealed)).toBe(root);
});

for (const locale of ["en", "de", "ru"]) test(`the top bar always fits, and gives up words only when it must (${locale})`, async ({ page }) => {
  // How wide the words are depends on the computer's fonts, so this asks the bar itself.
  const bar = () => page.locator("#toolbar").evaluate((e) => {
    const steps = ["snug", "tight", "tighter", "tiny"], on = steps.filter((c) => e.classList.contains(c));
    const fits = e.scrollWidth <= e.clientWidth, last = on.at(-1);
    let needed = true;
    if (last) { e.classList.remove(last); needed = e.scrollWidth > e.clientWidth; e.classList.add(last); }
    return { fits, needed };
  });
  const good = { fits: true, needed: true };
  await page.addInitScript((v) => localStorage.setItem("rpgatlas_editor_locale", v), locale);
  await page.goto("/index.html");
  await expect(page.locator("#save-ind")).toBeVisible();
  for (const font of ["", "Verdana, 'DejaVu Sans', sans-serif"]) {
    await page.setViewportSize({ width: 1280, height: 760 }); // the desktop app's own size
    if (font) await page.addStyleTag({ content: `#toolbar, #toolbar * { font-family: ${font} !important; }` });
    else if (locale === "en" && process.platform === "win32") for (const word of await page.locator(".bar-btn.wide-only span").all()) await expect(word).toBeVisible();
    for (const width of [1270, 1060, 880, 1500]) {
      await page.setViewportSize({ width, height: 760 });
      await expect.poll(bar, `${locale} ${font} at ${width}`).toEqual(good);
    }
    await page.setViewportSize({ width: 2100, height: 760 });
    await expect(page.locator(".bar-btn.wide-only span").first()).toBeVisible();
  }
});

test("the Character Generator leads the Generators menu, in both layouts", async ({ page }) => {
  for (const layout of ["studio", "classic"]) {
    await page.goto("/index.html");
    await page.evaluate((v) => localStorage.setItem("rpgatlas_editor_ui", v), layout);
    await page.reload();
    await expect(page.locator("#save-ind")).toBeVisible();
    await page.locator("#menus .menu-label", { hasText: "Generators" }).dispatchEvent("mousedown");
    await expect(page.locator(".menu-drop .menu-item").first()).toContainText("Character Generator");
    await expect(page.locator(".menu-drop .menu-item").nth(1)).toContainText("Generator Hub");
    await page.locator("#menus .menu-label", { hasText: "Tools" }).dispatchEvent("mousedown");
    await expect(page.locator(".menu-drop .menu-item", { hasText: "Character Generator" })).toHaveCount(0);
  }
});
