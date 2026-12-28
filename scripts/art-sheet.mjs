/* RPGAtlas — scripts/art-sheet.mjs
   Paints the built-in art onto big sheets to look at, and checks it on the way.
   All art here is code, so this is the way to see a change before it ships.

     npm run art:sheet                    everything
     npm run art:sheet -- effects         one sheet: pictures, effects, animations, monsters, walkers
     npm run art:sheet -- effects frost   only those whose name has "frost" in it, bigger

   The sheets land in art-sheets/ (not in git). A problem (an empty picture, one cut
   off at its edge, one that is slow to paint, an effect that never shows or is still
   there at its end) is listed and makes the command fail, so it works as a check too.
   GPL-3.0-or-later (see LICENSE). */
/* global AtlasArt, FX, RA */

import { chromium } from "@playwright/test";
import { build } from "esbuild";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const folder = join(root, "art-sheets");
const [only, find = ""] = process.argv.slice(2);
const SHEETS = ["pictures", "effects", "animations", "monsters", "walkers"];
if (only && !SHEETS.includes(only)) {
  console.error("There is no sheet called " + only + ". Choose one of: " + SHEETS.join(", "));
  process.exit(1);
}

const bundle = await build({
  stdin: {
    contents: 'export * from "./src/shared/effect-art"; export * from "./src/shared/battle-effects"; export * from "./src/shared/anim-snapshot";',
    resolveDir: root, loader: "ts",
  },
  bundle: true, write: false, format: "iife", globalName: "FX", logLevel: "error",
});
const browser = await chromium.launch();
/** A page of its own, so several sheets can be painted side by side. */
async function easel() {
  const page = await (await browser.newContext()).newPage();
  page.on("pageerror", (e) => { console.error(e); process.exitCode = 1; });
  await page.setContent("<body></body>");
  for (const file of ["art-core", "art-tiles", "art-people", "art-battlers", "art-monsters", "data"]) {
    if (file === "data") await page.addScriptTag({ content: "window.Assets = window.Assets || { T: {}, TILE: 48 };" });
    await page.addScriptTag({ content: readFileSync(join(root, "js", file + ".js"), "utf8") + (file === "data" ? "\n;window.RA = RA;" : "") });
  }
  await page.addScriptTag({ content: bundle.outputFiles[0].text });
  return page;
}
mkdirSync(folder, { recursive: true });

