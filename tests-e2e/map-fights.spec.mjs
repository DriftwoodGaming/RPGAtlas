/* RPGAtlas — tests-e2e/map-fights.spec.mjs
   Fights on the map: one from an older game pays like a battle when Rewards is ticked, and
   an enemy left on an empty last page no longer blocks the way; and one with what there is
   today: the display, guarding, quick slots, falling. GPL-3.0-or-later. */

import { test, expect } from "@playwright/test";

test.use({ storageState: { cookies: [], origins: [] }, viewport: { width: 1000, height: 760 } });

/** The hero in the bottom left corner, with a weak slime to the right. */
function corner() {
  const D = window.DataDefaults, p = D.newProject(), m = p.maps[0];
  const slime = D.newPage(), gone = D.newPage();
  slime.charset = "slime_blob";
  Object.assign(slime.combat, { enabled: true, enemyId: p.enemies[0].id, hp: 1, rewards: true, defeatSelfSwitch: "A" });
  gone.cond.selfSw = "A";
  Object.assign(p.enemies[0], { exp: 7, gold: 30, drops: [{ kind: "item", id: 1, denominator: 1 }] });
  const x = 1, y = m.height - 2;
  m.encounters = { troops: [], rate: 0 };
  m.events = [Object.assign(D.newEvent(1, x + 1, y, "Slime"), { pages: [slime, gone] })];
  for (const ln of Object.keys(m.layers)) if (ln !== "ground") m.layers[ln] = m.layers[ln].map(() => 0);
  m.layers.ground = m.layers.ground.map(() => window.Assets.T.grass);
  delete m.build; delete m.layersAdv; delete m.zones; m.passOv = m.layers.ground.map(() => 0);
  m.hd2d = { enabled: true };
  Object.assign(p.system, { startMapId: m.id, startX: x, startY: y, startDir: 2, startGold: 1204 });
  return p;
}

async function play(page, make, arg) {
  await page.goto("/play.html");
  await page.waitForFunction(() => window.DataDefaults && window.Assets);
  await page.evaluate(([base, src, a]) => {
    const p = (0, eval)("(" + base + ")")();
    (0, eval)("(" + src + ")")(p, a);
    localStorage.setItem("rpgatlas_project", JSON.stringify(p));
  }, [corner.toString(), make.toString(), arg]);
  await page.reload();
  await page.getByText("New Game", { exact: true }).click();
  await expect(page.locator(".titlewin")).toHaveCount(0);
}
const hero = (page) => page.evaluate(() => { const a = window.Atlas.game.party()[0]; return a ? { hp: a.hp, name: a.name } : null; });

test("a hunter comes for the hero, who guards, uses a skill and wins", async ({ page }) => {
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  await play(page, (p) => {
    const e = p.maps[0].events[0], page1 = e.pages[0];
    e.x += 4;
    e.pages = [page1];
    page1.combat = { enabled: true, enemyId: p.enemies[0].id, own: { kind: "chaser", hp: 60 }, rewards: true, runs: true, gone: "ever" };
    page1.commands = [{ t: "gold", op: "add", val: 5 }];
    p.system.abs = { hud: "map" };
  });
  const hud = page.locator(".fight-hud");
  await expect(hud).toBeVisible();
  await expect(hud).toContainText("Guard");
  await expect(hud).toContainText("Dodge");
  const exp = () => page.evaluate(() => window.Atlas.game.party()[0].exp), before = await exp();
  const start = (await hero(page)).hp;
  // It comes to him by itself. Behind the guard he loses little or nothing.
  await page.keyboard.down("c");
  await page.waitForTimeout(4000);
  await page.keyboard.up("c");
  expect((await hero(page)).hp).toBeGreaterThan(start / 2);
  await expect(async () => {
    await page.keyboard.press("1", { delay: 60 });
    await page.keyboard.press("f", { delay: 60 });
    expect(await exp()).toBe(before + 7);
  }).toPass({ timeout: 15_000 });
  // Its gold, and the gold from the commands that run when it is beaten: a moment
  // later, and a menu opened in between would show what there was before.
  await expect.poll(() => page.evaluate(() => window.Atlas.game.state().gold)).toBe(1239);
  await page.waitForTimeout(300);
  await page.keyboard.press("Escape", { delay: 80 });
  await expect(page.locator(".uilayer")).toContainText("1239");
  expect(errors).toEqual([]);
});

