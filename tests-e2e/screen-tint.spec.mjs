/* RPGAtlas — tests-e2e/screen-tint.spec.mjs
   Tint Screen colors the picture and never covers it. A flat map is drawn on
   the same canvas as the tint; a 3D map lies on the WebGL canvas below it, so
   each kind has its own way there and both are held to the same arithmetic:
   every pixel of the tinted picture is worked out from the untinted one.
   GPL-3.0-or-later. */

import { test, expect } from "@playwright/test";
import { gotoWithAtlasQuest } from "./fixtures/atlas-quest.mjs";

test.use({ viewport: { width: 816, height: 624 } }); // the game's own size: one pixel is one pixel
// Five to seven full 3D pictures drawn without a graphics card: 25 seconds on a good day, more on a busy machine.
test.describe.configure({ timeout: 90_000 });

const DARK = [-52, -40, 6, 30]; // the tone that turned a 3D map into flat pale blue
const TIMER = { x: 364, y: 6, w: 88, h: 34 }; // the clock at the top, on a box the map shines through

const svg = (body) => "data:image/svg+xml," + encodeURIComponent(
  "<svg xmlns='http://www.w3.org/2000/svg' width='120' height='120'>" + body + "</svg>");
const picture = (id, x, body, opacity) =>
  ({ t: "showPic", id, name: svg(body), origin: 0, x, y: 420, scaleX: 100, scaleY: 100, opacity, blend: 0 });

const EVENTS = {
  // Solid, half see-through, and fading out to nothing at its rim. Not white: a
  // see-through white that a tint makes brighter still is a little less bright on
  // a 3D map, where the picture and the map below it are brightened one by one.
  pictures: [
    picture(1, 60, "<rect width='120' height='120' fill='#ff8800'/>", 255),
    picture(2, 220, "<rect width='120' height='120' fill='#000000'/>", 128),
    picture(3, 380, "<radialGradient id='g'><stop stop-color='#8090a0'/><stop offset='1' stop-color='#8090a0' stop-opacity='0'/></radialGradient>" +
      "<circle cx='60' cy='60' r='60' fill='url(#g)'/>", 255),
    { t: "timer", op: "start", seconds: 90 }, { t: "timer", op: "stop" },
  ],
  dark: [{ t: "tint", tone: DARK, frames: 0 }],
  sunset: [{ t: "tint", tone: [68, -34, -34, 0], frames: 0 }],
  gray: [{ t: "tint", tone: [0, 0, 0, 255], frames: 0 }],
  black: [{ t: "tint", tone: [-255, -255, -255, 0], frames: 0 }, { t: "balloon", target: "player", balloonId: 1 }],
  slowly: [{ t: "tint", tone: [-200, -200, -200, 0], frames: 90 }],
  clear: [{ t: "tint", tone: [0, 0, 0, 0], frames: 0 }],
  away: [{ t: "transfer", mapId: 1, x: 30, y: 20 }],
};
const names = Object.keys(EVENTS);

/** Start the game on a striped field where nothing moves by itself. */
async function play(page, hd, look = {}) {
  await gotoWithAtlasQuest(page, "/play.html", {
    transformProject: (p) => {
      const W = 60, H = 40, n = W * H, m = p.maps[0], flat = () => Array(n).fill(0);
      Object.assign(m, {
        width: W, height: H, events: [], lights: [], encounters: { troops: [], rate: 0 },
        layers: { ground: Array.from({ length: n }, (_, i) => (i % W) % 4 < 2 ? 1 : 3), decor: flat(), decor2: flat(), over: flat() },
        shadows: flat(), passOv: flat(), heights: flat(), regions: flat(),
        hd2d: { enabled: hd, tilt: 50, ambient: 1, lights: false, ...look },
      });
      delete m.layersAdv; delete m.zones; delete m.build; delete m.loop;
      Object.assign(p.system, { startMapId: m.id, startX: 30, startY: 20, minimap: false, autosave: true });
      p.commonEvents = names.map((name, i) => ({
        id: i + 1, name, trigger: "none", switchId: 0,
        commands: EVENTS[name].map((c) => (c.t === "transfer" ? { ...c, mapId: m.id } : c)),
      }));
      p.plugins.push({ id: 999, key: "tint_test", name: "Tint test", on: true, code: "window.callEvent = (id) => game.callCommonEvent(id);" });
      return p;
    },
  });
  await page.getByText("New Game", { exact: true }).click();
  await onMap(page);
}
async function onMap(page) {
  await page.waitForFunction(() => window.Atlas.atlas.scene === "map" && window.Atlas.atlas.player);
  await expect(page.locator(".titlewin")).toHaveCount(0);
  await page.addStyleTag({ content: ".uilayer { display: none !important; }" });
  await page.waitForTimeout(500); // the fade in
}
const call = (page, name) => page.evaluate((id) => { window.callEvent(id); }, names.indexOf(name) + 1);

