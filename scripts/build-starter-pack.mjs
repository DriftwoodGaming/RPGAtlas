/* RPGAtlas — scripts/build-starter-pack.mjs
   Regenerates the bundled "Driftwood Starter" asset pack (Phase 6 Stage E):
   real PNG/WAV files rendered from the engine's own procedural generators, so
   the pack is license-clean (project-generated, CC0-dedicated) and works
   offline. Images render through js/assets.js and audio through js/sfx.js inside
   headless Chromium (the repo's Playwright dependency). Output: img/packs/driftwood-starter/* + img/packs/index.json.

   Run: node scripts/build-starter-pack.mjs
   GPL-3.0-or-later (see LICENSE). */

import { chromium } from "@playwright/test";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const outDir = join(root, "img", "packs", "driftwood-starter");
mkdirSync(outDir, { recursive: true });

// ---------------------------------------------------------------------------
// Images via js/assets.js in headless Chromium
// ---------------------------------------------------------------------------

async function renderImages() {
  // The painters first, then the registry that uses them (same as index.html).
  const scripts = ["art-core", "art-tiles", "art-tiles-land", "art-tiles-things", "art-people", "art-battlers", "art-monsters", "assets"]
    .map((name) => readFileSync(join(root, "js", name + ".js"), "utf8"));
  const browser = await chromium.launch();
  const page = await browser.newPage();
  await page.setContent("<!DOCTYPE html><html><body></body></html>");
  for (const content of scripts) await page.addScriptTag({ content });

  const images = await page.evaluate(() => {
    const A = window.Assets;
    const out = {};
    const dataUrl = (canvas) => canvas.toDataURL("image/png");
    const recolor = (src, hue, sat = 1, bright = 1) => {
      const c = document.createElement("canvas");
      c.width = src.width;
      c.height = src.height;
      const g = c.getContext("2d");
      g.imageSmoothingEnabled = false;
      g.filter = `hue-rotate(${hue}deg) saturate(${sat}) brightness(${bright})`;
      g.drawImage(src, 0, 0);
      return c;
    };

    // --- tiles: hue-shifted takes on the walkable terrain set -------------
    const tileByName = (name) => {
      const i = A.tiles.findIndex((t) => t && t.name === name);
      return i > 0 ? A.tileCanvas(i) : null;
    };
    const tilePlan = [
      ["Grass", "autumn-grass.terrain", 300, 0.9, 1.0],
      ["Grass", "ashen-grass.terrain", 0, 0.15, 0.9],
      ["Grass", "spring-grass.terrain", 40, 1.25, 1.1],
      ["Flowers", "autumn-flowers.pass", 300, 0.95, 1.0],
      ["Flowers", "frost-flowers.pass", 180, 0.8, 1.15],
      ["Tall Grass", "crimson-tallgrass.pass", 260, 1.0, 0.95],
      ["Tall Grass", "golden-tallgrass.pass", 45, 1.2, 1.1],
      ["Sand", "ash-dunes.terrain", 0, 0.2, 0.8],
      ["Sand", "rose-dunes.terrain", 320, 0.7, 1.0],
      ["Stone Path", "moss-path.pass", 90, 0.8, 0.95],
      ["Stone Path", "sun-path.pass", 40, 1.0, 1.15],
      ["Water", "abyss-water", 260, 1.1, 0.75],
    ];
    for (const [src, name, hue, sat, bright] of tilePlan) {
      const canvas = tileByName(src);
      if (canvas) out["tilesets/" + name + ".png"] = dataUrl(recolor(canvas, hue, sat, bright));
    }

    // --- charsets: four generated villagers via the chargen pipeline ------
    const villagers = [
      ["pack-villager-rose", { skin: "#e8b88a", hair: "#7a4a2a", style: "long", shirt: "#c05070", pants: "#3a4a6a", hat: "#7a3a4a" }],
      ["pack-villager-moss", { skin: "#c99a6b", hair: "#2a2a2a", style: "short", shirt: "#4a7a3a", pants: "#5a4a3a", hat: "#3a5a2a" }],
      ["pack-villager-sky", { skin: "#f0c8a0", hair: "#c0a040", style: "spiky", shirt: "#4a7ac0", pants: "#2a3a5a", hat: "#3a5a8a" }],
      ["pack-elder-dune", { skin: "#a97a4b", hair: "#d8d8d8", style: "bald", shirt: "#8a6a3a", pants: "#4a3a2a", hat: "#6a5a3a" }],
    ];
    for (const [name, params] of villagers) {
      const idx = A.registerHuman("pack_" + name, name, params);
      out["characters/" + name + ".png"] = dataUrl(A.charSheetCanvas(idx));
    }

    // --- battlers: recolored takes on three procedural enemies ------------
    const battlers = [
      ["frost-slime", "slime", "#7ac0e8"],
      ["ember-wolf", "wolf", "#e07a40"],
      ["gloom-golem", "golem", "#6a5a8a"],
    ];
    for (const [name, type, color] of battlers) {
      out["enemies/" + name + ".png"] = dataUrl(A.enemyCanvas(type, color, 264));
    }
    return out;
  });

  await browser.close();
  return images;
}