test("holding the attack key strikes once, gathers strength, and strikes hard on letting go", async ({ page }) => {
  await play(page, (p) => {
    const page1 = p.maps[0].events[0].pages[0];
    p.maps[0].events[0].pages = [page1];
    page1.combat = { enabled: true, enemyId: p.enemies[0].id, own: { kind: "dummy", hp: 99999 } };
    // Slimes split in two when hit. A training dummy never does.
    p.enemies[0].traits = [{ type: "special", key: "splitChance", value: 100 }];
  });
  await page.evaluate(() => {
    const { Sfx } = window.RPGAtlasDeps, was = Sfx.playAt;
    window.heard = [];
    Sfx.playAt = function (name, pan, vol, rate) { if (name === "miss" || name === "charge") window.heard.push(name === "miss" && rate < 1 ? "strong" : name); return was.apply(this, arguments); };
  });
  // Playwright sends the repeats a held key really makes when down() is called again.
  const hold = async (ms) => {
    await page.evaluate(() => { window.heard.length = 0; });
    for (const end = Date.now() + ms; ;) { await page.keyboard.down("f"); if (Date.now() >= end) break; await page.waitForTimeout(30); }
  };
  const heard = () => page.evaluate(() => window.heard.join());
  await expect(page.locator(".fight-hud")).toBeVisible();
  await hold(2200);
  expect(await heard()).toBe("miss,charge");
  await page.keyboard.up("f");
  await expect.poll(heard).toBe("miss,charge,strong");
  await page.waitForTimeout(900);
  // Let go too early: only the one stroke.
  await hold(0);
  await page.keyboard.up("f");
  await page.waitForTimeout(900);
  expect(await heard()).toBe("miss");
  // A menu in between ends it: letting go there must not strike afterwards.
  await hold(2200);
  await page.keyboard.press("Escape", { delay: 80 });
  await page.waitForTimeout(300);
  await page.keyboard.up("f");
  await page.keyboard.press("Escape", { delay: 80 });
  await page.waitForTimeout(700);
  expect(await heard()).toBe("miss,charge");
});

test("when the last hero falls on the map, the game is over", async ({ page }) => {
  await play(page, (p) => {
    const page1 = p.maps[0].events[0].pages[0];
    p.maps[0].events[0].pages = [page1];
    p.system.party = p.system.party.slice(0, 1);
    Object.assign(p.enemies[0].stats, { atk: 999 });
    page1.combat = { enabled: true, enemyId: p.enemies[0].id, own: { kind: "chaser", hp: 9999 } };
  });
  await expect(page.locator(".uilayer, body").first()).toContainText(/game over/i, { timeout: 20_000 });
});

test("beating a map enemy pays EXP, gold and finds, and clears the way", async ({ page }) => {
  await page.goto("/play.html");
  await page.waitForFunction(() => window.DataDefaults && window.Assets);
  await page.evaluate((src) => { localStorage.setItem("rpgatlas_project", JSON.stringify((0, eval)("(" + src + ")")())); }, corner.toString());
  await page.reload();
  await page.getByText("New Game", { exact: true }).click();
  await expect(page.locator(".titlewin")).toHaveCount(0);
  const now = () => page.evaluate(() => ({ exp: window.Atlas.game.party()[0]?.exp, x: window.Atlas.atlas.player?.x }));
  await expect.poll(async () => (await now()).exp).toBeGreaterThanOrEqual(0);
  const { exp } = await now();
  await expect(async () => {
    await page.keyboard.press("f", { delay: 80 });
    expect((await now()).exp).toBe(exp + 7);
  }).toPass({ timeout: 10_000 });
  await page.keyboard.down("ArrowRight"); // held: the last stroke has to finish first
  await expect.poll(async () => (await now()).x).toBeGreaterThanOrEqual(2);
  await page.keyboard.up("ArrowRight");
  await page.keyboard.press("Escape", { delay: 80 });
  await expect(page.locator(".uilayer")).toContainText("1234");
});