/** The picture the player sees, kept in the page under `name`. */
async function shoot(page, name) {
  await page.waitForTimeout(150);
  const png = (await page.locator("#stage").screenshot()).toString("base64");
  await page.evaluate(async ([key, b64]) => {
    const img = new Image();
    img.src = "data:image/png;base64," + b64;
    await img.decode();
    const c = document.createElement("canvas");
    c.width = img.width; c.height = img.height;
    const g = c.getContext("2d");
    g.drawImage(img, 0, 0);
    (window.shots ||= {})[key] = g.getImageData(0, 0, c.width, c.height);
  }, [name, png]);
}
/** How far `after` is from `before` with `tone` on it, and how the two look. */
const compare = (page, before, after, tone) => page.evaluate(([a, b, t, clock]) => {
  const A = window.shots[a], B = window.shots[b], k = (Math.min(1, t[3] / 255)) * 0.5;
  const seen = { off: 0, worst: 0, clock: 0, digits: 0, light: 0, was: 0, spread: 0 };
  let n = 0, squares = 0;
  for (let i = 0; i < A.data.length; i += 4) {
    const x = (i / 4) % A.width, y = Math.floor(i / 4 / A.width);
    const inClock = x >= clock.x && x < clock.x + clock.w && y >= clock.y && y < clock.y + clock.h;
    const digit = inClock && A.data[i] > 250 && A.data[i + 1] > 225; // #ffe8a8, solid
    if (digit) seen.digits++;
    for (let c = 0; c < 3; c++) {
      const was = A.data[i + c], is = B.data[i + c];
      if (digit) seen.clock = Math.max(seen.clock, Math.abs(was - is));
      if (inClock) continue;
      const toned = Math.min(255, was * (255 + Math.min(0, t[c])) / 255 + Math.max(0, t[c]));
      const off = Math.abs(toned * (1 - k) + 128 * k - is);
      seen.off += off; seen.worst = Math.max(seen.worst, off);
      seen.light += is; seen.was += was; squares += is * is; n++;
    }
  }
  seen.off /= n; seen.light /= n; seen.was /= n;
  seen.spread = Math.sqrt(squares / n - seen.light ** 2);
  return seen;
}, [before, after, tone, TIMER]);

const KINDS = [
  ["a flat map", false, {}],
  ["a 3D map", true, {}],
  ["a 3D map with bloom, smooth edges and a vignette", true, { bloom: true, fxaa: true, vignette: 0.4 }],
];
for (const [kind, hd, look] of KINDS) {
  test(`Tint Screen colors ${kind} and what is drawn on it`, async ({ page }) => {
    const errors = [];
    page.on("pageerror", (err) => errors.push(String(err)));
    await play(page, hd, look);
    expect(await page.evaluate(() => !!document.querySelector("#glcanvas"))).toBe(hd);
    await call(page, "pictures");
    await page.waitForTimeout(300); // they load
    await shoot(page, "plain");
    for (const [name, tone] of [["dark", DARK], ["sunset", [68, -34, -34, 0]], ["gray", [0, 0, 0, 255]]]) {
      await call(page, name);
      await shoot(page, name);
      const seen = await compare(page, "plain", name, tone);
      if (name === "dark") expect(seen.light, "darker").toBeLessThan(seen.was - 5);
      expect(seen.spread, name + ": the map can still be seen").toBeGreaterThan(10);
      expect(seen.off, name + ": on average").toBeLessThan(1.5);
      expect(seen.worst, name + ": at the worst pixel").toBeLessThan(10);
      expect(seen.digits).toBeGreaterThan(40);
      expect(seen.clock, name + ": the time stays as bright as it was").toBeLessThan(6);
    }
    await call(page, "clear");
    await shoot(page, "clear");
    expect((await compare(page, "plain", "clear", [0, 0, 0, 0])).worst).toBe(0);
    expect(errors).toEqual([]);
  });
}

test("on a 3D map a tint comes slowly, leaves balloons readable, and is saved", async ({ page }) => {
  await play(page, true);
  await shoot(page, "plain");
  const light = async (name) => { await shoot(page, name); return (await compare(page, "plain", name, [0, 0, 0, 0])).light; };
  const full = await light("again");
  await call(page, "slowly");
  await page.waitForTimeout(400);
  const midway = await light("midway");
  await page.waitForTimeout(1800);
  const end = await light("end");
  expect(midway).toBeLessThan(full - 5);
  expect(end).toBeLessThan(midway - 5);
  expect(end).toBeGreaterThan(5);

  // Everything black, and a white balloon over the hero.
  await call(page, "black");
  await expect.poll(() => page.evaluate(() => {
    const d = document.getElementById("gamecanvas").getContext("2d").getImageData(0, 0, 816, 624).data;
    let white = 0;
    for (let i = 0; i < d.length; i += 4) if (d[i] > 250 && d[i + 1] > 250 && d[i + 2] > 250 && d[i + 3] > 250) white++;
    return white;
  }), { intervals: [50] }).toBeGreaterThan(150);

  // Walking into a map writes the Autosave.
  await call(page, "dark");
  await call(page, "away");
  await page.waitForTimeout(1200);
  await shoot(page, "dark");
  const dark = await compare(page, "dark", "dark", [0, 0, 0, 0]);
  await page.reload();
  await page.getByText("Continue", { exact: true }).click();
  await page.locator(".savewin").getByText("Autosave").click();
  await onMap(page);
  await shoot(page, "loaded");
  const loaded = await compare(page, "loaded", "loaded", [0, 0, 0, 0]);
  expect(loaded.light).toBeCloseTo(dark.light, 0);
  expect(loaded.light).toBeLessThan(full - 5);
  expect(loaded.spread).toBeGreaterThan(10);
});
