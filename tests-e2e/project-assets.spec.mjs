/* RPGAtlas — tests-e2e/project-assets.spec.mjs
   Project Harbor H4: the per-project asset library, driven in the browser build
   through the ?fakehost test host (src/editor/project-manager/test-host.ts) whose
   H4 asset methods back a fake per-project filesystem. ADDITIVE — always ?fakehost,
   so the existing 70 specs (which never pass it) are untouched.

   Here: opening a game that still references global-library assets copies them
   into the folder once (the legacy bridge), and files put straight into assets/
   are found. Pasting into import-assets is in import-folder.spec.mjs. GPL-3.0-or-later. */

import { test, expect } from "@playwright/test";
import { atlasQuestJson } from "./fixtures/atlas-quest.mjs";

// A 1×1 transparent PNG (decodes in a real browser, so domProbe sets w/h).
const PNG_B64 =
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==";

async function newGame(page, name) {
  // Prime under ?fakehost so the manager mounts (as on desktop) rather than the browser
  // editor booting and writing a meta-less mirror the H6·A migration offer would read.
  await page.goto("/index.html?fakehost");
  await page.goto("/index.html?fakehost");
  await page.evaluate(() => window.__ATLAS_TEST_HOST__.setNextDirectory("/Games"));
  await page.locator(".pm-bigbtn", { hasText: "New Project" }).click();
  await page.locator(".pm-form .pm-input").fill(name);
  await page.locator(".pm-template", { hasText: "Empty map" }).click();
  await page.locator(".pm-btn", { hasText: "Choose folder…" }).click();
  await page.locator(".pm-btn", { hasText: "Make my game" }).click();
  await expect(page.locator("#save-ind")).toBeVisible();
}

test.describe("Per-project assets — legacy bridge (H4·A)", () => {
  test("opening a game that uses global-library assets copies them into the folder", async ({ page }) => {
    const root = "/Games/Legacy";
    // A project whose actor references a global-library charset key.
    const doc = JSON.parse(atlasQuestJson());
    doc.actors[0].charset = "asset:characters/hero";

    await page.goto("/index.html?fakehost"); // prime under ?fakehost (no browser-editor boot)
    await page.evaluate(
      ({ r, d }) => {
        localStorage.setItem("atlas.fakehost.docs", JSON.stringify({ [r]: d }));
        localStorage.setItem(
          "atlas.fakehost.recents",
          JSON.stringify([{ name: "Legacy", path: r, lastOpened: 1 }]),
        );
        localStorage.setItem(
          "atlas.fakehost.global",
          JSON.stringify({
            metas: [
              { key: "asset:characters/hero", type: "characters", name: "hero", hash: "h", mime: "image/png" },
            ],
            blobs: {
              "asset:characters/hero":
                "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==",
            },
          }),
        );
      },
      { r: root, d: JSON.stringify(doc) },
    );
    await page.goto("/index.html?fakehost");

    await page.locator(".pm-recent", { hasText: "Legacy" }).click();

    // The bridge ran: a friendly notice, and the asset is now in the project index.
    await expect(page.locator(".modal-title", { hasText: "We tidied up your game" })).toBeVisible({
      timeout: 20_000,
    });
    const keys = await page.evaluate(
      (r) => window.__ATLAS_TEST_HOST__.readAssetIndex(r).map((m) => m.key),
      root,
    );
    expect(keys).toContain("asset:characters/hero");
  });
});

test.describe("Per-project assets — auto-discovery (H4·B)", () => {
  test("a file copied into assets/ appears on window focus (alt-tab back)", async ({ page }) => {
    await newGame(page, "Discover");
    const root = "/Games/Discover";

    // Simulate the child pasting a battler PNG into assets/enemies/ with their file manager.
    await page.evaluate(
      ({ r, png }) => window.__ATLAS_TEST_HOST__.seedAssetFile(r, "assets/enemies/goblin.png", png),
      { r: root, png: PNG_B64 },
    );
    // Alt-tab back to the editor → the focus scan discovers and imports it in place.
    await page.evaluate(() => window.dispatchEvent(new Event("focus")));

    // Generous timeout: this spec runs alongside the ~24s renderer-perf test, so a
    // scan (hash + wizard import) can be starved of CPU; the import itself is reliable.
    await expect
      .poll(
        async () =>
          page.evaluate((r) => {
            const idx = window.__ATLAS_TEST_HOST__.readAssetIndex(r);
            const hit = idx.find((m) => m.key === "asset:enemies/goblin");
            return hit ? hit.relPath : null;
          }, root),
        { timeout: 20_000 },
      )
      .toBe("assets/enemies/goblin.png");
  });

  test("a file that vanishes from assets/ is shown as gone, with where to put it", async ({ page }) => {
    await newGame(page, "Scanned");
    const root = "/Games/Scanned";
    await page.locator("#menus .menu-label", { hasText: "Tools" }).click();
    await page.locator(".menu-item", { hasText: "Resource Manager" }).click();
    const look = page.locator(".resource-modal button", { hasText: "Look Again" });
    await page.evaluate(
      ({ r, png }) => window.__ATLAS_TEST_HOST__.seedAssetFile(r, "assets/facesets/face.png", png),
      { r: root, png: PNG_B64 },
    );
    await look.click();
    const cell = page.locator('.resource-modal .res-cell[data-key="asset:facesets/face"]');
    await expect(cell).toBeVisible({ timeout: 20_000 });

    await page.evaluate((r) => window.__ATLAS_TEST_HOST__.deleteAssetFile(r, "assets/facesets/face.png"), root);
    await look.click();
    await expect(cell).toContainText("import-assets/faces", { timeout: 20_000 });
  });

  test("the note in assets/ points to import-assets", async ({ page }) => {
    await newGame(page, "Browse");
    await expect
      .poll(() => page.evaluate(() =>
        Object.keys(JSON.parse(localStorage.getItem("atlas.fakehost.assetfiles") || "{}")["/Games/Browse"] || {})), { timeout: 20_000 })
      .toContain("assets/READ ME — use import-assets instead.txt");
  });
});
