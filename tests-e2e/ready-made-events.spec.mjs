/* RPGAtlas — tests-e2e/ready-made-events.spec.mjs
   The Studio's ready-made events: what their windows show, and that a quest
   given by a Quest Giver can really be finished. GPL-3.0-or-later. */

import { test, expect } from "@playwright/test";

test.use({ storageState: { cookies: [], origins: [] }, viewport: { width: 1400, height: 860 } });

/** A flat 20x14 meadow with a wooden block on it, and one quest. */
function meadow() {
  const D = window.DataDefaults, T = window.Assets.T;
  const p = D.newProject(), m = p.maps[0];
  const W = 20, H = 14, n = W * H, zeros = () => Array(n).fill(0);
  Object.assign(m, {
    width: W, height: H, events: [], shadows: zeros(), passOv: zeros(), heights: zeros(), regions: zeros(), lights: [],
    encounters: { troops: [], rate: 0 },
    layers: { ground: Array(n).fill(T.grass), decor: zeros(), decor2: zeros(), over: zeros() },
    hd2d: { enabled: true, tilt: 50, ambient: 1, shadows: 0.4 },
    build: { pieces: [{ id: 1, kind: "block", name: "Crate", x: 2, y: 2, z: 0, w: 2, d: 2, h: 1, top: T.crate, front: T.crate }] },
  });
  delete m.layersAdv; delete m.zones;
  p.quests = [{
    id: 1, name: "Slime Trouble", shortDesc: "", desc: "", category: "side", visible: true, startReqs: [], failConditions: [], failEffects: [], failText: "",
    objectives: [{ kind: "kill", label: "Defeat the slimes", enemyId: 1, count: 2 }], rewards: [{ kind: "gold", amount: 200 }],
    nextQuestIds: [], autoStartNext: false, allowRestartOnFail: false, canAbandon: false,
  }];
  p.commonEvents = []; p.system.startMapId = m.id; p.system.startX = 4; p.system.startY = 7;
  return p;
}

const saved = (page) => page.evaluate(() => JSON.parse(localStorage.getItem("rpgatlas_project")));
const box = (page) => page.locator(".modal").last();
const press = (page, name) => box(page).getByRole("button", { name, exact: true }).click();
const fieldOf = (page, label, kind) => box(page).locator(".fld", { hasText: label }).locator(kind).first();

async function openEvents(page) {
  await page.goto("/play.html");
  await page.waitForFunction(() => window.DataDefaults && window.Assets);
  await page.evaluate((src) => {
    localStorage.setItem("rpgatlas_project", JSON.stringify((0, eval)("(" + src + ")")()));
  }, meadow.toString());
  await page.goto("/index.html");
  await expect(page.locator("#save-ind")).toBeVisible({ timeout: 20_000 });
  await page.click("[data-task=events]");
}
/** Choose a ready-made event and click the middle of the map. */
async function place(page, name, across = 0.55) {
  await page.locator(".quick").getByRole("button", { name, exact: true }).click();
  const stage = await page.locator("#stage").boundingBox();
  await page.mouse.click(stage.x + stage.width * across, stage.y + stage.height * 0.62);
  await expect(box(page)).toBeVisible();
}
/** The one event on the map, once the editor has saved it. */
async function onlyEvent(page) {
  await expect.poll(async () => (await saved(page)).maps[0].events.length, { timeout: 15_000 }).toBe(1);
  return (await saved(page)).maps[0].events[0];
}

test("a chest names the treasure inside", async ({ page }) => {
  await openEvents(page);
  await place(page, "Chest");
  await fieldOf(page, "Entry", "select").selectOption({ index: 1 });
  await fieldOf(page, "Amount", "input").fill("3");
  await press(page, "Create");
  const event = await onlyEvent(page), item = (await saved(page)).items[1];
  expect(event.pages[0].commands.find((c) => c.t === "text").text).toBe(`Found \\item[${item.id}] ×3!`);
});

test("a page's variable condition shows the comparison it really uses", async ({ page }) => {
  await openEvents(page);
  const stage = await page.locator("#stage").boundingBox();
  await page.mouse.dblclick(stage.x + stage.width * 0.55, stage.y + stage.height * 0.62);
  await expect(box(page)).toBeVisible();
  const [variable, compare] = [0, 1].map((i) => box(page).locator(".cond-var select").nth(i));
  await expect(compare).toHaveValue(">=");
  await variable.selectOption("1");
  await compare.selectOption("<=");
  await press(page, "OK");
  expect((await onlyEvent(page)).pages[0].cond).toMatchObject({ varId: 1, cmp: "<=" });
});

test("the shop's goods are listed by kind and name", async ({ page }) => {
  await openEvents(page);
  await place(page, "Shopkeeper");
  await box(page).locator("select").filter({ hasText: "Weapon" }).first().selectOption("weapon");
  await box(page).getByRole("button", { name: "+ add" }).click();
  const weapon = (await saved(page)).weapons[0].name;
  await expect(box(page).locator(".minirow").first()).toContainText("Weapon: " + weapon);
});

test("the Pick destination window shows the 3D pieces on the map", async ({ page }) => {
  await openEvents(page);
  await place(page, "Door");
  await box(page).getByText(/Pick destination/).click();
  const canvas = page.locator(".locpick-scroll canvas");
  await expect(canvas).toBeVisible();
  // The crate is brown (more red than green), the meadow around it is green.
  const redder = await canvas.evaluate((c) => {
    const size = c.width / 20, at = (x, y) => {
      const d = c.getContext("2d").getImageData(Math.round(x * size), Math.round(y * size), Math.round(size), Math.round(size)).data;
      let sum = 0; for (let i = 0; i < d.length; i += 4) sum += d[i] - d[i + 1]; return sum / (d.length / 4);
    };
    return { crate: at(2.5, 2.5), grass: at(12, 10) };
  });
  expect(redder.crate).toBeGreaterThan(0);
  expect(redder.grass).toBeLessThan(0);
});

