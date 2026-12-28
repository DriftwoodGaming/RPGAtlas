/* RPGAtlas — tests-e2e/states.spec.mjs
   The built-in states in the editor (older games are given the ones they lack, the
   gallery picks and adds them, the States tab says what a state does) and in a
   battle: how a fighter looks with them, and that they decide its turns.
   GPL-3.0-or-later (see LICENSE). */

import { readFileSync } from "node:fs";
import vm from "node:vm";
import { test, expect } from "@playwright/test";
import { gotoWithAtlasQuest } from "./fixtures/atlas-quest.mjs";

const readProject = (page) => page.evaluate(() => JSON.parse(localStorage.getItem("rpgatlas_project")));
const stockCount = (page) => page.evaluate(() => window.RA.defaultStates().length);
/** Set SHOTS to a folder to look at what the test sees. */
const shot = async (page, name) => { if (process.env.SHOTS) await page.screenshot({ path: process.env.SHOTS + "/" + name + ".png" }); };

/** Open the editor on the standard project after `change(project)` was done to it. */
async function openWith(page, change) {
  await page.goto("/index.html");
  await expect(page.locator("#save-ind")).toBeVisible();
  const p = await readProject(page);
  change(p);
  // Once only, and before the editor starts: later reloads keep what was saved.
  await page.addInitScript((json) => {
    if (sessionStorage.getItem("seeded")) return;
    sessionStorage.setItem("seeded", "1");
    localStorage.setItem("rpgatlas_project", json);
  }, JSON.stringify(p));
  await page.reload();
  await expect(page.locator("#save-ind")).toBeVisible();
  await expect(page.locator("#save-ind")).toHaveText(/^✓ /, { timeout: 5000 });
}
async function openTab(page, name) {
  if (!(await page.locator(".db-modal").count())) {
    await page.locator("#menus .menu-label", { hasText: "Tools" }).dispatchEvent("mousedown");
    await page.locator(".menu-drop .menu-item", { hasText: "Database" }).click();
  }
  await page.locator(".dbtabs-vert button", { hasText: name }).click();
}
const fld = (page, name) => page.locator(".dbform .fld").filter({ has: page.locator(":scope > span").getByText(name, { exact: true }) });

test("an older game gets the missing states once, and keeps its own", async ({ page }) => {
  const mine = { id: 4, name: "Sugar Rush", icon: 12, color: "#ffffff", restrict: "none", hpTurn: 3, minTurns: 1, maxTurns: 2, removeAtEnd: true };
  await openWith(page, (p) => { delete p.meta.stateLibrary; p.states = p.states.slice(0, 3).concat(mine); });
  const all = await stockCount(page), p = await readProject(page);
  expect(p.states.length).toBe(all + 1);
  expect(p.states[3]).toEqual(mine);
  const named = (n) => p.states.find((s) => s.name === n);
  expect(named("Chilled").becomes).toBe(named("Frozen").id);

  await openTab(page, "States");
  await page.locator(".dblist li", { hasText: "Giggles" }).click();
  await page.locator(".dbbtns button", { hasText: "Delete" }).click();
  await page.locator(".modal-btns button", { hasText: /^(OK|Yes|Delete)$/ }).last().click();
  await page.locator(".db-modal .modal-btns button", { hasText: "Close" }).click();
  await expect.poll(async () => (await readProject(page)).states.length).toBe(all);
  await page.reload();
  await expect(page.locator("#save-ind")).toBeVisible();
  expect((await readProject(page)).states.length).toBe(all); // it stays deleted
});

