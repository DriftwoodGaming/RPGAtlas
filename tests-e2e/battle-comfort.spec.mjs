/* RPGAtlas — tests-e2e/battle-comfort.spec.mjs
   No order given in battle is wasted, orders can be taken back, battles can be
   hurried along, and the right mouse button is Cancel all over the page.
   GPL-3.0-or-later (see LICENSE). */

import { test, expect } from "@playwright/test";
import { gotoWithAtlasQuest } from "./fixtures/atlas-quest.mjs";

/** Three heroes on a quiet map; `setup` changes the project first. */
async function startGame(page, setup = () => {}) {
  page.errors = [];
  page.on("pageerror", (err) => page.errors.push(String(err)));
  // Does the browser's own menu get through? (It is not part of the page.)
  await page.addInitScript(() => {
    window.menus = [];
    addEventListener("contextmenu", (e) => window.menus.push(e.defaultPrevented));
  });
  await gotoWithAtlasQuest(page, "/play.html", {
    transformProject(p) {
      p.system.battleSystem = "turn";
      p.system.battleView = "side";
      p.system.victoryScreen = false; // these tests read the log to its last line
      p.system.party = [1, 2, 3];
      p.maps.forEach((m) => { m.encounters = []; m.events = []; });
      p.commonEvents = [];
      // Frail and slow, so the heroes go first and one hit is enough.
      Object.assign(p.enemies[0].stats, { mhp: 5, agi: 1 });
      p.enemies[0].gold = p.enemies[0].exp = 0;
      p.troops[0].enemies = [1, 1, 1];
      setup(p);
    },
  });
  await page.getByText("New Game", { exact: true }).click();
  await expect(page.locator(".titlewin")).toHaveCount(0);
  await expect.poll(() => page.evaluate(() => window.Atlas.atlas.scene), { timeout: 10_000 }).toBe("map");
}
/** Start troop 1 and keep every line of the battle log in window.lines. */
async function startBattle(page) {
  await page.evaluate(() => {
    window.lines = [];
    window.result = null;
    window.Atlas.atlas.startBattle(1, true).then((r) => { window.result = r; });
    new MutationObserver((ms) => {
      for (const m of ms) for (const n of m.addedNodes) window.lines.push(n.textContent);
    }).observe(document.querySelector(".battle-log"), { childList: true });
  });
  await expect(page.locator(".cmdwin")).toBeVisible();
}
const command = (page, name) => page.locator(".cmdwin").getByText(name, { exact: true }).click();
const pick = (page, text) => page.locator(".listwin li", { hasText: text }).click();
const asked = (page, hero) => expect(page.locator(".battle-log")).toHaveText(`What will ${hero} do?`);
const lines = (page) => page.evaluate(() => window.lines);
const rightClick = (page, x, y) => page.mouse.click(x, y, { button: "right" });

test("three attacks on one enemy: the later heroes turn to the next enemy", async ({ page }) => {
  await startGame(page);
  await startBattle(page);
  await expect(page.locator(".enemy-name")).toHaveText(["Slime A", "Slime B", "Slime C"]);
  for (const hero of ["Ardan", "Mira", "Bren"]) {
    await asked(page, hero);
    await command(page, "Attack");
    // Everyone picks the one in the middle.
    await pick(page, "Slime B");
  }
  await expect.poll(() => page.evaluate(() => window.result), { timeout: 20_000 }).toBe("win");
  const log = await lines(page);
  const beaten = log.filter((l) => l.endsWith("is defeated!"));
  expect(beaten).toEqual(["Slime B is defeated!", "Slime C is defeated!", "Slime A is defeated!"]);
  expect(log.filter((l) => l.startsWith("Slime B is already gone."))).toHaveLength(2);
  expect(page.errors).toEqual([]);
});

test("strikes left over from a combo go to the next enemy", async ({ page }) => {
  await startGame(page, (p) => {
    p.system.party = [1];
    p.skills.push({ id: 90, name: "Triple", type: "phys", scope: "enemy", power: 20, mp: 0, hits: 3 });
    p.classes.forEach((c) => { c.learnings = [{ level: 1, skillId: 90 }]; });
  });
  await startBattle(page);
  await command(page, "Skills");
  await pick(page, "Triple");
  await pick(page, "Slime A");
  await expect.poll(() => page.evaluate(() => window.result), { timeout: 20_000 }).toBe("win");
  expect((await lines(page)).filter((l) => l.startsWith("Slime"))).toHaveLength(3);
});