// ---------------------------------------------------------------------------
// Audio via js/sound-*.js + js/sfx.js, played by the engine itself
// ---------------------------------------------------------------------------

const RATE = 24000;

/** 16-bit mono PCM WAV. */
function wav(samples) {
  const buf = Buffer.alloc(44 + samples.length * 2);
  buf.write("RIFF", 0); buf.writeUInt32LE(36 + samples.length * 2, 4); buf.write("WAVEfmt ", 8);
  buf.writeUInt32LE(16, 16); buf.writeUInt16LE(1, 20); buf.writeUInt16LE(1, 22);
  buf.writeUInt32LE(RATE, 24); buf.writeUInt32LE(RATE * 2, 28); buf.writeUInt16LE(2, 32); buf.writeUInt16LE(16, 34);
  buf.write("data", 36); buf.writeUInt32LE(samples.length * 2, 40);
  samples.forEach((v, i) => buf.writeInt16LE(Math.round(Math.max(-1, Math.min(1, v)) * 32767), 44 + i * 2));
  return buf;
}

async function renderAudio() {
  const scripts = ["sound-core", "sound-effects", "sound-ambience", "sound-instruments", "sound-songs", "sfx"]
    .map((name) => readFileSync(join(root, "js", name + ".js"), "utf8"));
  const browser = await chromium.launch();
  const page = await browser.newPage();
  await page.addScriptTag({ content: scripts.join("\n") });
  const render = (name, bars) => page.evaluate(async ({ name, bars, rate }) => {
    // Songs: `bars` bars from where the song repeats, with what follows them faded into
    // the beginning, so the file loops without a gap. The rest is taken whole.
    const FADE = 0.15;
    const song = bars && window.SoundSongs.compile(name);
    const from = song ? song.loopAt : 0, seconds = song ? bars * song.barSeconds : 0;
    const full = await window.Sfx.renderToBuffer(name, song ? from + seconds + FADE + 0.05 : 0, !song);
    const length = Math.round((song ? seconds + FADE : full.duration) * rate);
    const off = new OfflineAudioContext(1, length, rate), src = off.createBufferSource();
    src.buffer = full; src.connect(off.destination); src.start(0, from);
    const out = Array.from((await off.startRendering()).getChannelData(0));
    if (!song) return out;
    const tail = out.splice(Math.round(seconds * rate));
    tail.forEach((v, i) => { const w = i / tail.length; out[i] = out[i] * w + v * (1 - w); });
    return out;
  }, { name, bars, rate: RATE });
  const audio = [
    ["driftwood-theme", "bgm", await render("sea", 16)],
    ["deepwood-theme", "bgm", await render("forest", 8)],
    ["rain-ambience", "bgs", await render("builtin:rain")],
    ["victory-fanfare", "me", await render("victory")],
    ["signal-chime", "se", await render("notify")],
  ];
  await browser.close();
  return audio;
}

// ---------------------------------------------------------------------------
// Build
// ---------------------------------------------------------------------------

const images = await renderImages();
const files = [];

for (const [rel, dataUrl] of Object.entries(images)) {
  const [type, file] = rel.split("/");
  const name = file.replace(/\.png$/, "");
  writeFileSync(join(outDir, type + "." + file), Buffer.from(dataUrl.split(",")[1], "base64"));
  // Registry-relative URLs: the Packs tab resolves them against the
  // registry's own location, so remote registries can host files beside
  // their index.json the same way.
  files.push({ type, name, url: "driftwood-starter/" + type + "." + file });
}

for (const [name, kind, samples] of await renderAudio()) {
  writeFileSync(join(outDir, "audio." + name + ".wav"), wav(samples));
  files.push({ type: "audio", name, kind, url: "driftwood-starter/audio." + name + ".wav" });
}

const registryPath = join(root, "img", "packs", "index.json");
let index = { packs: [] };
try { index = JSON.parse(readFileSync(registryPath, "utf8")); } catch { /* first build */ }
const pack = {
  id: "driftwood-starter",
  name: "Driftwood Starter",
  desc: "HD-2D-ready terrain recolors, four generated villagers, three battlers, and a small soundtrack (two looping songs, rain, a victory fanfare, and a chime). Generated from RPGAtlas's own art and sound — CC0, no attribution needed.",
  license: "CC0",
  version: 1,
  files,
};
index.packs = [pack, ...(Array.isArray(index.packs) ? index.packs : []).filter((item) => item.id !== pack.id)];
writeFileSync(registryPath, JSON.stringify(index, null, 1));
console.log("Driftwood Starter: " + files.length + " files → img/packs/driftwood-starter/");