test("Browse picks a state for a skill, and a cure-all needs none", async ({ page }) => {
  await openWith(page, (p) => { p.states = p.states.slice(0, 8); });
  await openTab(page, "Skills");
  await page.locator(".dblist li", { hasText: "Fireball" }).click();
  await page.locator(".dbsubtabs button", { hasText: "Effects" }).click();
  await fld(page, "State").locator("button", { hasText: "Browse" }).click();
  const gallery = page.locator(".anim-gallery");
  await gallery.locator("input[type=search]").fill("spread to friends");
  await expect(gallery.locator(".state-card", { hasText: "Plague" })).toBeVisible();
  await gallery.locator("input[type=search]").fill("chilled");
  await gallery.locator(".state-card", { hasText: "Chilled" }).first().click();
  await expect(gallery.locator(".state-about")).toContainText("Turns into Frozen");
  await shot(page, "gallery-pick");
  await gallery.locator(".modal-btns button", { hasText: "Use this one" }).click();
  await expect(gallery).toHaveCount(0);
  // It brought along what it turns into.
  await expect.poll(async () => {
    const p = await readProject(page), s = p.states.find((x) => x.id === p.skills[0].stateId) || {};
    return [s.name, (p.states.find((x) => x.id === s.becomes) || {}).name];
  }).toEqual(["Chilled", "Frozen"]);
  await fld(page, "Effect").locator("select").selectOption("cure");
  await expect(fld(page, "State")).toBeHidden();
  await expect.poll(async () => (await readProject(page)).skills[0].stateOp).toBe("cure");
});

test("the States tab says what a state does while it is changed", async ({ page }) => {
  await openWith(page, () => {});
  const all = await stockCount(page), rows = page.locator(".dblist li:not(.db-empty)"), summary = page.locator(".state-summary");
  await openTab(page, "States");
  await expect(rows).toHaveCount(all);
  await page.locator(".db-group").selectOption("Can't act");
  await expect(rows.first()).toContainText("Stun");
  await rows.filter({ hasText: "Frozen" }).click();
  await expect(summary).toContainText("Ended by Fire damage");
  await shot(page, "tab-general");
  await page.locator(".db-group").selectOption("");
  await page.locator(".dbbtns button", { hasText: "+ New" }).click();
  await expect(summary).toContainText("Does nothing by itself yet");
  await fld(page, "Restriction").locator("select").selectOption("any");
  await fld(page, "How often (% of turns)").locator("input").fill("40");
  await expect(summary).toContainText("Attacks anyone, friend or foe (40% of turns)");
  await fld(page, "Soaks up damage (% of max HP, 0 = no)").locator("input").fill("30");
  await expect(summary).toContainText("Soaks up damage worth 30% of max HP");
  await page.locator(".dbsubtabs button", { hasText: "Removal" }).click();
  await fld(page, "Turns into").locator("select").selectOption({ label: "6: Sleep" });
  await page.locator(".state-chips select").selectOption({ label: "1: Poison" });
  await page.locator(".tick", { hasText: "Fire" }).locator("input").check();
  await expect(summary).toContainText("Turns into Sleep");
  await shot(page, "tab-removal");
  await page.locator(".dbsubtabs button", { hasText: "Look & Messages" }).click();
  await fld(page, "The fighter").locator("select").selectOption("big");
  await fld(page, "Effect when it lands").locator("select").selectOption("rage");
  await expect(page.locator(".anim-battler.tgt.look-big")).toHaveCount(1);
  await fld(page, "When it lands").locator("input").fill("{name} sees red!");
  await page.waitForTimeout(400);
  await shot(page, "tab-look");
  const made = async () => { const s = (await readProject(page)).states.at(-1); delete s.id; return s; };
  await expect.poll(made).toEqual({
    name: "State", icon: 12, color: "#a050d8", restrict: "any", restrictChance: 40, hpTurn: 0, minTurns: 2, maxTurns: 4, removeAtEnd: true,
    absorb: 30, becomes: 6, replaces: [1], endedBy: ["fire"], motion: "big", effect: "rage", msgAdd: "{name} sees red!",
  });
  // Back at their usual value, fields leave no trace.
  await fld(page, "The fighter").locator("select").selectOption("");
  await fld(page, "Effect when it lands").locator("select").selectOption("");
  await expect.poll(async () => { const s = await made(); return ["motion" in s, "effect" in s]; }).toEqual([false, false]);
});

