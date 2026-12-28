/* The rules of the import-assets folder: which folder means what, what counts
   as new, and how pictures are read. GPL-3.0-or-later (see LICENSE). */
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  IMPORT_FOLDERS, animationGrid, autotileCell, characterLayout, countLine, faceBoxes, finishedNotes, folderForType, importFolderOf,
  lostItsCopy, planImport, sheetTiles, sizeHint, sortFile, tileCell, walkHint, type ImportBook, type KeptArt, type Mask,
} from "../src/editor/importers/import-rules";

/** A see-through picture with solid boxes drawn on it. */
function picture(w: number, h: number, boxes: number[][]): Mask {
  const on = new Uint8Array(w * h);
  for (const [bx, by, bw, bh] of boxes) {
    for (let y = by; y < by + bh; y++) for (let x = bx; x < bx + bw; x++) on[y * w + x] = 1;
  }
  return { w, h, on };
}
/** One little figure in the middle of every cell of a grid. */
function figures(cols: number, rows: number, cw: number, ch: number, skip: (c: number, r: number) => boolean = () => false): Mask {
  const boxes: number[][] = [];
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    if (!skip(c, r)) boxes.push([c * cw + cw * 0.2, r * ch + ch * 0.1, cw * 0.6, ch * 0.88].map(Math.floor));
  }
  return picture(cols * cw, rows * ch, boxes);
}

describe("folder names", () => {
  it("knows each folder by its own and its everyday names", () => {
    for (const f of IMPORT_FOLDERS) expect(importFolderOf(f.id)).toBe(f);
    expect(importFolderOf("Tileset")!.id).toBe("tilesets");
    expect(importFolderOf("sv_enemies")!.id).toBe("enemies");
    expect(importFolderOf("BGM")!.id).toBe("music");
    expect(importFolderOf("homework")).toBeNull();
  });
  it("matches the folders the desktop app and the note make", () => {
    const ids = IMPORT_FOLDERS.map((f) => f.id);
    const note = readFileSync("src-tauri/import-assets-readme.txt", "utf8");
    const text = readFileSync("src-tauri/src/project_imports.rs", "utf8");
    const list = /IMPORT_SUBDIRS[^=]*=\s*[[{]([^\]}]+)[\]}]/.exec(text)![1];
    expect([...list.matchAll(/"([a-z]+)"/g)].map((m) => m[1])).toEqual(ids);
    for (const id of ids) expect(note).toMatch(new RegExp("^  " + id + " ", "m"));
  });
});

describe("sorting files", () => {
  it("keeps quiet about clutter and explains the rest in plain words", () => {
    expect(sortFile({ relPath: "READ ME FIRST.txt" })).toBeNull();
    expect(sortFile({ relPath: "actors/Thumbs.db" })).toBeNull();
    expect(sortFile({ relPath: "hero.png" })).toMatch(/one of the folders/);
    expect(sortFile({ relPath: "actors/hero.psd" })).toMatch(/PNG/);
    expect(sortFile({ relPath: "music/cover.png" })).toMatch(/picture/);
    expect(sortFile({ relPath: "faces/boo.ogg" })).toMatch(/sound/);
    expect(sortFile({ relPath: "homework/a.png" })).toMatch(/homework/);
    expect(sortFile({ relPath: "Actors/Town/baker.PNG" })).toMatchObject({ folder: { id: "actors" }, inside: ["Town"], fileName: "baker.PNG" });
  });
  it("only brings in what is new or changed", () => {
    const book: ImportBook = {
      "actors/a.png": { size: 1, mtime: 5, hash: "x", parts: {} },
      "actors/b.png": { size: 1, mtime: 5, hash: "x", parts: {} },
      "gone.png": { size: 1, mtime: 5, hash: "x", parts: {} },
    };
    const plan = planImport([
      { relPath: "sounds/z.ogg", size: 1, mtimeMs: 1 },
      { relPath: "actors/a.png", size: 1, mtimeMs: 5 },
      { relPath: "actors/b.png", size: 2, mtimeMs: 5 },
      { relPath: "tilesets/t.png", size: 2, mtimeMs: 5 },
    ], (f) => book[f.relPath]);
    expect(plan.todo.map((f) => f.relPath)).toEqual(["tilesets/t.png", "actors/b.png", "sounds/z.ogg"]);
    expect(plan.problems).toEqual([]);
    expect(planImport([{ relPath: "actors/a.png" }], (f) => book[f.relPath]).todo).toEqual([]);
  });
});

describe("art whose copy got lost", () => {
  const note = (...keys: (string | number)[]) => ({ size: 1, mtime: 5, hash: "x", parts: Object.fromEntries(keys.map((k, i) => ["p" + i, k])) });
  const kept = (known: string[], lost: string[] = [], used: string[] = []): KeptArt =>
    ({ known: new Set(known), lost: new Set(lost), used: () => new Set(used) });
  const file = { relPath: "actors/barmaid.png", size: 1, mtimeMs: 5 };
  const todo = (book: ImportBook, k?: KeptArt) => planImport([file], (f) => book[f.relPath], k).todo.length;

  it("is brought in again when its file is gone, or when the game still uses it", () => {
    const key = "asset:characters/barmaid", book = { "actors/barmaid.png": note(key) };
    expect(todo(book)).toBe(0);
    expect(todo(book, kept([key]))).toBe(0);
    expect(todo(book, kept([key], [key]))).toBe(1);
    expect(todo(book, kept([], [], [key]))).toBe(1);
  });
  it("stays away when it was removed and nothing uses it", () => {
    expect(todo({ "actors/barmaid.png": note("asset:characters/barmaid") }, kept([]))).toBe(0);
    expect(lostItsCopy(130, kept([]))).toBe(false); // icons live in the project itself
  });
  it("is forgotten once the file has left the folder too, so it can come back later", () => {
    const book = { "actors/gone.png": note("asset:characters/gone"), "actors/tidy.png": note("asset:characters/tidy"), "actors/barmaid.png": note("asset:characters/barmaid") };
    expect(finishedNotes(book, [file], new Set(["asset:characters/tidy"]))).toEqual(["actors/gone.png"]);
  });
  it("names the folder a missing thing belongs in", () => {
    expect(folderForType("characters")).toBe("import-assets/actors");
    expect(folderForType("tilesets")).toBe("import-assets/tilesets");
  });
});

