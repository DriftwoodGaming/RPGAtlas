/* RPGAtlas — tests-e2e/tinted-layers.spec.mjs
   A layer with a tint colour used to vanish whenever more than one of its tiles
   was drawn at once. These specs run the shared layer drawing in a real browser,
   with the real tile art, and look at the pixels: the tint must colour the tiles
   and nothing else, and drawing a whole layer must give exactly what drawing it
   tile by tile gives. GPL-3.0-or-later (see LICENSE). */

import { test, expect } from "@playwright/test";
import { build } from "esbuild";
import { fileURLToPath } from "node:url";

const SRC = fileURLToPath(new URL("../src/shared/", import.meta.url));
let code = "";
test.beforeAll(async () => {
  const out = await build({
    stdin: {
      contents: 'export * from "./layer-composite"; export * from "./layer-view"; export * from "./autotile-registry"; export * from "./tile-flags";',
      resolveDir: SRC, loader: "ts",
    },
    bundle: true, write: false, format: "iife", globalName: "Draw", target: "es2022",
  });
  code = out.outputFiles[0].text;
});
test.beforeEach(async ({ page }) => {
  await page.goto("/play.html");
  await page.waitForFunction(() => window.Assets && window.Assets.drawTile);
  await page.addScriptTag({ content: code });
});

test("a tint colours every tile of its layer and leaves the rest empty", async ({ page }) => {
  const seen = await page.evaluate(() => {
    const S = 48, W = 5, H = 2, tint = "#8040ff", want = [128, 64, 255];
    // Plain art with a hard edge, a soft edge and a hole, so every pixel can be worked out by hand.
    const art = document.createElement("canvas");
    art.width = art.height = S;
    const a = art.getContext("2d");
    a.fillStyle = "#ffffff"; a.fillRect(0, 0, 24, S);
    a.fillStyle = "rgba(255,255,255,0.5)"; a.fillRect(24, 0, 12, S);
    const arr = [1, 0, 1, 1, 0, 0, 1, 0, 0, 1];
    const c = document.createElement("canvas");
    c.width = W * S; c.height = H * S;
    const g = c.getContext("2d");
    window.Draw.drawEntryTiles(g, arr, { width: W, height: H }, (d, id, x, y) => d.drawImage(art, x, y), S, tint);
    const at = (x, y) => [...g.getImageData(x, y, 1, 1).data];
    return arr.map((id, i) => {
      const x = (i % W) * S, y = Math.floor(i / W) * S;
      return { id, want, solid: at(x + 10, y + 10), soft: at(x + 30, y + 10), hole: at(x + 40, y + 10) };
    });
  });
  for (const t of seen) {
    expect(t.hole[3]).toBe(0);
    if (!t.id) { expect([t.solid[3], t.soft[3]]).toEqual([0, 0]); continue; }
    expect(t.solid).toEqual([...t.want, 255]);
    expect(Math.abs(t.soft[3] - 128)).toBeLessThanOrEqual(1);
    t.want.forEach((v, k) => expect(Math.abs(t.soft[k] - v)).toBeLessThanOrEqual(2));
  }
});

for (const blend of ["normal", "add", "multiply", "screen"]) {
  test("a whole tinted layer looks the same as its tiles drawn one by one: " + blend, async ({ page }) => {
    const results = await page.evaluate((mode) => {
      const D = window.Draw, A = window.Assets, T = A.T, S = A.TILE, W = 12, H = 8, n = W * H;
      const sheet = (hue, holes) => { // terrain art, half of it see-through
        const c = document.createElement("canvas");
        c.width = 2 * S * 3; c.height = 3 * S;
        const g = c.getContext("2d");
        for (let i = 0; i < 400; i++) {
          g.fillStyle = "hsla(" + (hue + i % 60) + ",70%,55%," + (holes ? 0.4 : 1) + ")";
          g.fillRect((i * 37) % c.width, (i * 53) % c.height, 15, 11);
        }
        return c;
      };
      D.registerAutotile(D.tileIdOf(1), sheet(20, true));
      D.registerAutotile(D.tileIdOf(2), sheet(180, false), { kind: "a1", anim: { frames: 3, fps: 4 } });
      const paints = [0, 0, T.flowers, T.water, T.roof_red, T.grass, D.tileIdOf(1), D.tileIdOf(2),
        D.withFlags(T.flowers, { h: true }), D.withFlags(T.roof_red, { r: true, v: true })];
      let seed = 11;
      const dice = (k) => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return (seed >> 8) % k; };
      const tiles = () => Array.from({ length: n }, () => paints[dice(paints.length)]);
      const canvas = () => { const c = document.createElement("canvas"); c.width = W * S; c.height = H * S; return c.getContext("2d"); };
      const out = [];
      for (const opacity of [1, 0.45, 0.2]) {
        const m = { width: W, height: H, layers: { ground: Array(n).fill(T.grass), decor: tiles(), decor2: tiles(), over: tiles() } };
        const core = (id, role, more) => ({ id, name: role, type: "core", role, ...more });
        m.layersAdv = [core(1, "ground"), core(2, "decor", { tint: "#ffb060", opacity }),
          { id: 5, name: "Low", type: "tile", slot: "below", blend: mode, opacity, tint: "#9db4ff", data: tiles() },
          core(3, "decor2"), core(4, "over", { opacity }),
          { id: 6, name: "High", type: "tile", slot: "above", blend: mode, opacity, tint: "#70e08a", data: tiles() }];
        for (const frame of [0, 2]) {
          const [lower, upper, low1, up1, bare] = [canvas(), canvas(), canvas(), canvas(), canvas()];
          lower.fillStyle = "#101018"; lower.fillRect(0, 0, W * S, H * S);
          D.composeAdvBuffers(lower, upper, m, A.drawTile, S, frame);
          for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
            D.recomposeLowerCell(low1, m, x, y, frame, A.drawTile, S, "#101018");
            D.recomposeUpperCell(up1, m, x, y, frame, A.drawTile, S);
          }
          D.composeAdvBuffers(canvas(), bare, { ...m, layersAdv: m.layersAdv.slice(0, 5) }, A.drawTile, S, frame);
          const px = (g) => new Uint8Array(g.getImageData(0, 0, W * S, H * S).data.buffer);
          const differ = (a, b) => { let k = 0; for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) k++; return k; };
          out.push({
            opacity, frame, lower: differ(px(lower), px(low1)), upper: differ(px(upper), px(up1)),
            shows: differ(px(upper), px(bare)),
          });
        }
      }
      return out;
    }, blend);
    expect(results).toHaveLength(6);
    for (const r of results) {
      expect(r.shows, "the tinted layer can be seen").toBeGreaterThan(50_000);
      expect(r, "whole and tile by tile").toMatchObject({ lower: 0, upper: 0 });
    }
  });
}
