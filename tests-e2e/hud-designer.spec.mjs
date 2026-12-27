/* RPGAtlas — tests-e2e/hud-designer.spec.mjs
   The HUD designer: boxes keep the cursor while you type, and ticking
   "Visible" on the minimap really shows it. GPL-3.0-or-later. */

import { test, expect } from "@playwright/test";

test.use({ storageState: { cookies: [], origins: [] }, viewport: { width: 1280, height: 860 } });

test("names can be typed, numbers stay in range and the minimap switches on", async ({ page }) => {
  await page.goto("/index.html");
  await expect(page.locator("#save-ind")).toBeVisible({ timeout: 30000 });
  await page.locator("#menus .menu-label", { hasText: "Tools" }).dispatchEvent("mousedown");
  await page.locator(".menu-drop .menu-item", { hasText: "Database" }).click();
  await page.locator(".modal button", { hasText: /^Visual UI/ }).first().click();
  await page.locator(".hud-open-designer").click();
  const designer = page.locator(".hud-designer-modal");
  const box = (label) => designer.locator(".hud-design-inspector .fld", { hasText: label }).locator("input, select").first();

  await designer.getByRole("button", { name: "+ Gauge" }).click();
  await box("Label").fill("");
  await box("Label").pressSequentially("Luna");
  await expect(box("Label")).toHaveValue("Luna");
  await expect(designer.locator(".hud-design-node.sel")).toContainText("Luna");
  await expect(designer.locator(".hud-design-node.sel .hud-design-bar i")).toHaveCount(1);

  await box("Width %").fill("");
  await box("Width %").pressSequentially("35");
  await expect(box("Width %")).toHaveValue("35");
  await box("Width %").fill("400");
  await box("Width %").press("Tab");
  await expect(box("Width %")).toHaveValue("100");
  await box("Width %").fill("30");

  await designer.getByRole("button", { name: "+ Bound text" }).click();
  await box("Value binding").selectOption("gold");
  await expect(designer.locator(".hud-design-node.sel")).not.toContainText("Value");

  await designer.locator(".hud-design-node", { hasText: "Minimap" }).first().click();
  const visible = designer.locator(".hud-design-inspector label", { hasText: "Visible" }).locator("input");
  await visible.uncheck();
  await expect(designer.locator(".hud-design-node.sel")).toHaveClass(/hidden-widget/);
  await visible.check();
  await expect(designer.locator(".hud-design-node.sel")).not.toHaveClass(/hidden-widget/);
});