/* Runs in the page: paint one sheet, give back the picture and what is wrong with it. */
async function paint({ sheet, find, part, parts }) {
  const wrong = [], cells = [];
  const has = (key, name) => (key + " " + name).toLowerCase().includes(find.toLowerCase());
  const canvas = (w, h) => { const c = document.createElement("canvas"); c.width = w; c.height = h; return [c, c.getContext("2d", { willReadFrequently: true })]; };
  /** How much is painted, and does it touch the edge? */
  const look = (g, w, h) => {
    const d = g.getImageData(0, 0, w, h).data;
    let n = 0, edge = 0;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (d[(y * w + x) * 4 + 3] > 60) { n++; if (!x || !y || x === w - 1 || y === h - 1) edge++; }
    return { n, edge };
  };
  /** This page's share of the list. */
  const share = (list) => list.slice(Math.floor((list.length * part) / parts), Math.floor((list.length * (part + 1)) / parts));
  let cw = 150, ch = 168, cols = 10;
  if (sheet === "pictures") {
    for (const [key, art] of Object.entries(FX.ART)) {
      if (!has(key, art.name)) continue;
      const t = performance.now(), P = FX.paintArt(art, AtlasArt), ms = performance.now() - t, c = AtlasArt.canvasOf(P);
      const seen = look(c.getContext("2d"), c.width, c.height);
      if (seen.n < 300) wrong.push(key + ": almost nothing is painted");
      if (seen.edge > 40) wrong.push(key + ": cut off at its edge (" + seen.edge + " pixels)");
      if (ms > 160) wrong.push(key + ": slow to paint, " + Math.round(ms) + " ms");
      cells.push([key + " " + Math.round(ms) + "ms", (g) => g.drawImage(c, 8, 4, 134, 134)]);
    }
  } else if (sheet === "monsters") {
    const B = AtlasArt.battlers, size = find ? 264 : 134;
    if (find) { cw = 290; ch = 300; cols = 5; }
    for (const key of B.KINDS.concat(B.MORE)) {
      if (!has(key, B.label(key))) continue;
      const t = performance.now(), c = AtlasArt.canvasOf(B.monster(key, B.COLORS[key] || "#5aa84f", size)), ms = performance.now() - t;
      const seen = look(c.getContext("2d"), size, size);
      if (seen.edge > size * 0.12 && !["golem", "plant", "treant", "demon", "crab"].includes(key)) wrong.push(key + ": cut off at its edge (" + seen.edge + " pixels)");
      if (ms > (find ? 500 : 160)) wrong.push(key + ": slow to paint, " + Math.round(ms) + " ms");
      if (!B.COLORS[key]) wrong.push(key + ": has no colour of its own in COLORS");
      cells.push([B.label(key), (g) => g.drawImage(c, 8, 4)]);
    }
  } else if (sheet === "walkers") {
    // Every walking animal and monster: front, left, right and back, three steps each.
    cw = find ? 620 : 310; ch = find ? 430 : 230; cols = find ? 2 : 5;
    const k = find ? 2 : 1;
    for (const [key, name, draw, size = 1] of AtlasArt.people.CREATURES) {
      if (!has(key, name)) continue;
      const frames = [], N = Math.round(48 * size), t = performance.now();
      for (let dir = 0; dir < 4; dir++) for (let f = 0; f < 3; f++) {
        const P = AtlasArt.pen(N, N); draw(P, dir, f);
        const c = AtlasArt.canvasOf(P), seen = look(c.getContext("2d"), N, N);
        if (seen.n < 120) wrong.push(key + ": almost nothing is painted facing " + dir);
        if (seen.edge > 9) wrong.push(key + ": cut off at its edge facing " + dir + " (" + seen.edge + " pixels)");
        frames.push(c);
      }
      if (performance.now() - t > 600) wrong.push(key + ": slow to paint, " + Math.round(performance.now() - t) + " ms for its twelve frames");
      cells.push([name, (g) => {
        g.imageSmoothingEnabled = false; g.fillStyle = "#6a8a58"; g.fillRect(4, 4, cw - 8, ch - 28);
        frames.forEach((c, i) => { const d = Math.floor(i / 3), f = i % 3; g.drawImage(c, 8 + (d % 2) * 150 * k + f * 48 * k, 6 + (d >> 1) * 102 * k, 48 * k, 48 * k); });
      }]);
    }
  } else {
    // Effects over time, one row each; animations likewise, from their timelines.
    const steps = 8;
    cw = find ? 230 : 150; ch = find ? 250 : 160; cols = steps + 1;
    const rows = sheet === "effects"
      ? Object.entries(FX.EFFECTS).filter(([k, e]) => has(k, e.name)).map(([k, e]) => [k, e.name + " " + e.ms + "ms, lands " + e.hit, (g, at, to, p) => FX.drawEffect(g, { key: k, at, to, of: "star", seed: 5, sky: 0 }, p), e.hit]).filter(([k]) => k !== "bolt")
        // The bolt once for each thing it can be made of, and the pictures once for each way they move.
        .concat(FX.MADE_OF.concat([["star", "Star"], ["dagger", "Throwing knife"], ["heart", "Heart"]]).filter(([of, name]) => has("bolt " + of, name)).map(([of, name]) => ["bolt " + of, "Flying: " + name, (g, at, to, p) => FX.drawEffect(g, { key: "bolt", at: to, to: at, of, seed: 5 }, p), 0.9]))
        .concat(FX.MOTIONS.filter(([m, name]) => has("pictures " + m, name)).map(([motion, name]) => ["pictures " + motion, name, (g, at, to, p) => FX.drawEffect(g, { key: "pictures", at, to, of: "leaf", motion, seed: 5 }, p), 0.4]))
      : RA.stockAnimations().filter((a) => has(a.name, a.group || "")).map((a) => [a.id + " " + a.name, a.group || "", (g, at, to, p) => FX.drawAnimationAt(g, a, p, { target: at, source: to, w: 300, h: 320 }), 0.5]);
    for (const [key, note, draw] of share(rows)) {
      let most = 0, total = 0, frames = 0;
      const [, g] = canvas(300, 320), at = { x: 150, y: 190, foot: 240, w: 80, h: 96 }, to = { x: 30, y: 180, foot: 230, w: 60, h: 80 };
      for (let i = 0; i <= 24; i++) {
        g.clearRect(0, 0, 300, 320);
        const t = performance.now(); draw(g, at, to, i === 24 ? 0.99 : i / 25); total += performance.now() - t; frames++;
        const n = look(g, 300, 320).n;
        most = Math.max(most, n);
        if (i === 24 && n > 900 && !key.startsWith("bolt")) wrong.push(key + ": still " + n + " pixels at the end, it will vanish with a jump");
      }
      if (most < (key.startsWith("bolt") ? 250 : 700)) wrong.push(key + ": hardly shows, " + most + " pixels at most");
      if (total / frames > 14) wrong.push(key + ": slow, " + (total / frames).toFixed(1) + " ms a frame");
      cells.push([key, (q) => { q.fillStyle = "#e8e0f8"; q.font = "13px sans-serif"; const words = (note + " · " + (total / frames).toFixed(1) + "ms/frame").split(" "); let line = "", y = 50; q.font = "bold 14px sans-serif"; q.fillText(key, 6, 26, cw - 10); q.font = "12px sans-serif"; for (const w of words) { if (q.measureText(line + w).width > cw - 14) { q.fillText(line, 6, y); y += 16; line = ""; } line += w + " "; } q.fillText(line, 6, y); }]);
      for (let i = 0; i < steps; i++) {
        const p = (i + 0.6) / (steps + 0.4);
        cells.push([Math.round(p * 100) + "%", (q) => {
          q.save(); q.beginPath(); q.rect(1, 1, cw - 2, ch - 2); q.clip();
          const f = q.createLinearGradient(0, 0, 0, ch); f.addColorStop(0, "#3a4a6a"); f.addColorStop(0.7, "#4a5a5a"); f.addColorStop(1, "#4a5a3a"); q.fillStyle = f; q.fillRect(0, 0, cw, ch);
          const k = cw / 300; q.scale(k, k);
          q.fillStyle = "#20283899"; q.beginPath(); q.ellipse(150, 240, 40, 10, 0, 0, 7); q.fill(); q.fillStyle = "#77808f"; q.beginPath(); q.roundRect(122, 146, 56, 94, 24); q.fill();
          const [e, eg] = canvas(300, 320); eg.setTransform(1, 0, 0, 1, 0, 0); draw(eg, at, to, p); q.drawImage(e, 0, 0); q.restore();
        }]);
      }
    }
  }
  if (!cells.length) return { wrong, png: [] };
  const rows = Math.ceil(cells.length / cols), pages = [], per = Math.max(1, Math.floor(1900 / ch));
  for (let start = 0; start < rows; start += per) {
    const n = Math.min(per, rows - start), [c, g] = canvas(cols * cw, n * ch);
    g.fillStyle = "#2a2838"; g.fillRect(0, 0, c.width, c.height);
    cells.slice(start * cols, (start + n) * cols).forEach(([label, draw], i) => {
      const x = (i % cols) * cw, y = Math.floor(i / cols) * ch;
      g.save(); g.translate(x, y); draw(g); g.restore();
      g.fillStyle = "#c8c4dc"; g.font = "11px sans-serif"; g.textAlign = "center"; if (sheet !== "effects" && sheet !== "animations") g.fillText(label, x + cw / 2, y + ch - 8); g.textAlign = "left";
    });
    pages.push(c.toDataURL("image/png"));
  }
  return { wrong, png: pages, count: cells.length };
}