test("the gallery adds built-in states under their headings", async ({ page }) => {
  await openWith(page, (p) => { p.states = p.states.slice(0, 5); });
  const all = await stockCount(page), rows = page.locator(".dblist li:not(.db-empty)");
  await openTab(page, "States");
  await page.locator(".dbbtns button", { hasText: "Built-in" }).click();
  const gallery = page.locator(".anim-gallery");
  await shot(page, "gallery-library");
  await gallery.locator("select").first().selectOption("Protected");
  await gallery.locator(".state-card", { hasText: "Barrier" }).first().dblclick();
  await expect(rows).toHaveCount(6);
  await gallery.locator("button", { hasText: "Add all that are missing" }).click();
  await gallery.locator(".modal-btns button", { hasText: "Close" }).click();
  await expect(rows).toHaveCount(all);
});

/** The built-in states, for a project made before most of them. */
function stockStates() {
  const page = vm.createContext({ console, Assets: { T: {} } });
  for (const f of ["js/plugins.js", "js/data.js"]) vm.runInContext(readFileSync(f, "utf8"), page);
  return JSON.parse(vm.runInContext("JSON.stringify(RA.defaultStates())", page));
}
test("in a battle, states change looks and decide turns", async ({ page }) => {
  const errors = [], states = stockStates(), id = (name) => states.find((s) => s.name === name).id;
  page.on("pageerror", (err) => errors.push(String(err)));
  await gotoWithAtlasQuest(page, "/play.html", {
    transformProject(p) {
      p.system.battleSystem = "turn"; p.system.battleView = "side"; p.system.party = [1, 2]; p.system.autosave = false;
      p.maps.forEach((m) => { m.encounters = []; m.events = []; });
      p.commonEvents = [];
      p.states = states;
      Object.assign(p.enemies[0].stats, { mhp: 9999, agi: 1, atk: 60 });
      p.troops[0].enemies = [1, 1, 1];
      p.skills = [
        { id: 90, name: "Deep Freeze", type: "magic", scope: "enemies", power: 0, formula: "0", mp: 0, stateId: id("Frozen"), stateOp: "add", stateChance: 100 },
        { id: 91, name: "Giant Growth", type: "heal", scope: "allies", power: 0, formula: "0", mp: 0, stateId: id("Giant"), stateOp: "add", stateChance: 100 },
      ];
      p.classes.forEach((c) => { c.learnings = [{ level: 1, skillId: 90 }, { level: 1, skillId: 91 }]; });
    },
  });
  await page.getByText("New Game", { exact: true }).click();
  await expect.poll(() => page.evaluate(() => window.Atlas?.atlas?.scene), { timeout: 10_000 }).toBe("map");
  await page.evaluate(() => { window.Atlas.atlas.startBattle(1, true); });
  const menu = page.locator(".cmdwin");
  await expect(menu).toBeVisible();
  await page.evaluate(() => {
    window.said = [];
    setInterval(() => { const t = document.querySelector(".battle-log")?.textContent; if (t && window.said.at(-1) !== t) window.said.push(t); }, 40);
  });
  const skill = async (n) => { await menu.getByText("Skills", { exact: true }).click(); await page.locator(".cmdwin li").nth(n).click(); };
  await skill(0);
  await expect(menu.getByText("Skills", { exact: true })).toBeVisible();
  await skill(1);
  await expect(page.locator(".look-ice")).toHaveCount(3, { timeout: 20_000 });
  await expect(page.locator(".look-big")).toHaveCount(2, { timeout: 20_000 });
  await expect(menu).toBeVisible({ timeout: 20_000 });
  await shot(page, "battle");
  const said = await page.evaluate(() => window.said);
  expect(said.some((l) => /is frozen solid!/.test(l))).toBe(true);
  expect(said.some((l) => /grows huge!/.test(l))).toBe(true);
  expect(said.filter((l) => /^(?!Ardan|Lyra)\S.* attacks/.test(l)), said.join(" | ")).toEqual([]);
  expect(errors).toEqual([]);
});
