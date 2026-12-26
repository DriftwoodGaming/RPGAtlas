"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const zlib = require("node:zlib");

class FakeContext {
  constructor() { this.operations = []; this.imageSmoothingEnabled = true; }
  drawImage(...args) { this.operations.push(["drawImage", ...args]); }
}
class FakeCanvas {
  constructor() { this.width = 0; this.height = 0; this.context = new FakeContext(); }
  getContext() { return this.context; }
  toDataURL() { return "data:image/png;base64,combined-atlas"; }
}
class FakeImage {
  set src(value) {
    this._src = value;
    queueMicrotask(() => value === "broken" ? this.onerror() : this.onload());
  }
  get src() { return this._src; }
}

function loadAssets() {
  const styles = new Map();
  const document = {
    documentElement: { style: { setProperty(key, value) { styles.set(key, value); } } },
    createElement(tag) {
      if (tag === "canvas") return new FakeCanvas();
      if (tag === "span") return { className: "", title: "", style: { setProperty() {} } };
      throw new Error("unexpected element " + tag);
    },
  };
  const window = {};
  const quietConsole = { ...console, warn() {} };
  const context = vm.createContext({ console: quietConsole, document, Image: FakeImage, location: { href: "https://example.test/index.html" }, queueMicrotask, URL, window });
  for (const file of ["art-core", "art-tiles", "art-tiles-land", "art-tiles-things", "art-people", "art-battlers"]) {
    vm.runInContext(fs.readFileSync("js/" + file + ".js", "utf8"), context, { filename: "js/" + file + ".js" });
  }
  vm.runInContext(fs.readFileSync("js/assets.js", "utf8"), context, { filename: "js/assets.js" });
  return { Assets: window.Assets, styles };
}

test("custom icon cells extend the atlas without shifting broken saved cells", async () => {
  const { Assets, styles } = loadAssets();
  await Assets.loadIconSet(["custom-a", "broken", "custom-b"]);
  assert.equal(Assets.BASE_ICON_COUNT, 128);
  assert.equal(Assets.ICON_COUNT, 131);
  assert.equal(styles.get("--icon-set-url"), 'url("data:image/png;base64,combined-atlas")');
  assert.match(Assets.iconHtml(130), /--icon-x:-64px;--icon-y:-512px/);
  const customCanvas = Assets.iconCanvas(130);
  assert.equal(customCanvas.context.operations.length, 1);
  assert.equal(customCanvas.context.operations[0][1].width, 256);
  assert.equal(customCanvas.context.operations[0][1].height, 544);

  await Assets.loadIconSet([]);
  assert.equal(Assets.ICON_COUNT, 128);
  assert.match(styles.get("--icon-set-url"), /^url\("https:\/\/example\.test\/img\/system\/icon_set\.png\?v=/);
});

test("new and current projects normalize their custom icon collection", () => {
  const context = vm.createContext({ console, Assets: { T: {} } });
  vm.runInContext(fs.readFileSync("js/plugins.js", "utf8"), context, { filename: "js/plugins.js" });
  vm.runInContext(fs.readFileSync("js/data.js", "utf8"), context, { filename: "js/data.js" });
  const fresh = vm.runInContext("DataDefaults.newProject().assets.icons", context);
  assert.deepEqual(Array.from(fresh), []);
  context.project = {
    meta: { engine: "rpgatlas", formatVersion: 2 },
    assets: { tiles: {}, icons: ["data:image/png;base64,one", null, "https://example.test/icon.png"] },
  };
  const migrated = vm.runInContext("RA.migrateProject(project)", context);
  assert.deepEqual(Array.from(migrated.assets.icons), ["data:image/png;base64,one"]);
});

// The sheet is always written by scripts/build-icon-set.mjs, so 8-bit RGBA
// without interlacing is the only kind of PNG this has to read.
function readRgbaPng(file) {
  const png = fs.readFileSync(file);
  const width = png.readUInt32BE(16), height = png.readUInt32BE(20);
  assert.deepEqual([png[24], png[25], png[28]], [8, 6, 0], file + " must be 8-bit RGBA, not interlaced");
  const idat = [];
  for (let at = 8; at < png.length; at += png.readUInt32BE(at) + 12) {
    if (png.toString("latin1", at + 4, at + 8) === "IDAT") idat.push(png.subarray(at + 8, at + 8 + png.readUInt32BE(at)));
  }
  const raw = zlib.inflateSync(Buffer.concat(idat));
  const stride = width * 4;
  const pixels = Buffer.alloc(stride * height);
  for (let y = 0; y < height; y++) {
    const filter = raw[y * (stride + 1)];
    for (let i = 0; i < stride; i++) {
      const left = i >= 4 ? pixels[y * stride + i - 4] : 0;
      const up = y ? pixels[(y - 1) * stride + i] : 0;
      const corner = y && i >= 4 ? pixels[(y - 1) * stride + i - 4] : 0;
      const p = left + up - corner;
      const [pa, pb, pc] = [Math.abs(p - left), Math.abs(p - up), Math.abs(p - corner)];
      const paeth = pa <= pb && pa <= pc ? left : pb <= pc ? up : corner;
      pixels[y * stride + i] = raw[y * (stride + 1) + 1 + i] + [0, left, up, (left + up) >> 1, paeth][filter];
    }
  }
  return { width, height, pixels };
}

test("no built-in icon has a faint line down its left or right edge", () => {
  const SIZE = 32;
  const { width, height, pixels } = readRgbaPng("img/system/icon_set.png");
  assert.deepEqual([width, height], [256, 512]);
  const lines = [];
  for (let icon = 0; icon < 128; icon++) {
    const left = (icon % 8) * SIZE, top = Math.floor(icon / 8) * SIZE;
    for (const [side, x] of [["left", left], ["right", left + SIZE - 1]]) {
      const alphas = Array.from({ length: SIZE }, (_, y) => pixels[((top + y) * width + x) * 4 + 3]);
      if (alphas.every((a) => a > 0 && a < 128)) lines.push(icon + " " + side);
    }
  }
  assert.deepEqual(lines, []);
});
