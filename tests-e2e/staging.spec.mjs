/* RPGAtlas — tests-e2e/staging.spec.mjs
   The commands that stage a scene, played in the real game: Cinema Bars, Show
   Banner, the camera, and a fade that stays while the player goes to another
   map. GPL-3.0-or-later (see LICENSE). */

import { test, expect } from "@playwright/test";
import { gotoWithAtlasQuest, pinMovers } from "./fixtures/atlas-quest.mjs";

/** A scene that stops at every Wait for OK, so each moment can be looked at. */
function scene(project) {
  const map = project.maps.find((m) => m.id === project.system.startMapId);
  const other = project.maps.find((m) => m.id !== map.id);
  const sys = project.system;
  project.commonEvents = [{
    id: 1, name: "Scene", trigger: "auto", switchId: 0,
    commands: [
      { t: "loop", times: 3, body: [{ t: "var", id: 900, op: "add", val: 2 }] },
      { t: "bars", show: true, frames: 10, wait: true },
      { t: "banner", title: "", sub: "A quiet morning", at: "middle", frames: 3600 },
      { t: "waitKey" },
      { t: "camera", to: "spot", x: sys.startX + 6, y: sys.startY, frames: 20, wait: true },
      { t: "waitKey" },
      { t: "fadeOut", color: "#000000", frames: 10, wait: true },
      { t: "text", name: "", face: "", text: "It is dark here. \\V[900]" },
      { t: "transfer", mapId: other.id, x: 5, y: 5, dir: 0 },
      { t: "waitKey" },
      { t: "bars", show: false, frames: 0 },
      { t: "fadeIn", frames: 10, wait: true },
      { t: "hud", show: false },
      { t: "switch", id: 950, val: true },
      { t: "exit" },
    ],
  }];
  project.commonEvents[0].commands = [{ t: "if", cond: { kind: "switch", id: 950, val: false }, then: project.commonEvents[0].commands, else: [] }];
  return pinMovers(project);
}

test("bars, a banner, the camera and a fade that lasts over a map change", async ({ page }, info) => {
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  await gotoWithAtlasQuest(page, "/play.html", { transformProject: scene });
  await page.getByText("New Game", { exact: true }).click();
  const shot = async (name) => { if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/g-${name}-${info.project.name}.png` }); };
  const arrow = page.locator(".wait-ok");

  await expect(arrow).toBeVisible();
  await expect(page.locator(".cinema-bars")).toHaveCount(1);
  await expect(page.locator(".place-banner .pb-sub")).toHaveText("A quiet morning");
  await expect(page.locator(".place-banner .pb-title")).not.toBeEmpty(); // the name of the map
  await expect.poll(() => page.locator(".place-banner").evaluate((n) => +n.style.opacity)).toBe(1);
  await shot("banner");
  await page.keyboard.press("Enter");
  await expect(arrow).toHaveCount(0);
  await expect(arrow).toBeVisible();
  await shot("camera");
  await page.keyboard.press("Enter");

  const fade = page.locator(".screen-fade");
  const message = page.locator(".msgwin");
  await expect(message).toContainText("It is dark here. 6"); // the loop ran three times
  await expect(fade).toHaveCSS("opacity", "1");
  await shot("dark-message");
  // The message lies over the darkness.
  const z = (sel) => page.locator(sel).first().evaluate((n) => { const r = n.getBoundingClientRect(); return n.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)); });
  expect(await z(".msgwin")).toBe(true);
  await page.keyboard.press("Enter"); // all of the words
  if (await message.isVisible()) await page.keyboard.press("Enter");

  await expect(arrow).toBeVisible({ timeout: 15_000 }); // on the other map, and still dark
  await expect(fade).toHaveCSS("opacity", "1");
  await page.keyboard.press("Enter");
  await expect(fade).toHaveCount(0);
  await expect(page.locator(".cinema-bars")).toHaveCount(0);
  await shot("after");
  expect(errors).toEqual([]);
});
