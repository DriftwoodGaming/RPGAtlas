"use strict";

// Which imported pictures js/assets.js puts into an exported game.

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");

const FLIP = 1 << 28, TURN = 1 << 30;

/** js/assets.js with these imported tile pictures, bound to an empty project. */
async function withTiles(names) {
  class FakeImage {
    set src(value) { this._src = value; queueMicrotask(() => this.onload()); }
    get src() { return this._src; }
  }
  const window = { RPGATLAS_ASSETS: names.map((name) => ({ type: "tilesets", name, src: "data:image/png;base64," + name })) };
  const context = vm.createContext({ console, document: {}, Image: FakeImage, location: { href: "https://example.test/index.html" }, queueMicrotask, URL, window });
  for (const file of ["art-core", "art-tiles", "art-tiles-land", "art-tiles-things", "art-people", "art-battlers", "art-monsters", "assets"]) {
    vm.runInContext(fs.readFileSync("js/" + file + ".js", "utf8"), context, { filename: "js/" + file + ".js" });
  }
  const project = { maps: [] };
  await window.Assets.loadExternalAssets(project);
  return { project, id: (name) => project.assets.tiles["asset:tilesets/" + name], exported: async () => Array.from(await window.Assets.exportUsedExternalAssets(project), (item) => item.name).sort() };
}

test("an exported game carries the tiles painted on its maps, and no others", async () => {
  const { project, id, exported } = await withTiles(["floor", "extra", "unused"]);
  project.maps.push({ layers: { ground: [0, id("floor")] }, layersAdv: [{ type: "group", children: [{ type: "tile", data: [id("extra") | FLIP] }] }] });
  assert.deepEqual(await exported(), ["extra", "floor"]);
});

test("an exported game leaves out the tiles of saved pieces and stamps, which only the editor shows", async () => {
  const { project, id, exported } = await withTiles(["floor", "shed", "path"]);
  project.maps.push({ layers: { ground: [id("floor")] } });
  project.piecePresets = [{ id: 1, name: "My shed", pieces: [{ id: 1, kind: "block", top: id("shed") }] }];
  project.stamps = [{ id: 1, name: "Path", w: 1, h: 1, layers: { ground: [id("path")] } }];
  assert.deepEqual(await exported(), ["floor"]);
});

test("an exported game carries the tiles that are only on 3D pieces", async () => {
  const { project, id, exported } = await withTiles(["roof", "wall", "gable", "door", "window", "unused"]);
  project.maps.push({
    layers: { ground: [0, 0] },
    build: { pieces: [
      { id: 1, kind: "block", top: id("roof"), front: id("wall") | FLIP, side: id("gable"), paint: { "s:0,0": id("door"), "s:1,2": id("window") | TURN } },
      { id: 2, kind: "light" }, // no pictures at all
    ] },
  });
  assert.deepEqual(await exported(), ["door", "gable", "roof", "wall", "window"]);
});