let bad = 0;
const jobs = (only ? [only] : SHEETS).flatMap((sheet) => {
  const parts = !find && (sheet === "effects" || sheet === "animations") ? 4 : 1;
  return Array.from({ length: parts }, (_, part) => ({ sheet, find, part, parts }));
});
const done = new Array(jobs.length);
let next = 0;
// Four at a time: quick, and the computer stays usable.
await Promise.all(Array.from({ length: Math.min(4, jobs.length) }, async () => {
  const page = await easel();
  while (next < jobs.length) {
    const n = next++;
    done[n] = await page.evaluate("(" + paint.toString() + ")(" + JSON.stringify(jobs[n]) + ")");
  }
}));
for (const sheet of new Set(jobs.map((j) => j.sheet))) {
  const mine = done.filter((_, n) => jobs[n].sheet === sheet), png = mine.flatMap((d) => d.png);
  png.forEach((data, i) => {
    const name = sheet + (find ? "-" + find.replace(/\W+/g, "-") : "") + (png.length > 1 ? "-" + (i + 1) : "") + ".png";
    writeFileSync(join(folder, name), Buffer.from(data.split(",")[1], "base64"));
    console.log("art-sheets/" + name);
  });
  const wrong = mine.flatMap((d) => d.wrong);
  if (!png.length) wrong.push(sheet + ": nothing matches");
  for (const line of wrong) { console.log("  ! " + line); bad++; }
}
await browser.close();
if (bad) process.exitCode = 1;
console.log(bad ? bad + " to look at" : "nothing wrong");