test("an order can be taken back, and the last potion is only promised once", async ({ page }) => {
  await startGame(page);
  await page.evaluate(() => { window.Atlas.game.state().inv.item = { 1: 1 }; });
  await startBattle(page);
  await expect(page.locator(".cmd-back"), "nobody to go back to yet").toHaveCount(0);
  await page.keyboard.press("Escape");
  await asked(page, "Ardan");

  await command(page, "Items");
  await page.locator(".cmdwin li").first().click();
  await page.locator(".targetwin li").first().click();
  await asked(page, "Mira");
  await expect(page.locator(".cmdwin li", { hasText: "Items" })).toHaveClass(/disabled/);

  // Back to Ardan, whose menu opens where it was, and the potion is free again.
  await page.keyboard.press("Escape");
  await asked(page, "Ardan");
  await expect(page.locator(".cmdwin li.sel")).toHaveText("Items");
  await command(page, "Guard");
  await asked(page, "Mira");
  await expect(page.locator(".cmdwin li", { hasText: "Items" })).not.toHaveClass(/disabled/);
  await command(page, "Guard");
  await asked(page, "Bren");
  // The link does the same as the key, one hero at a time.
  await page.locator(".cmd-back").click();
  await asked(page, "Mira");
  await page.locator(".cmd-back").click();
  await asked(page, "Ardan");
  expect(await page.evaluate(() => window.Atlas.game.state().inv.item[1])).toBe(1);
  expect(page.errors).toEqual([]);
});

test("a heal for someone who fell goes to whoever is hurt most", async ({ page }) => {
  await startGame(page, (p) => {
    // The slime goes first and always fells the one hero in front.
    Object.assign(p.enemies[0].stats, { mhp: 500, agi: 60, atk: 200 });
    p.enemies[0].actions = [{ skillId: 0, weight: 1 }];
    p.enemies[0].traits = [{ type: "special", key: "actionTimes", value: 0 }];
    p.troops[0].enemies = [1];
    p.classes.forEach((c) => { c.learnings = [{ level: 1, skillId: 2 }]; });
    p.states.push({ id: 91, name: "Taunt", color: "#fff", restrict: "none", minTurns: 9, maxTurns: 9, removeAtEnd: true,
      traits: [{ type: "special", key: "targetRate", value: 1e9 }] });
  });
  await page.evaluate(() => {
    const g = window.Atlas.game.state();
    g.party[0].states = [{ id: 91, turns: 9 }];
    g.party[1].hp = 3;
  });
  await startBattle(page);
  await command(page, "Guard");
  await command(page, "Guard");
  await asked(page, "Bren");
  await command(page, "Skills");
  await pick(page, "Heal");
  await expect(page.locator(".targetwin li.sel"), "opens on whoever is hurt most").toContainText("Mira");
  await pick(page, "Ardan");
  await asked(page, "Mira"); // the next round
  const log = await lines(page);
  expect(log).toContain("Ardan falls!");
  expect(log).toContain("Ardan has fallen. Bren helps Mira instead!");
  expect(log.some((l) => /^Bren casts Heal — Mira recovers/.test(l))).toBe(true);
});

test("a held key and the Battle Speed option shorten a round", async ({ page }) => {
  await startGame(page, (p) => {
    p.system.party = [1];
    Object.assign(p.enemies[0].stats, { mhp: 9999, atk: 1 });
  });
  const setSpeed = async (name) => {
    await page.keyboard.press("Escape");
    await page.locator(".mainmenu").getByText("Options", { exact: true }).click();
    const row = page.locator(".optionswin li", { hasText: "Battle Speed" });
    while (!(await row.textContent()).includes(name)) await row.locator(".opt-arrow").last().click();
    await rightClick(page, 10, 300);
    await rightClick(page, 10, 300);
    await expect(page.locator(".mainmenu")).toHaveCount(0);
  };
  const round = async (hold) => {
    await startBattle(page);
    if (hold) await page.keyboard.down("Shift");
    await command(page, "Guard");
    const from = Date.now();
    await expect(page.locator(".battle-hurry")).toBeVisible();
    await expect(page.locator(".cmdwin")).toBeVisible();
    const ms = Date.now() - from;
    if (hold) await page.keyboard.up("Shift");
    // Leave the fight: Escape may take a few tries.
    await expect(async () => {
      if (await page.locator(".cmdwin").count()) await command(page, "Escape");
      await expect(page.locator(".battlewin")).toHaveCount(0, { timeout: 300 });
    }).toPass({ timeout: 30_000 });
    return ms;
  };
  test.setTimeout(120_000);
  const normal = await round(false);
  const held = await round(true);
  expect(held).toBeLessThan(normal * 0.7);
  await setSpeed("Fastest");
  expect(await round(false)).toBeLessThan(normal * 0.75);
});

