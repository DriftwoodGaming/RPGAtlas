/* RPGAtlas — tests-e2e/export.spec.mjs
   Standalone-export smoke test (Phase 1 Stage A safety net).

   The standalone HTML export is the highest-severity thing this refactor can
   break — a regression means users can no longer ship their games. Before
   Stage A the export fetched js/engine.js and inlined it; Stage A replaces that
   with the single-file player bundle (esbuild IIFE of src/engine/main.ts,
   emitted to dist/player-bundle.js). This spec drives the REAL export code path
   (js/editor/project-io.js#buildStandaloneGame) inside the built editor page,
   then loads the produced HTML in a fresh page and asserts the exported game
   boots to a working title screen.

   History: Stage A's audit found the export had been broken since before
   Phase 0 — STANDALONE_EXPORT_FILES omitted js/quests.js, js/journal-view.js
   and js/runtime/input.js, which the engine unconditionally requires at boot
   (window.RPGAtlasQuests.create / window.RPGAtlasJournalView.create /
   createInputSystem), so every exported game crashed with "Cannot read
   properties of undefined (reading 'create')" before showing any UI. Fixed
   2026-07-01 by adding the three files to the manifest; this test asserts the
   working boot and guards the composition from regressing again.

   GPL-3.0-or-later. */

import { test, expect } from "@playwright/test";
import { atlasQuestJson } from "./fixtures/atlas-quest.mjs";

async function buildExportHtml(page) {
  // Seed the sample project, then drive buildStandaloneGame in page context —
  // the same code the editor's "Export → Standalone HTML" menu item calls.
  await page.goto("/index.html");
  await page.evaluate((json) => localStorage.setItem("rpgatlas_project", json), atlasQuestJson());
  await page.goto("/index.html");
  await expect(page.locator("#menubar")).toBeVisible();

  return page.evaluate(async () => {
    const io = await import("/js/editor/project-io.js");
    const Assets = window.RPGAtlasDeps.Assets;
    const proj = JSON.parse(localStorage.getItem("rpgatlas_project"));
    const game = await io.buildStandaloneGame(proj, Assets);
    return game.html;
  });
}

