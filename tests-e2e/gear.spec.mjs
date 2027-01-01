/* RPGAtlas — tests-e2e/gear.spec.mjs
   Weapon Unleash and Armor Unleash: set in the editor, added to an older game from the
   gallery, and seen in a battle. GPL-3.0-or-later (see LICENSE). */

import { test, expect } from "@playwright/test";
import { gotoWithAtlasQuest } from "./fixtures/atlas-quest.mjs";

const readProject = (page) => page.evaluate(() => JSON.parse(localStorage.getItem("rpgatlas_project")));
/** Set SHOTS to a folder to look at what the test sees. */
const shot = async (page, name) => { if (process.env.SHOTS) await page.screenshot({ path: process.env.SHOTS + "/" + name + ".png" }); };

async function openTab(page, name) {
  if (!(await page.locator(".db-modal").count())) {
    await page.locator("#menus .menu-label", { hasText: "Tools" }).dispatchEvent("mousedown");
    await page.locator(".menu-drop .menu-item", { hasText: "Database" }).click();
  }
  await page.locator(".dbtabs-vert button", { hasText: name }).click();
}
const fld = (page, name) => page.locator(".dbform .fld").filter({ has: page.locator(":scope > span").getByText(name, { exact: true }) });

test("a weapon is given a skill to unleash, and older games take pieces from the gallery", async ({ page }) => {
  await page.goto("/index.html");
  await expect(page.locator("#save-ind")).toBeVisible();
  const p = await readProject(page);
  p.weapons = p.weapons.slice(0, 2); p.armors = p.armors.slice(0, 2);
  p.enemies.forEach((e) => { delete e.drops; });
  await page.addInitScript((json) => {
    if (sessionStorage.getItem("seeded")) return;
    sessionStorage.setItem("seeded", "1");
    localStorage.setItem("rpgatlas_project", json);
  }, JSON.stringify(p));
  await page.reload();
  await expect(page.locator("#save-ind")).toBeVisible();

  await openTab(page, "Weapons");
  await page.locator(".dblist li", { hasText: "Iron Sword" }).click();
  await page.getByRole("button", { name: "+ Add a skill to unleash" }).click();
  await fld(page, "Skill").locator("select").selectOption({ label: "4: Power Strike" });
  await fld(page, "Chance %").locator("input").fill("35");
  await fld(page, "When").locator("select").selectOption({ label: "Right after an attack, as an extra" });
  await expect(page.locator(".unleash-words")).toHaveText("Unleashes Power Strike after an attack (35%)");
  // The better the weapon, the more it adds.
  await expect(page.locator(".unleash-row")).toContainText("strength is 10. It adds 10");
  await fld(page, "ATK +").locator("input").fill("40");
  await expect(page.locator(".unleash-row")).toContainText("strength is 40. It adds 40");
  await shot(page, "weapon");

  await openTab(page, "Armors");
  await page.locator(".dbtab button", { hasText: "Built-in…" }).click();
  const gallery = page.locator(".anim-gallery");
  await gallery.getByRole("searchbox").fill("fire heal");
  await gallery.locator(".state-card", { hasText: "Flamebath Robe" }).click();
  await expect(gallery.locator(".state-about")).toContainText("Unleashes Group Heal when hit by Fire (50%)");
  await shot(page, "gallery");
  await gallery.getByRole("button", { name: "Add to my game", exact: true }).click();
  await expect(gallery.locator(".state-card", { hasText: "Flamebath Robe" })).toContainText("in this game");
  await gallery.getByRole("button", { name: "Close" }).click();
  await expect(fld(page, "Only by element").locator("select")).toHaveValue("fire");
  await page.locator(".unleash-row").scrollIntoViewIfNeeded();
  await shot(page, "armor");

  // A class of the author's takes over what a Mage can use.
  await openTab(page, "Classes");
  await page.locator(".dbsubtabs button", { hasText: "Equipment" }).click();
  await fld(page, "Tick what a ready-made class can use").locator("select").selectOption({ label: "Mage" });
  await expect(page.locator(".dbform .fld.tick", { hasText: "Heavy Armor" }).locator("input")).not.toBeChecked();
  await expect(page.locator(".dbform .fld.tick", { hasText: "Wand" }).locator("input")).toBeChecked();
  await shot(page, "class");

  await expect.poll(async () => {
    const q = await readProject(page);
    return [q.weapons[1].unleash?.[0].chance, q.armors[2] && q.armors[2].name, q.classes[0].cannotWear?.weaponTypes];
  }).toEqual([35, "Flamebath Robe", [2, 3, 4, 5, 8, 9]]);
});

test("in a battle, gear unleashes its skills", async ({ page }) => {
  const errors = [];
  page.on("pageerror", (err) => errors.push(String(err)));
  await gotoWithAtlasQuest(page, "/play.html", {
    transformProject(p) {
      Object.assign(p.system, { battleSystem: "turn", battleView: "side", party: [1], autosave: false });
      p.maps.forEach((m) => { m.encounters = []; m.events = []; });
      p.commonEvents = [];
      Object.assign(p.enemies[0].stats, { mhp: 9999, agi: 1, atk: 12 });
      p.troops[0].enemies = [1];
      p.skills = [
        { id: 90, name: "Sword Song", icon: 8, type: "phys", scope: "enemy", power: 10, mp: 9 },
        { id: 91, name: "Warm Bath", icon: 11, type: "heal", scope: "allies", power: 30, mp: 9 },
      ];
      p.classes.forEach((c) => { c.learnings = []; c.traits = []; });
      const [hero] = p.actors;
      const weapon = p.weapons.find((w) => w.id === hero.weaponId), armor = p.armors.find((a) => a.id === hero.armorId);
      Object.assign(weapon, { rarityId: 5, unleash: [{ skillId: 90, chance: 100 }] });
      Object.assign(armor, { name: "Bath Robe", unleash: [{ skillId: 91, chance: 100, when: "phys", say: "{gear} runs a bath for {name}." }] });
    },
  });
  await page.getByText("New Game", { exact: true }).click();
  await expect.poll(() => page.evaluate(() => window.Atlas?.atlas?.scene), { timeout: 10_000 }).toBe("map");
  await page.evaluate(() => { window.Atlas.atlas.startBattle(1, true); });
  const menu = page.locator(".cmdwin");
  await expect(menu).toBeVisible();
  await page.evaluate(() => {
    window.said = [];
    setInterval(() => { const t = document.querySelector(".battle-log")?.textContent; if (t && window.said.at(-1) !== t) window.said.push(t); }, 30);
  });
  const mp = await page.evaluate(() => window.Atlas.game.state().party[0].mp);
  await menu.getByText("Attack", { exact: true }).click();
  await page.keyboard.press("Enter"); // the only enemy
  await expect(page.locator(".fx-number-unleash").first()).toBeAttached({ timeout: 15_000 });
  await shot(page, "battle");
  await expect(menu).toBeVisible({ timeout: 20_000 });
  const said = await page.evaluate(() => window.said);
  expect(said.some((l) => /unleashes Sword Song!/.test(l)), said.join(" | ")).toBe(true);
  expect(said.some((l) => /Bath Robe runs a bath for /.test(l)), said.join(" | ")).toBe(true);
  expect(await page.evaluate(() => window.Atlas.game.state().party[0].mp)).toBe(mp); // for free
  expect(errors).toEqual([]);
});
