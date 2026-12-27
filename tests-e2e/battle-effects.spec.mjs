/* RPGAtlas — tests-e2e/battle-effects.spec.mjs
   Painted battle effects: they show, the log says who acts, the number comes with
   the blow, everything is cleared away again, and Reduced Motion still works.
   GPL-3.0-or-later (see LICENSE). */

import { test, expect } from "@playwright/test";
import { gotoWithAtlasQuest } from "./fixtures/atlas-quest.mjs";

/** One hero against one sturdy slime; `skill` is all the hero knows. */
async function startBattle(page, skill) {
  page.errors = [];
  page.on("pageerror", (err) => page.errors.push(String(err)));
  await gotoWithAtlasQuest(page, "/play.html", {
    transformProject(p) {
      p.system.battleSystem = "turn";
      p.system.battleView = "side";
      p.system.party = [1];
      p.maps.forEach((m) => { m.encounters = []; m.events = []; });
      p.commonEvents = [];
      Object.assign(p.enemies[0].stats, { mhp: 9999, agi: 1, atk: 1 });
      p.troops[0].enemies = [1];
      p.skills.push({ id: 90, type: "magic", scope: "enemy", power: 20, mp: 0, ...skill });
      p.classes.forEach((c) => { c.learnings = [{ level: 1, skillId: 90 }]; });
    },
  });
  await page.getByText("New Game", { exact: true }).click();
  await expect.poll(() => page.evaluate(() => window.Atlas?.atlas?.scene), { timeout: 10_000 }).toBe("map");
  await page.evaluate(() => { window.Atlas.atlas.startBattle(1, true); });
  await expect(page.locator(".cmdwin")).toBeVisible();
  // From here on: what the log says, when numbers show, and whether anything is painted.
  await page.evaluate(() => {
    const t0 = performance.now();
    window.seen = { log: [], number: 0, painted: 0, first: 0, last: 0, weapon: false };
    const s = window.seen;
    const look = () => {
      const t = performance.now() - t0;
      const line = document.querySelector(".battle-log")?.textContent;
      if (line && s.log[s.log.length - 1] !== line) s.log.push(line);
      if (!s.number && [...document.querySelectorAll(".battlewin *")].some((e) => !e.children.length && /^-\d+$/.test(e.textContent))) s.number = t;
      if (document.querySelector(".battle-weapon")) s.weapon = true;
      const c = document.querySelector(".fx-canvas");
      const d = c && c.width ? c.getContext("2d").getImageData(0, 0, c.width, c.height).data : [];
      let any = 0;
      for (let i = 3; i < d.length; i += 64) if (d[i]) any++;
      if (any) { s.painted++; s.first ||= t; s.last = t; }
      s.now = any;
      setTimeout(look, 40);
    };
    look();
  });
}
const command = (page, name) => page.locator(".cmdwin").getByText(name, { exact: true }).click();
const seen = (page) => page.evaluate(() => window.seen);

test("a spell is cast, lands with its number, and is cleared away", async ({ page }) => {
  await startBattle(page, { name: "Fireball", element: "fire" });
  await command(page, "Skills");
  await page.locator(".cmdwin li").first().click();
  await expect(page.locator(".cmdwin")).toBeVisible({ timeout: 20_000 }); // the next round
  await expect.poll(async () => (await seen(page)).now).toBe(0);
  const s = await seen(page);
  expect(s.log).toContain("Ardan casts Fireball!");
  expect(s.log.some((l) => /^Ardan casts Fireball — .* takes \d+!/.test(l))).toBe(true);
  expect(s.painted).toBeGreaterThan(5);
  expect(s.number, "the caster gathers power before anything lands").toBeGreaterThan(s.first + 500);
  expect(s.last, "the fire burns on after the number").toBeGreaterThan(s.number + 200);
  expect(page.errors).toEqual([]);
});

test("an attack swings the weapon, also with Reduced Motion", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await startBattle(page, { name: "Slash", type: "phys" });
  await command(page, "Attack");
  await expect.poll(async () => (await seen(page)).number).toBeGreaterThan(0);
  await expect(page.locator(".cmdwin")).toBeVisible({ timeout: 20_000 });
  const s = await seen(page);
  expect(s.log).toContain("Ardan attacks!");
  expect(s.painted).toBeGreaterThan(0);
  await expect(page.locator(".battle-weapon")).toHaveCount(0);
  expect(page.errors).toEqual([]);
});
