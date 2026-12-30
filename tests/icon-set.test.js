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
  // The built-in sheet: 128 icons, then `artRows` rows of icons for the states.
  get height() { return /icon_set/.test(this._src) && FakeImage.artRows ? 512 + FakeImage.artRows * 32 : undefined; }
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
  for (const file of ["art-core", "art-tiles", "art-tiles-land", "art-tiles-things", "art-people", "art-battlers", "art-monsters"]) {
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

test("the icons of the states keep their numbers beside a project's own icons", async () => {
  const { Assets } = loadAssets();
  FakeImage.artRows = 2;
  try {
    await Assets.loadIconSet([]);
    assert.equal(Assets.ICON_COUNT, 128);
    assert.equal(Assets.iconIds().length, 144);
    assert.match(Assets.iconHtml(90001), /--icon-x:-32px;--icon-y:-512px/);
    await Assets.loadIconSet(["custom-a", "custom-b"]);
    assert.equal(Assets.iconIds().length, 146);
    assert.match(Assets.iconHtml(129), /--icon-x:-32px;--icon-y:-512px/);
    assert.match(Assets.iconHtml(90001), /--icon-x:-32px;--icon-y:-544px/);
    assert.match(Assets.iconHtml(90999), /--icon-x:-0px;--icon-y:-0px/); // no such icon
    const sheet = Assets.iconCanvas(90001).context.operations[0][1];
    assert.equal(sheet.height, 512 + 32 + 64);
    assert.equal(sheet.context.operations.length, 4); // two parts of the sheet, two own icons
  } finally { FakeImage.artRows = 0; }
});

test("the icons for items and skills come after the states' and have numbers of their own", async () => {
  const { Assets } = loadAssets();
  FakeImage.artRows = 18; // 16 rows for the states, then two more
  try {
    await Assets.loadIconSet(["custom-a"]);
    const ids = Assets.iconIds();
    assert.equal(ids.length, 129 + 144);
    assert.deepEqual([ids[129 + 127], ids[129 + 128], ids.at(-1)], [90127, 91000, 91015]);
    assert.match(Assets.iconHtml(90127), /--icon-x:-224px;--icon-y:-1024px/);
    assert.match(Assets.iconHtml(91000), /--icon-x:-0px;--icon-y:-1056px/);
    assert.match(Assets.iconHtml(91016), /--icon-x:-0px;--icon-y:-0px/); // no such icon
  } finally { FakeImage.artRows = 0; }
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
  const context = vm.createContext({ console, Assets: { T: {} } });
  vm.runInContext(fs.readFileSync("js/data.js", "utf8"), context, { filename: "js/data.js" });
  const states = vm.runInContext("RA.defaultStates().filter((s) => s.icon >= RA.STATE_ICON_BASE).length", context);
  // js/assets.js counts on 128 of them (ART_ICON_CELLS): the icons below keep their places.
  assert.equal(states, 128);
  const more = vm.runInContext('RA.MORE_ICONS.reduce((n, g) => n + g[1].split("|").length, 0)', context);
  assert.ok(more > 700);
  assert.deepEqual([width, height], [256, 512 + (Math.ceil(states / 8) + Math.ceil(more / 8)) * SIZE]);
  const lines = [], empty = [];
  for (let icon = 0; icon < 128 + states + more; icon++) {
    const left = (icon % 8) * SIZE, top = Math.floor(icon / 8) * SIZE;
    let ink = 0;
    for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) if (pixels[((top + y) * width + left + x) * 4 + 3] > 127) ink++;
    if (ink < 60) empty.push(icon);
    for (const [side, x] of [["left", left], ["right", left + SIZE - 1]]) {
      const alphas = Array.from({ length: SIZE }, (_, y) => pixels[((top + y) * width + x) * 4 + 3]);
      if (alphas.every((a) => a > 0 && a < 128)) lines.push(icon + " " + side);
    }
  }
  assert.deepEqual(lines, []);
  assert.deepEqual(empty, []);
});