test("right-click is Cancel over windows, over the map and beside the picture", async ({ page }) => {
  await page.setViewportSize({ width: 1400, height: 640 }); // wide: bars left and right
  await startGame(page);
  const box = await page.locator("#stage").boundingBox();
  expect(box.x).toBeGreaterThan(40);

  // On the map it opens the menu, like the Cancel key.
  await rightClick(page, 10, 300);
  await expect(page.locator(".mainmenu")).toBeVisible();
  // The window in the picture from the bug report: click well outside of it.
  await page.locator(".mainmenu").getByText("Formation", { exact: true }).click();
  await expect(page.locator(".formationwin")).toBeVisible();
  await rightClick(page, box.x + 12, box.y + 12);
  await expect(page.locator(".formationwin")).toHaveCount(0);
  await expect(page.locator(".mainmenu")).toBeVisible();

  for (const [entry, win] of [["Status", ".statusscene"], ["Journal", ".journalwin"], ["Options", ".optionswin"], ["Save", ".savewin"]]) {
    await page.locator(".mainmenu").getByText(entry, { exact: true }).click();
    await expect(page.locator(win)).toBeVisible();
    await rightClick(page, 10, 300);
    await expect(page.locator(win), entry).toHaveCount(0);
    await expect(page.locator(".mainmenu"), "only one window closes").toBeVisible();
  }
  await rightClick(page, box.x + box.width + 20, 300);
  await expect(page.locator(".mainmenu")).toHaveCount(0);

  // In battle: out of the enemy list, then back a hero.
  await startBattle(page);
  await command(page, "Guard");
  await command(page, "Attack");
  await expect(page.locator(".targetwin")).toBeVisible();
  await rightClick(page, box.x + 200, 200);
  await expect(page.locator(".targetwin")).toHaveCount(0);
  await asked(page, "Mira");
  await rightClick(page, box.x + 200, 200);
  await asked(page, "Ardan");

  const menus = await page.evaluate(() => window.menus);
  expect(menus.length).toBeGreaterThan(8);
  expect(menus.every(Boolean), "the browser's menu never opened").toBe(true);
  expect(page.errors).toEqual([]);
});

test("right-click on a volume slider goes back without touching the volume", async ({ page }) => {
  await startGame(page);
  await rightClick(page, 10, 300);
  await page.locator(".mainmenu").getByText("Options", { exact: true }).click();
  const row = page.locator(".optionswin li").first();
  const before = await row.locator(".opt-pct").textContent();
  await row.locator(".opt-bar").click({ button: "right", position: { x: 4, y: 6 } });
  await expect(page.locator(".optionswin")).toHaveCount(0);
  await page.locator(".mainmenu").getByText("Options", { exact: true }).click();
  await expect(row.locator(".opt-pct")).toHaveText(before);
  await expect(page.locator(".optionswin li", { hasText: "Battle Speed" })).toContainText("Normal");
});

test("Cancel stops a walk, and pressed mid-step it still opens the menu", async ({ page }) => {
  await startGame(page);
  await page.keyboard.down("ArrowDown");
  await page.waitForTimeout(260);
  await rightClick(page, 10, 300);
  await expect(page.locator(".mainmenu")).toBeVisible();
  await page.keyboard.up("ArrowDown");
  await rightClick(page, 10, 300);
  await expect(page.locator(".mainmenu")).toHaveCount(0);

  // A walk set going from outside, as a click on the ground does.
  const player = () => page.evaluate(() => {
    const p = window.Atlas.game.state().player || window.Atlas.game.player();
    return { x: p.x, y: p.y, walking: !!p.route };
  });
  const box = await page.locator("#stage").boundingBox();
  for (const [dx, dy] of [[-200, 0], [200, 0], [0, -150], [0, 150]]) {
    await page.mouse.click(box.x + box.width / 2 + dx, box.y + box.height / 2 + dy);
    await page.waitForTimeout(120);
    if ((await player()).walking) break;
  }
  expect((await player()).walking, "a click on the ground starts a walk").toBe(true);
  await rightClick(page, 10, 300);
  await expect.poll(async () => (await player()).walking).toBe(false);
  await page.waitForTimeout(400);
  await expect(page.locator(".mainmenu"), "it only stops the walk").toHaveCount(0);
  expect(page.errors).toEqual([]);
});

