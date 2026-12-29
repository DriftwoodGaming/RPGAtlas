/* RPGAtlas — tests-e2e/sound.spec.mjs
   The built-in sound, measured in a real browser: an analyser on the mixer's output has to
   see songs, effects and background sounds, and the Audio Manager has to play and stop them.
   GPL-3.0-or-later. */

import { test, expect } from "@playwright/test";
import { gotoWithAtlasQuest, atlasQuestJson } from "./fixtures/atlas-quest.mjs";

/** Loudest level one of the mixer's channels reaches within `ms`. */
const level = (page, bus, ms = 1200) => page.evaluate(async ([name, time]) => {
  const buses = window.Sfx.getBuses(), meter = buses.actx.createAnalyser(), data = new Float32Array(2048);
  meter.fftSize = 2048;
  buses[name].connect(meter);
  let loudest = 0;
  for (const end = performance.now() + time; performance.now() < end;) {
    meter.getFloatTimeDomainData(data);
    loudest = Math.max(loudest, Math.sqrt(data.reduce((s, v) => s + v * v, 0) / data.length));
    await new Promise((r) => setTimeout(r, 25));
  }
  buses[name].disconnect(meter);
  return loudest;
}, [bus, ms]);

function watchErrors(page) {
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  page.on("console", (m) => {
    if (/\[audio\]/.test(m.text()) || (m.type() === "error" && !/Failed to load resource/.test(m.text()))) errors.push(m.text());
  });
  return errors;
}

test("the player hears music, background sound, effects and jingles", async ({ page }) => {
  const errors = watchErrors(page);
  await gotoWithAtlasQuest(page, "/play.html");
  await expect(page.locator(".titlemenu")).toBeVisible();
  await page.mouse.click(5, 5); // browsers stay silent until the page is touched
  await expect.poll(() => level(page, "bgm", 400), { timeout: 15_000 }).toBeGreaterThan(0.004);
  expect(await page.evaluate(() => window.Music.current)).toBe("title");

  await page.getByText("New Game", { exact: true }).click();
  await expect.poll(() => page.evaluate(() => window.Music.current)).toBe("town");
  await expect.poll(() => page.evaluate(() => window.AtlasAudioDeck.deckState().ambience.map((a) => a.key)), { timeout: 15_000 }).toEqual(["builtin:forest"]);
  await expect.poll(() => level(page, "bgs", 800), { timeout: 15_000 }).toBeGreaterThan(0.0005);

  await page.evaluate(() => window.Sfx.play("explosion"));
  expect(await level(page, "se")).toBeGreaterThan(0.01);
  await page.evaluate(() => window.Sfx.play("victory"));
  await expect.poll(() => level(page, "me", 400), { timeout: 10_000 }).toBeGreaterThan(0.005);

  // Leaving a song and coming back to where it was, as after a battle.
  const resumed = await page.evaluate(async () => {
    window.Sfx.stopSe();
    window.Music.play("battle");
    await new Promise((r) => setTimeout(r, 1500));
    window.Music.play("town", 200, { seek: 30 });
    for (let i = 0; i < 80 && !(window.Music.position() > 30); i++) await new Promise((r) => setTimeout(r, 100));
    return window.Music.position();
  });
  expect(resumed).toBeGreaterThan(29);
  expect(resumed).toBeLessThan(40);
  expect(errors).toEqual([]);
});

test("weather is heard on a map with no background sound, unless switched off", async ({ page }) => {
  await page.addInitScript((json) => {
    const project = JSON.parse(json);
    for (const m of project.maps) delete m.ambience;
    localStorage.setItem("rpgatlas_project", JSON.stringify(project));
  }, atlasQuestJson());
  await page.goto("/play.html");
  await page.getByText("New Game", { exact: true }).click();
  await expect(page.locator(".titlewin")).toHaveCount(0);
  const playing = () => page.evaluate(() => window.AtlasAudioDeck.deckState().ambience.map((a) => a.key));
  await expect.poll(() => page.evaluate(() => window.Music.current)).toBe("town");
  await page.evaluate(() => window.Atlas.weather("storm", 9));
  await expect.poll(playing, { timeout: 15_000 }).toEqual(["builtin:storm"]);
  await page.evaluate(() => window.Atlas.weather("none"));
  await expect.poll(playing).toEqual([]);
});