test("a ready-made Switch opens a ready-made Gate, once and for good", async ({ page }) => {
  await openEvents(page);
  await place(page, "Switch");
  await expect(fieldOf(page, "What it does", "select")).toHaveValue("1"); // it says "Turns it ON"
  const chosen = box(page).locator('.fld:has(> span:text-is("Switch")) select');
  await chosen.selectOption("7");
  await fieldOf(page, "New name for it", "input").fill("Cellar is open");
  await fieldOf(page, "When it is turned on", "input").fill("Click!");
  await press(page, "Create");
  await place(page, "Gate", 0.4);
  await chosen.selectOption("7");
  await press(page, "Create");
  await expect.poll(async () => (await saved(page)).maps[0].events.length, { timeout: 15_000 }).toBe(2);
  const game = await saved(page), [lever, gate] = game.maps[0].events;
  expect(game.system.switches[6]).toBe("Cellar is open");
  expect([lever.pages[0].charset, gate.pages[0].charset]).toEqual(["lever", "gate_iron"]);
  // The hero stands between them: the lever to the right, the gate above.
  Object.assign(lever, { x: 6, y: 8 }); Object.assign(gate, { x: 5, y: 7 });
  Object.assign(game.system, { startX: 5, startY: 8, startDir: 2 });
  await page.evaluate((p) => { window.name = p; }, JSON.stringify(game));
  await page.goto("/play.html");
  await page.evaluate(() => localStorage.setItem("rpgatlas_project", window.name));
  await page.reload();
  await page.getByText("New Game", { exact: true }).click();
  await expect(page.locator(".titlewin")).toHaveCount(0);
  const state = (fn) => page.evaluate(`(${fn})(window.Atlas.game.state())`);
  const walk = async (key) => { await page.keyboard.down(key); await page.waitForTimeout(500); await page.keyboard.up(key); };
  await walk("ArrowUp");
  expect(await state((g) => g.player.y)).toBe(8); // shut
  await walk("ArrowRight");
  await page.keyboard.press("Enter");
  const message = page.locator(".msgwin");
  await expect(message).toContainText("Click!");
  expect(await state((g) => g.switches[7])).toBe(true);
  await expect(message).toHaveClass(/msg-done/);
  await page.keyboard.press("Enter");
  await expect(message).toHaveCount(0);
  await expect(async () => { await walk("ArrowUp"); expect(await state((g) => g.player.y)).toBeLessThan(8); }).toPass({ timeout: 10_000 });
});

test("a Quest Giver's quest can be finished, and pays out once", async ({ page }) => {
  await openEvents(page);
  await place(page, "Quest Giver");
  await fieldOf(page, "when giving the quest", "input").fill("Please help us!");
  await fieldOf(page, "while it isn't done", "input").fill("Still there!");
  await fieldOf(page, "when it's done", "input").fill("You did it!");
  await press(page, "Create");
  const event = await onlyEvent(page);

  // Play it: stand right below them, facing up.
  await page.evaluate(({ x, y }) => {
    const p = JSON.parse(localStorage.getItem("rpgatlas_project"));
    Object.assign(p.system, { startX: x, startY: y + 1, startDir: 3 });
    window.name = JSON.stringify(p);
  }, event);
  await page.goto("/play.html");
  await page.evaluate(() => localStorage.setItem("rpgatlas_project", window.name));
  await page.reload();
  await page.getByText("New Game", { exact: true }).click();
  await expect(page.locator(".titlewin")).toHaveCount(0);
  const state = (fn) => page.evaluate(`(${fn})(window.Atlas.game.state())`);
  /** Talk to them, and collect every message until they stop. */
  async function talk() {
    const said = [], message = page.locator(".msgwin");
    await page.keyboard.press("ArrowUp");
    await expect(async () => {
      if (!(await message.isVisible())) await page.keyboard.press("Enter");
      await expect(message).toBeVisible({ timeout: 600 });
    }).toPass({ timeout: 10_000 });
    for (let i = 0; i < 40 && (await message.isVisible()); i++) {
      // Letters appear one by one: read the message once it stops growing.
      let text = "", before = null;
      while (text !== before) {
        before = text;
        await page.waitForTimeout(200);
        text = (await message.isVisible()) ? (await message.innerText()).trim() : before;
      }
      said.push(text);
      await page.keyboard.press("Enter");
      await page.waitForTimeout(150);
    }
    return said.join(" | ");
  }
  expect(await talk()).toContain("Please help us!");
  expect(await state((g) => g.quests["1"].status)).toBe("active");
  const gold = await state((g) => g.gold);
  // Too early: nothing is handed over.
  expect(await talk()).toContain("Still there!");
  expect(await state((g) => g.gold)).toBe(gold);
  // Both slimes beaten.
  await state((g) => { g.quests["1"].objectives[0].current = 2; });
  const thanks = await talk();
  expect(thanks).toContain("200");
  expect(thanks).toContain("You did it!");
  expect(await state((g) => g.quests["1"].status)).toBe("completed");
  expect(await state((g) => g.gold)).toBe(gold + 200);
  // Coming back later is friendly, and free.
  expect(await talk()).toContain("You did it!");
  expect(await state((g) => g.gold)).toBe(gold + 200);
});