test("numbers and names can be entered with the mouse", async ({ page }) => {
  await startGame(page, (p) => {
    p.commonEvents = [{ id: 1, name: "Ask", trigger: "auto", switchId: 90, commands: [
      { t: "inputNumber", varId: 5, digits: 2 },
      { t: "nameInput", actorId: 1, maxChars: 8 },
      { t: "switch", id: 90, val: false },
    ] }];
  });
  await page.evaluate(() => { const g = window.Atlas.game.state(); g.vars[5] = 42; g.switches[90] = true; });
  await expect(page.locator(".numinputwin")).toBeVisible();
  const cells = () => page.locator(".numcell").allTextContents();
  await page.locator(".numcol").first().getByText("▲").click();
  await page.locator(".numcol").last().getByText("▼").click();
  const dialed = await cells();
  await rightClick(page, 10, 300);
  expect(await cells(), "Cancel puts the first number back").not.toEqual(dialed);
  await page.locator(".numcol").last().getByText("▲").click();
  const want = Number((await cells()).join(""));
  await page.locator(".num-ok").click();
  expect(await page.evaluate(() => window.Atlas.game.state().vars[5])).toBe(want);

  await expect(page.locator(".nameinputwin")).toBeVisible();
  for (let i = 0; i < 5; i++) await rightClick(page, 10, 300); // rubs out "Ardan"
  await page.locator(".name-key", { hasText: /^Z$/ }).click();
  await page.locator(".name-key", { hasText: /^o$/ }).click();
  await page.locator(".name-key", { hasText: "OK" }).click();
  await expect.poll(() => page.evaluate(() => window.Atlas.game.state().party[0].name)).toBe("Zo");
  expect(page.errors).toEqual([]);
});

test("words in the middle of a battle leave the party's health in view", async ({ page }) => {
  await startGame(page, (p) => {
    p.troops[0].pages = [{ cond: { turn: { a: 0, b: 0 }, enemyHpBelow: { index: 0, pct: 100 }, actorHpBelow: { actorId: 0, pct: 0 }, switchId: 0 }, span: "battle",
      commands: [{ t: "text", text: "You will never win!", shrinkWidth: true, shrinkHeight: true }] }];
  });
  await page.evaluate(() => { window.Atlas.atlas.startBattle(1, true); });
  const words = page.locator(".msgwin", { hasText: "You will never win!" });
  await expect(words).toBeVisible();
  const [box, party] = [await words.boundingBox(), await page.locator(".battle-party").boundingBox()];
  expect(box.y + box.height).toBeLessThanOrEqual(party.y);
  expect(page.errors).toEqual([]);
});

test("Remember Last Choice: a turn begins where the last one ended, or at the top", async ({ page }) => {
  // Seven rounds are played to the end. GitHub draws without a graphics card, where one takes over 10 seconds.
  test.setTimeout(180_000);
  const asked = (hero) => expect(page.locator(".battle-log")).toHaveText(`What will ${hero} do?`, { timeout: 40_000 });
  await startGame(page, (p) => {
    p.system.party = [1];
    Object.assign(p.enemies[0].stats, { mhp: 9999, atk: 1 });
    p.skills.push({ id: 90, name: "Poke", type: "phys", scope: "enemy", power: 1, mp: 0 }, { id: 91, name: "Prod", type: "phys", scope: "enemy", power: 1, mp: 0 });
    p.classes.forEach((c) => { c.learnings = [90, 91].map((skillId) => ({ level: 1, skillId })); });
  });
  const chosen = (text) => expect(page.locator(".listwin li.sel")).toContainText(text);
  const ok = () => page.keyboard.press("Enter", { delay: 30 });
  await startBattle(page);
  await command(page, "Skills");
  await pick(page, "Prod");
  await pick(page, "Slime B");
  await asked("Ardan");
  // OK, OK, OK does it again.
  await chosen("Skills"); await ok();
  await chosen("Prod"); await ok();
  await chosen("Slime B"); await ok();
  await expect(page.locator(".battle-hurry")).toBeVisible();
  await asked("Ardan");
  await command(page, "Guard");
  await expect(page.locator(".battle-hurry")).toBeVisible();
  await asked("Ardan");
  await chosen("Guard");

  // Leave the fight, and turn it off in Options, Combat.
  await expect(async () => {
    if (await page.locator(".cmdwin").count()) await command(page, "Escape");
    await expect(page.locator(".battlewin")).toHaveCount(0, { timeout: 300 });
  }).toPass({ timeout: 30_000 });
  await page.keyboard.press("Escape");
  await page.locator(".mainmenu").getByText("Options", { exact: true }).click();
  const row = page.locator(".optionswin li", { hasText: "Remember Last Choice" });
  await expect(row).toContainText("On");
  await row.locator(".opt-arrow").last().click();
  await expect(row).toContainText("Off");
  await rightClick(page, 10, 300);
  await rightClick(page, 10, 300);
  await expect(page.locator(".mainmenu")).toHaveCount(0);
  await startBattle(page);
  for (let turn = 0; turn < 2; turn++) {
    await asked("Ardan");
    await chosen("Attack");
    await command(page, "Skills");
    await chosen("Poke");
    await pick(page, "Prod");
    await chosen("Slime A");
    await pick(page, "Slime C");
    await expect(page.locator(".battle-hurry")).toBeVisible();
  }
  expect(page.errors).toEqual([]);
});