test.describe("standalone export", () => {
  test("buildStandaloneGame inlines the player bundle and the classic deps", async ({ page }) => {
    const html = await buildExportHtml(page);

    // Non-trivial single-file document (project + assets + runtime inlined).
    expect(html.length).toBeGreaterThan(100_000);
    // Player bundle is inlined as a module (replacing the old inline engine.js);
    // its presence is proven by the engine's own boot-time global reads. (Since
    // the Stage B game-state extraction the quests global is read through the
    // src/shared/deps.ts seam, so the marker is the create call itself rather
    // than the old direct `window.` access.)
    expect(html).toMatch(/<script type="module">/);
    expect(html).toContain("RPGAtlasQuests.create");
    // Classic deps still inlined ahead of it, populating window globals —
    // including the engine's hard boot dependencies (quest runtime, journal
    // view, input system) whose omission used to crash every exported game.
    expect(html).toContain("window.createMessageSystem = createMessageSystem;");
    expect(html).toContain("window.RPGAtlasQuests = {");
    expect(html).toContain("window.RPGAtlasJournalView = {");
    expect(html).toContain("window.createInputSystem = createInputSystem;");
    expect(html).toContain("window.RPGAtlasDeps = {");
    // The project JSON and title screen title are embedded.
    expect(html).toContain('id="rpgatlas-project"');
    expect(html).toContain("Atlas Quest");
  });

  test("exported game boots to the title screen with no errors", async ({ page, context }) => {
    const html = await buildExportHtml(page);

    const game = await context.newPage();
    const errors = [];
    game.on("pageerror", (err) => errors.push(String(err)));
    game.on("console", (msg) => {
      if (msg.type() !== "error") return;
      // Exported games are single-file: any relative fetch (asset discovery
      // probes) 404s harmlessly, same noise-filter as the player boot spec.
      if (/Failed to load resource.*404/.test(msg.text())) return;
      errors.push(msg.text());
    });

    // setContent runs the inlined scripts in order, exactly as opening the
    // exported .html file would.
    await game.setContent(html, { waitUntil: "load" });

    // Same title-screen assertions as the play.html boot spec: showTitle()
    // renders `.titlewin` with the project title and a `.titlemenu`.
    await expect(game.locator(".titlewin .title-name")).toHaveText("Atlas Quest");
    await expect(game.locator(".titlemenu")).toBeVisible();
    await expect(game.getByText("New Game", { exact: true })).toBeVisible();

    expect(errors, `console/page errors:\n${errors.join("\n")}`).toEqual([]);

    await game.close();
  });

  test("an imported picture used only on a 3D wall is in the exported game", async ({ page, context }) => {
    test.setTimeout(60_000);
    await page.goto("/index.html");
    await expect(page.locator("#menubar")).toBeVisible();
    const html = await page.evaluate(async () => {
      const io = await import("/js/editor/project-io.js");
      const { Assets, DataDefaults } = window;
      const picture = (color) => {
        const c = document.createElement("canvas");
        c.width = c.height = 48;
        const g = c.getContext("2d");
        g.fillStyle = color;
        g.fillRect(0, 0, 48, 48);
        return c.toDataURL();
      };
      const proj = DataDefaults.newProject(), map = proj.maps[0];
      await Assets.registerExternalAssets([
        { type: "tilesets", name: "test-wall", src: picture("#ff00ff") },
        { type: "tilesets", name: "test-unused", src: picture("#00ffff") },
      ], proj);
      const W = 20, H = 14, zeros = () => Array(W * H).fill(0);
      Object.assign(map, {
        width: W, height: H, events: [], shadows: zeros(), passOv: zeros(), heights: zeros(), regions: zeros(), lights: [],
        encounters: { troops: [], rate: 0 },
        layers: { ground: Array(W * H).fill(Assets.T.grass), decor: zeros(), decor2: zeros(), over: zeros() },
        hd2d: { enabled: true, tilt: 50, ambient: 1 },
        build: { pieces: [{ id: 1, kind: "block", x: 6, y: 3, z: 0, w: 8, d: 2, h: 3, top: Assets.T.grass, front: proj.assets.tiles["asset:tilesets/test-wall"] }] },
      });
      delete map.layersAdv;
      delete map.zones;
      Object.assign(proj.system, { startMapId: map.id, startX: 10, startY: 8 });
      return (await io.buildStandaloneGame(proj, Assets)).html;
    });

    const game = await context.newPage();
    await game.setContent(html, { waitUntil: "load" });
    expect(await game.evaluate(() => window.RPGATLAS_ASSETS.map((a) => a.name))).toEqual(["test-wall"]);
    await game.getByText("New Game", { exact: true }).click();
    await expect(game.locator(".titlewin")).toHaveCount(0, { timeout: 20_000 });
    // The wall is the only magenta thing there is; the light may dim it a little.
    await expect.poll(async () => {
      const shot = (await game.screenshot()).toString("base64");
      return page.evaluate(async (data) => {
        const image = new Image();
        image.src = "data:image/png;base64," + data;
        await image.decode();
        const c = document.createElement("canvas");
        c.width = image.width;
        c.height = image.height;
        const g = c.getContext("2d");
        g.drawImage(image, 0, 0);
        const px = g.getImageData(0, 0, c.width, c.height).data;
        let wall = 0;
        for (let i = 0; i < px.length; i += 4) if (px[i] > 90 && px[i + 2] > 90 && px[i + 1] * 2 < Math.min(px[i], px[i + 2])) wall++;
        return wall / (c.width * c.height);
      }, shot);
    }, { timeout: 20_000 }).toBeGreaterThan(0.02);
    await game.close();
  });

  test("the export window offers all three ways, and says when one didn't work", async ({ page }) => {
    await page.goto("/index.html");
    await expect(page.locator("#save-ind")).toBeVisible();
    await page.getByText("File", { exact: true }).click();
    await page.getByText("Export Standalone Game…").click();
    const names = page.locator(".export-modal .export-name");
    await expect(names).toHaveText(["Windows game", "Web page", "itch.io or your own website"]);

    // Windows games are written by the desktop app, which isn't here: the window
    // must say so and stay open. (The real thing is checked in the packaged exe.)
    await page.getByRole("button", { name: "Make Windows Game" }).click();
    const status = page.locator(".export-status");
    await expect(status).toContainText("desktop app");
    await expect(status).toHaveClass(/bad/);

    // The next try starts clean.
    const download = page.waitForEvent("download");
    await page.getByRole("button", { name: "Make Web Page" }).click();
    expect((await download).suggestedFilename()).toMatch(/\.html$/);
    await expect(status).toContainText("Downloads");
    await expect(status).not.toHaveClass(/bad/);
  });
});