test("the Audio Manager plays, layers and stops the built-in sound", async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto("/index.html");
  await expect(page.locator("#save-ind")).toBeVisible({ timeout: 20_000 });
  await page.locator("#menus .menu-label", { hasText: "Tools" }).dispatchEvent("mousedown");
  await page.locator(".menu-drop .menu-item", { hasText: "Audio Manager" }).click();
  const box = page.locator(".modal", { hasText: "Audio Manager" });

  const sea = box.getByRole("button", { name: /Sea: Fair Winds/ }).first();
  await sea.click();
  await expect(sea).toHaveAttribute("aria-pressed", "true");
  await expect.poll(() => level(page, "bgm", 400), { timeout: 15_000 }).toBeGreaterThan(0.004);

  await box.getByRole("button", { name: "Sound effects", exact: true }).click();
  expect(await box.locator(".audio-grid button").count()).toBeGreaterThan(60);
  // Stop everything stays in reach however far the list is scrolled.
  await box.locator(".audio-grid button").last().scrollIntoViewIfNeeded();
  await expect(box.getByRole("button", { name: "■ Stop everything" })).toBeInViewport();
  await box.getByRole("button", { name: "Background sounds", exact: true }).click();
  const rain = box.locator(".audio-grid button").first();
  await rain.click();
  await box.locator(".audio-grid button").nth(2).click();
  await expect.poll(() => page.evaluate(() => window.AtlasAudioDeck.deckState().ambience.length), { timeout: 15_000 }).toBe(2);
  // Another tab and back: the lights still tell the truth.
  await box.getByRole("button", { name: "Music", exact: true }).click();
  await expect(sea).toHaveAttribute("aria-pressed", "true");

  await box.getByRole("button", { name: "■ Stop everything" }).click();
  await expect(sea).toHaveAttribute("aria-pressed", "false");
  await expect.poll(() => page.evaluate(() => [window.Music.current, window.AtlasAudioDeck.deckState().ambience.length])).toEqual([null, 0]);
  expect(errors).toEqual([]);
});

test("a recorded song plays, starts over on the beat, and hands over to a built-in one", async ({ page }) => {
  const errors = watchErrors(page);
  await page.addInitScript((json) => {
    const project = JSON.parse(json);
    project.system.music = { ...project.system.music, title: "ost:crossed-blades" };
    localStorage.setItem("rpgatlas_project", JSON.stringify(project));
  }, atlasQuestJson());
  await page.goto("/play.html");
  await expect(page.locator(".titlemenu")).toBeVisible();
  await page.mouse.click(5, 5);
  await expect.poll(() => level(page, "bgm", 400), { timeout: 15_000 }).toBeGreaterThan(0.01);
  // Two seconds before the end of the round: the next one takes over by itself.
  const loop = await page.evaluate(() => {
    const song = window.Sfx.recording("ost:crossed-blades");
    window.Music.play(song.key, 0, { seek: song.loop - 2 });
    return song.loop;
  });
  await expect.poll(() => page.evaluate(() => window.Music.position())).toBeGreaterThan(loop - 2.5);
  await expect.poll(() => page.evaluate(() => window.Music.position()), { timeout: 10_000 }).toBeLessThan(10);
  expect(await level(page, "bgm", 400)).toBeGreaterThan(0.01);
  await page.evaluate(() => window.Music.play("town", 200));
  await expect.poll(() => page.evaluate(() => [window.Music.current, window.AtlasAudioDeck.deckState().bgmKey])).toEqual(["town", null]);
  expect(errors).toEqual([]);
});

test("an exported game carries the recorded songs it uses, and no others", async ({ page }) => {
  await page.addInitScript((json) => {
    const project = JSON.parse(json);
    project.system.music = { ...project.system.music, title: "ost:lanterns-on-market-street" };
    localStorage.setItem("rpgatlas_project", JSON.stringify(project));
  }, atlasQuestJson());
  await page.goto("/index.html");
  await expect(page.locator("#save-ind")).toBeVisible({ timeout: 20_000 });
  await page.getByText("File", { exact: true }).click();
  await page.getByText("Export Standalone Game…").click();
  const wait = page.waitForEvent("download");
  await page.getByRole("button", { name: "Make Web Zip" }).click();
  const { readFileSync } = await import("node:fs");
  const zip = readFileSync(await (await wait).path()).toString("latin1");
  const names = [...zip.matchAll(/"name":"(ost:[a-z-]+)","src":"data:audio\/ogg;base64,/g)].map((m) => m[1]);
  expect(names).toEqual(["ost:lanterns-on-market-street"]);
});