describe("characters", () => {
  it("uses an ordinary 3×4 sheet untouched", () => {
    expect(characterLayout(figures(3, 4, 48, 48)).asIs).toBe(true);
    expect(characterLayout(figures(3, 4, 32, 64)).asIs).toBe(true);
  });
  it("splits RPG Maker's sheet of eight and leaves empty places out", () => {
    const layout = characterLayout(figures(12, 8, 48, 48, (c, r) => c >= 9 && r >= 4));
    expect(layout.asIs).toBe(false);
    expect(layout.characters.map((c) => c.part)).toEqual(["1", "2", "3", "4", "5", "6", "7"]);
    expect(layout.characters[4].frames[0]).toEqual({ x: 0, y: 192, w: 48, h: 48 });
  });
  it("turns four frames a row into step, stand, step", () => {
    const layout = characterLayout(figures(4, 4, 48, 48));
    expect(layout.characters[0].frames.slice(0, 3).map((b) => b.x)).toEqual([48, 0, 144]);
  });
  it("reads the walk out of a Universal LPC sheet, facing down first", () => {
    const [walk] = characterLayout(figures(13, 21, 64, 64)).characters;
    expect(walk.frames[1]).toEqual({ x: 0, y: 640, w: 64, h: 64 });
    expect(walk.frames[10].y).toBe(512);
  });
  it("lets one standing drawing be a character", () => {
    for (const [w, h] of [[48, 48], [96, 128], [70, 101]]) {
      const layout = characterLayout(picture(w, h, [[4, 2, w - 8, h - 4]]));
      expect(layout.characters[0].frames).toHaveLength(12);
      expect(layout.characters[0].frames[0]).toEqual({ x: 0, y: 0, w, h });
      expect(layout.characters[0].waddle).toBe(true); // or it would slide along
    }
  });
  it("splits a sheet of eight faces but not a single face", () => {
    expect(faceBoxes(figures(4, 2, 144, 144))).toHaveLength(8);
    expect(faceBoxes(figures(1, 1, 144, 144))).toHaveLength(1);
  });
});

describe("tiles", () => {
  it("works out the tile size, and believes a size in the name", () => {
    expect(tileCell("tilesets/a.png", 768, 768)).toBe(48);
    expect(tileCell("tilesets/a.png", 256, 256)).toBe(32);
    expect(tileCell("tilesets/a 16x16.png", 256, 256)).toBe(16);
    expect(tileCell("tilesets/16px/a.png", 256, 256)).toBe(16);
    expect(tileCell("tilesets/rock.png", 32, 32)).toBe(32);
    expect(sizeHint("tilesets/level 1920x1080.png")).toBe(0);
  });
  it("tells ground, things in the way and small decorations apart", () => {
    const S = 16;
    // 0: ground · 1: empty · 2-3: a house (full square joined to a ragged one) · 5: pebbles
    const sheet = picture(S * 6, S, [[0, 0, S, S], [S * 2, 0, S, S], [S * 3, 0, 10, S], [S * 5 + 4, 6, 5, 5]]);
    expect(sheetTiles(sheet, S, null).map((t) => [t.col, t.walk])).toEqual([[0, ".terrain"], [2, ""], [3, ""], [5, ".pass"]]);
    expect(sheetTiles(sheet, S, ".pass").every((t) => t.walk === ".pass")).toBe(true);
  });
  it("takes hints about walking from names", () => {
    expect(walkHint("tilesets/grass.terrain.png")).toBe(".terrain");
    expect(walkHint("tilesets/Walls/brick.png")).toBe("");
    expect(walkHint("tilesets/town.png")).toBeNull();
  });
  it("fits autotile sheets of any tile size", () => {
    expect(autotileCell("autotiles/a.png", 96, 144)).toBe(48);
    expect(autotileCell("autotiles/a.png", 768, 576)).toBe(48);
    expect(autotileCell("autotiles/a.png", 64, 96)).toBe(32);
    expect(autotileCell("autotiles/a.png", 100, 90)).toBe(0);
  });
});

it("finds the frames of an effect", () => {
  expect(animationGrid("animations/boom 5x4.png", 500, 400)).toEqual({ cols: 5, rows: 4 });
  expect(animationGrid("animations/boom.png", 768, 96)).toEqual({ cols: 8, rows: 1 });
  expect(animationGrid("animations/fire 64x64.png", 256, 128)).toEqual({ cols: 4, rows: 2 });
  expect(animationGrid("animations/fire.png", 960, 384)).toEqual({ cols: 5, rows: 2 });
});

it("says what came in", () => {
  expect(countLine({ actors: 2, tilesets: 1, music: 3 })).toBe("1 tile sheet, 2 characters and 3 songs");
  expect(countLine({ icons: 1 })).toBe("1 icon");
});
