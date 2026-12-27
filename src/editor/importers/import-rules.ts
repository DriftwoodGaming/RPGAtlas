/* RPGAtlas — src/editor/importers/import-rules.ts
   The rules behind the `import-assets` folder: which sub-folder means what,
   what changed since last time, and how a dropped picture is laid out (one
   character or eight, which tiles block the way, ...). All of it is plain
   maths over names, sizes and see-through masks, so it is tested without a
   browser; src/editor/tools/import-folder.ts does the reading and storing.
   Copyright (C) 2026 RPGAtlas contributors — GPL-3.0-or-later (see LICENSE). */

import { defaultSliceCell } from "./sheet-math";

export const IMPORT_ROOT = "import-assets";

export type ImportKind =
  | "tilesets" | "actors" | "faces" | "enemies" | "battlebacks" | "pictures"
  | "icons" | "autotiles" | "animations" | "music" | "ambience" | "sounds";

export interface ImportFolder {
  id: ImportKind;
  /** One plain line: what goes in this folder. */
  what: string;
  /** Other folder names that mean the same (letters and digits only). */
  also: string[];
  audio?: boolean;
}

export const IMPORT_FOLDERS: ImportFolder[] = [
  { id: "tilesets", what: "Map tiles: one tile, or a whole sheet (it is cut up for you).", also: ["tileset", "tile", "tiles", "map", "maps"] },
  { id: "actors", what: "Walking characters: heroes, townsfolk, animals.", also: ["actor", "character", "characters", "charset", "charsets", "sprite", "sprites", "people", "npc", "npcs", "heroes"] },
  { id: "faces", what: "Face pictures for message boxes and menus.", also: ["face", "faceset", "facesets", "portrait", "portraits"] },
  { id: "enemies", what: "Monsters to fight in battles.", also: ["enemy", "monster", "monsters", "battler", "battlers", "svenemies", "bosses"] },
  { id: "battlebacks", what: "Backgrounds that sit behind battles.", also: ["battleback", "battlebacks1", "battlebacks2", "battlebackground", "battlebackgrounds", "backgrounds"] },
  { id: "pictures", what: "Title screens, story pictures, skies and map backdrops.", also: ["picture", "image", "images", "titles", "titles1", "titles2", "parallax", "parallaxes", "cutscenes"] },
  { id: "icons", what: "Little pictures for items, weapons and skills.", also: ["icon", "iconset", "iconsets", "items"] },
  { id: "autotiles", what: "Ground that joins up with itself (RPG Maker A2 layout).", also: ["autotile", "terrain", "terrains"] },
  { id: "animations", what: "Battle effects drawn frame by frame.", also: ["animation", "effects", "effect", "flipbooks", "vfx"] },
  { id: "music", what: "Background music.", also: ["bgm", "song", "songs", "musics"], audio: true },
  { id: "ambience", what: "Looping background sounds: rain, wind, crowds.", also: ["bgs", "ambient", "ambiance"], audio: true },
  { id: "sounds", what: "Sound effects: doors, swords, coins.", also: ["sound", "se", "sfx", "soundeffects", "me", "jingles"], audio: true },
];

/** Where in import-assets/ a kind of library asset comes from. */
export function folderForType(type: string): string {
  const folder = ({ characters: "actors", facesets: "faces", audio: "music or sounds" } as Record<string, string>)[type] || type;
  return IMPORT_ROOT + "/" + folder;
}

const BY_NAME = new Map<string, ImportFolder>();
for (const folder of IMPORT_FOLDERS) {
  for (const name of [folder.id, ...folder.also]) BY_NAME.set(name, folder);
}

/** "Tile Sets" / "sv_enemies" / "TILESET" → the folder it stands for. */
export function importFolderOf(dirName: string): ImportFolder | null {
  return BY_NAME.get(String(dirName).toLowerCase().replace(/[^a-z0-9]+/g, "")) || null;
}

const IMAGE_EXT = new Set(["png", "webp", "jpg", "jpeg", "gif", "bmp"]);
const AUDIO_EXT = new Set(["ogg", "mp3", "wav", "m4a", "flac"]);

/** One file found under import-assets/ (`relPath` starts below that folder). */
export interface ImportFile {
  relPath: string;
  size?: number;
  mtimeMs?: number;
}

export interface SortedFile extends ImportFile {
  folder: ImportFolder;
  /** Sub-folder names between the type folder and the file. */
  inside: string[];
  fileName: string;
}

function extOf(name: string): string {
  const m = /\.([a-z0-9]+)$/i.exec(name);
  return m ? m[1].toLowerCase() : "";
}

/** Files that come along by themselves and mean nothing to us. */
function isClutter(name: string): boolean {
  return /^(\.|~|thumbs\.db$|desktop\.ini$|read ?me)/i.test(name) || /\.(txt|md|ini|db|tmp|part|crdownload|json|url|lnk|pdf)$/i.test(name);
}

/** Decide what a dropped file is. A string is the plain reason it can't be
 *  used; null means "nothing to do with us, stay quiet". */
export function sortFile(file: ImportFile): SortedFile | string | null {
  const parts = file.relPath.split(/[\\/]+/).filter(Boolean);
  const fileName = parts.pop() || "";
  if (!fileName || isClutter(fileName) || parts.some((p) => p.startsWith("."))) return null;
  const ext = extOf(fileName);
  const isImage = IMAGE_EXT.has(ext), isAudio = AUDIO_EXT.has(ext);
  if (!parts.length) {
    if (!isImage && !isAudio) return null;
    return "put it inside one of the folders (" + (isAudio ? "music or sounds" : "tilesets, actors, enemies…") + ") so RPGAtlas knows what it is";
  }
  const folder = importFolderOf(parts[0]);
  if (!folder) return isImage || isAudio ? "RPGAtlas doesn't know a folder called \"" + parts[0] + "\"" : null;
  if (!isImage && !isAudio) {
    return folder.audio
      ? "save it as OGG, MP3 or WAV first"
      : "save it as a PNG picture first";
  }
  if (folder.audio && isImage) return "it is a picture, but it is in a folder for sounds";
  if (!folder.audio && isAudio) return "it is a sound, but it is in a folder for pictures";
  return { ...file, folder, inside: parts.slice(1), fileName };
}

// ---------------------------------------------------------------------------
// What changed since last time
// ---------------------------------------------------------------------------

/** What we remember about a file we already brought in. */
export interface ImportRecord {
  size?: number;
  mtime?: number;
  hash: string;
  /** part name → what it became (asset key, icon number, autotile id). */
  parts: Record<string, string | number>;
  /** Why it could not be used, when it couldn't. */
  bad?: string;
}

export type ImportBook = Record<string, ImportRecord>;

export interface ImportPlan {
  /** New or changed files, folder by folder. */
  todo: SortedFile[];
  /** Files we can't use, with the reason in plain words. */
  problems: { relPath: string; why: string }[];
}

/** What became of the art we brought in, for deciding whether to do it again. */
export interface KeptArt {
  /** Every asset key the game's library knows. */
  known: Set<string>;
  /** The known ones whose own file is gone from the game's folder. */
  lost: Set<string>;
  /** Keys the game uses. Only asked for when something isn't known any more. */
  used: () => Set<string>;
}

/** Did the game lose its copy of a part? Either the copy's file is gone, or the
 *  library forgot it while the game still uses it. Art that was removed and isn't
 *  used anywhere stays removed. */
export function lostItsCopy(key: string | number, kept: KeptArt): boolean {
  if (typeof key !== "string" || !key.startsWith("asset:")) return false;
  return kept.known.has(key) ? kept.lost.has(key) : kept.used().has(key);
}

/** Notes about files that left the folder and whose art was removed from the game.
 *  Dropping them lets the same file be brought in again later. */
export function finishedNotes(book: ImportBook, files: ImportFile[], known: Set<string>): string[] {
  const here = new Set(files.map((f) => f.relPath));
  return Object.keys(book).filter((rel) => {
    const parts = Object.values(book[rel].parts || {});
    return !here.has(rel) && parts.every((key) => typeof key === "string" && key.startsWith("asset:") && !known.has(key));
  });
}

/** Compare the folder with what was brought in before. A file that vanished is
 *  no concern of ours: the game keeps its own copy. A file whose copy was lost
 *  is brought in again. */
export function planImport(
  files: ImportFile[], recordFor: (file: SortedFile) => ImportRecord | undefined, kept?: KeptArt,
): ImportPlan {
  const todo: SortedFile[] = [];
  const problems: ImportPlan["problems"] = [];
  for (const file of files) {
    const sorted = sortFile(file);
    if (sorted === null) continue;
    if (typeof sorted === "string") { problems.push({ relPath: file.relPath, why: sorted }); continue; }
    const known = recordFor(sorted);
    // A server that lists names only gives no size or date: known is known.
    const same = known && (file.size == null || known.size === file.size) &&
      (file.mtimeMs == null || known.mtime === file.mtimeMs);
    const lost = !!kept && !!known && Object.values(known.parts || {}).some((key) => lostItsCopy(key, kept));
    if (!same || lost) todo.push(sorted);
  }
  const order = (f: SortedFile) => IMPORT_FOLDERS.indexOf(f.folder);
  todo.sort((a, b) => order(a) - order(b) || a.relPath.localeCompare(b.relPath, undefined, { numeric: true }));
  return { todo, problems };
}

// ---------------------------------------------------------------------------
// Reading a picture's layout
// ---------------------------------------------------------------------------

/** 1 where the picture has paint, 0 where it is see-through. */
export interface Mask { w: number; h: number; on: Uint8Array }

/** How much paint runs across the lines of a cols×rows grid (0 = every frame
 *  sits neatly in its own box, 1 = the grid cuts straight through). */
export function seamScore(mask: Mask, cols: number, rows: number): number {
  const { w, h, on } = mask;
  let crossed = 0, looked = 0;
  for (let c = 1; c < cols; c++) {
    const x = Math.round((w * c) / cols);
    for (let y = 0; y < h; y++) { looked++; if (on[y * w + x - 1] && on[y * w + x]) crossed++; }
  }
  for (let r = 1; r < rows; r++) {
    const y = Math.round((h * r) / rows);
    for (let x = 0; x < w; x++) { looked++; if (on[(y - 1) * w + x] && on[y * w + x]) crossed++; }
  }
  return looked ? crossed / looked : 0;
}

export interface Box { x: number; y: number; w: number; h: number }

/** One character to build: 12 boxes, three frames each for down, left, right, up. */
/** waddle = one still drawing: its steps have to be made. */
export interface WalkPlan { part: string; frames: Box[]; waddle?: boolean }
export interface CharacterLayout {
  /** True when the picture already is one ordinary 3×4 sheet: use it untouched. */
  asIs: boolean;
  characters: WalkPlan[];
}

// Hats and hair may touch the next frame (up to 0.05 in our own art); a grid laid over
// one single drawing cuts through 0.4 or more.
const NEAT = 0.2;

function hasPaint(mask: Mask, box: Box): boolean {
  for (let y = box.y; y < box.y + box.h; y++) {
    for (let x = box.x; x < box.x + box.w; x++) if (mask.on[y * mask.w + x]) return true;
  }
  return false;
}

/** Work out how a character picture is laid out: the usual 3×4 sheet, RPG
 *  Maker's sheet of eight, 4×4 walks, the big "Universal LPC" sheet, a strip of
 *  frames, or just one drawing of somebody standing. */
export function characterLayout(mask: Mask, fileName = ""): CharacterLayout {
  const { w, h } = mask;
  const at = (cw: number, ch: number, col: number, row: number): Box => ({ x: col * cw, y: row * ch, w: cw, h: ch });
  const walk = (part: string, cw: number, ch: number, cols: number[], rows: number[], c0 = 0, r0 = 0): WalkPlan =>
    ({ part, frames: rows.flatMap((r) => cols.map((c) => at(cw, ch, c0 + c, r0 + r))) });
  const whole: CharacterLayout = { asIs: true, characters: [walk("", w / 3, h / 4, [0, 1, 2], [0, 1, 2, 3])] };
  const single = /^[^a-z0-9]*\$/i.test(fileName); // RPG Maker marks one-character sheets with $

  // Universal LPC: 64px frames, rows run up, left, down, right.
  if (w === 832 && h >= 1344 && h % 64 === 0) {
    return { asIs: false, characters: [walk("", 64, 64, [2, 0, 6], [2, 1, 3, 0], 0, 8)] };
  }
  if (w === 576 && h === 256) {
    return { asIs: false, characters: [walk("", 64, 64, [2, 0, 6], [2, 1, 3, 0])] };
  }

  const grids: { cols: number; rows: number; use: () => CharacterLayout }[] = [
    { cols: 3, rows: 4, use: () => whole },
    { cols: 12, rows: 8, use: () => {
      const cw = w / 12, ch = h / 8;
      const characters: WalkPlan[] = [];
      for (let i = 0; i < 8; i++) {
        const plan = walk(String(i + 1), cw, ch, [0, 1, 2], [0, 1, 2, 3], (i % 4) * 3, i < 4 ? 0 : 4);
        if (plan.frames.some((box) => hasPaint(mask, box))) characters.push(plan);
      }
      return { asIs: false, characters };
    } },
    // Four frames a row: stand, step, stand, step → step, stand, step.
    { cols: 4, rows: 4, use: () => ({ asIs: false, characters: [walk("", w / 4, h / 4, [1, 0, 3], [0, 1, 2, 3])] }) },
  ];
  let best: { score: number; use: () => CharacterLayout } | null = null;
  for (const grid of grids) {
    if (single && grid.cols === 12) continue;
    if (w % grid.cols || h % grid.rows) continue;
    const cw = w / grid.cols, ch = h / grid.rows;
    if (cw < 12 || ch < 12 || cw / ch > 1.6 || ch / cw > 2.6) continue;
    const score = seamScore(mask, grid.cols, grid.rows);
    if (!best || score < best.score - 0.004) best = { score, use: grid.use };
  }
  if (best && (best.score <= NEAT || single)) {
    const layout = best.use();
    if (layout.characters.length) return layout;
  }

  // A row of frames, all facing the same way.
  const n = w / h;
  if (Number.isInteger(n) && n >= 2 && n <= 12 && seamScore(mask, n, 1) <= NEAT) {
    return { asIs: false, characters: [walk("", h, h, [1, 0, n > 2 ? 2 : 1], [0, 0, 0, 0])] };
  }
  const still: Box = { x: 0, y: 0, w, h };
  return { asIs: false, characters: [{ part: "", frames: Array.from({ length: 12 }, () => still), waddle: true }] };
}

/** A sheet of eight faces (RPG Maker) → its boxes; otherwise the one picture. */
export function faceBoxes(mask: Mask): Box[] {
  const { w, h } = mask;
  if (w !== h * 2 || h < 96 || w % 4 || h % 2) return [{ x: 0, y: 0, w, h }];
  const size = w / 4;
  const boxes: Box[] = [];
  for (let i = 0; i < 8; i++) {
    const box = { x: (i % 4) * size, y: i < 4 ? 0 : size, w: size, h: size };
    if (hasPaint(mask, box)) boxes.push(box);
  }
  return boxes;
}

/** A size written in the file or folder name: "forest 16x16", "dungeon_32px". */
export function sizeHint(relPath: string): number {
  const m = /(?:^|[^0-9])(16|24|32|48|64|96|128|192)(?: ?px|x\1)(?![0-9])/i.exec(relPath);
  return m ? Number(m[1]) : 0;
}

/** "explosion 5x4" → 5 frames across, 4 down. */
export function gridHint(fileName: string): { cols: number; rows: number } | null {
  const m = /(?:^|[^0-9])(\d{1,2})x(\d{1,2})(?![0-9])/i.exec(fileName);
  if (!m) return null;
  const cols = Number(m[1]), rows = Number(m[2]);
  return cols >= 1 && rows >= 1 && !(cols === rows && cols >= 16) ? { cols, rows } : null;
}

/** Frames of a battle effect: from the name when it says, else the biggest
 *  usual square that fits. */
export function animationGrid(relPath: string, w: number, h: number): { cols: number; rows: number } {
  const said = gridHint(relPath.replace(/^.*[\\/]/, ""));
  if (said && w % said.cols === 0 && h % said.rows === 0) return said;
  const size = sizeHint(relPath);
  if (size && w % size === 0 && h % size === 0) return { cols: w / size, rows: h / size };
  if (w > h && w % h === 0) return { cols: w / h, rows: 1 };
  if (h > w && h % w === 0) return { cols: 1, rows: h / w };
  for (const s of [192, 128, 96, 64, 48, 32]) {
    if (w % s === 0 && h % s === 0 && (w > s || h > s)) return { cols: w / s, rows: h / s };
  }
  return { cols: 1, rows: 1 };
}

// ---------------------------------------------------------------------------
// Tile sheets
// ---------------------------------------------------------------------------

export type TileWalk = "" | ".pass" | ".terrain";
export interface SheetTile { row: number; col: number; x: number; y: number; walk: TileWalk }

/** What the names say about walking: "floor.terrain", "tilesets/walls/…". */
export function walkHint(relPath: string): TileWalk | null {
  const stem = relPath.replace(/\.[a-z0-9]+$/i, "").toLowerCase();
  if (/\.terrain$/.test(stem)) return ".terrain";
  if (/\.pass$/.test(stem)) return ".pass";
  if (/\.(solid|block)$/.test(stem)) return "";
  const folders = stem.split(/[\\/]+/).slice(1, -1);
  for (const f of folders.reverse()) {
    if (/^(ground|floors?|terrain)$/.test(f)) return ".terrain";
    if (/^(walkable|pass|decor|decorations?)$/.test(f)) return ".pass";
    if (/^(walls?|solid|objects?|buildings?|blocked)$/.test(f)) return "";
  }
  return null;
}

export function tileCell(relPath: string, w: number, h: number): number {
  const said = sizeHint(relPath);
  if (said && w >= said && h >= said) return said;
  if (w === h && w <= 64) return w; // one tile
  return defaultSliceCell(w, h);
}

/** Cut a tile sheet: skips empty squares and works out which tiles you can
 *  walk on. Full squares are ground; drawings with see-through edges block the
 *  way (a full square joined to one is the middle of a house or a cliff, so it
 *  blocks too); a square with only a little paint is decoration to walk over. */
export function sheetTiles(mask: Mask, cell: number, hint: TileWalk | null): SheetTile[] {
  const cols = Math.floor(mask.w / cell), rows = Math.floor(mask.h / cell);
  const filled = new Float32Array(cols * rows);
  for (let i = 0; i < filled.length; i++) {
    const x0 = (i % cols) * cell, y0 = Math.floor(i / cols) * cell;
    let n = 0;
    for (let y = y0; y < y0 + cell; y++) for (let x = x0; x < x0 + cell; x++) n += mask.on[y * mask.w + x];
    filled[i] = n / (cell * cell);
  }
  const FULL = 0.985;
  // Spread "part of a drawing" from ragged squares into the full ones they touch.
  const thing = new Uint8Array(filled.length);
  const queue: number[] = [];
  filled.forEach((f, i) => { if (f > 0.25 && f < FULL) { thing[i] = 1; queue.push(i); } });
  const joined = (a: number, b: number): boolean => {
    const ax = (a % cols) * cell, ay = Math.floor(a / cols) * cell;
    let n = 0;
    for (let k = 0; k < cell; k++) {
      let p: number, q: number;
      if (b === a + 1) { p = (ay + k) * mask.w + ax + cell - 1; q = p + 1; }
      else if (b === a - 1) { p = (ay + k) * mask.w + ax; q = p - 1; }
      else if (b > a) { p = (ay + cell - 1) * mask.w + ax + k; q = p + mask.w; }
      else { p = ay * mask.w + ax + k; q = p - mask.w; }
      if (mask.on[p] && mask.on[q]) n++;
    }
    return n > cell * 0.6;
  };
  while (queue.length) {
    const i = queue.pop()!;
    const c = i % cols;
    for (const j of [c > 0 ? i - 1 : -1, c < cols - 1 ? i + 1 : -1, i - cols, i + cols]) {
      if (j < 0 || j >= filled.length || thing[j] || filled[j] < FULL || !joined(i, j)) continue;
      thing[j] = 1;
      queue.push(j);
    }
  }
  const out: SheetTile[] = [];
  filled.forEach((f, i) => {
    if (f < 0.004) return;
    const row = Math.floor(i / cols), col = i % cols;
    const guess: TileWalk = f <= 0.25 ? ".pass" : thing[i] ? "" : ".terrain";
    out.push({ row, col, x: col * cell, y: row * cell, walk: hint != null ? hint : guess });
  });
  return out;
}

/** RPG Maker's "A2" ground sheet, by name and shape. */
export function isGroundSheet(fileName: string, w: number, h: number): boolean {
  return /[ _-]a2\.[a-z]+$/i.test(fileName) && w % 96 === 0 && h % 144 === 0;
}

/** Tile size of an autotile sheet (blocks are 2 tiles wide, 3 high); 0 = no fit. */
export function autotileCell(relPath: string, w: number, h: number): number {
  const said = sizeHint(relPath);
  const fits = (s: number) => s > 0 && w % (s * 2) === 0 && h % (s * 3) === 0;
  if (fits(said)) return said;
  if (w * 3 === h * 2) return w / 2; // one block, whatever its size
  return [48, 32, 24, 16].find(fits) || 0;
}

// ---------------------------------------------------------------------------
// Saying what happened
// ---------------------------------------------------------------------------

const COUNT_WORDS: Record<ImportKind, [string, string]> = {
  tilesets: ["tile sheet", "tile sheets"], actors: ["character", "characters"], faces: ["face", "faces"],
  enemies: ["enemy", "enemies"], battlebacks: ["battle background", "battle backgrounds"],
  pictures: ["picture", "pictures"], icons: ["icon", "icons"], autotiles: ["autotile", "autotiles"],
  animations: ["animation sheet", "animation sheets"], music: ["song", "songs"],
  ambience: ["background sound", "background sounds"], sounds: ["sound", "sounds"],
};

/** "2 characters, 1 tile sheet and 3 songs" */
export function countLine(counts: Partial<Record<ImportKind, number>>): string {
  const bits = IMPORT_FOLDERS
    .filter((f) => counts[f.id])
    .map((f) => counts[f.id] + " " + COUNT_WORDS[f.id][counts[f.id] === 1 ? 0 : 1]);
  if (bits.length < 2) return bits.join("");
  return bits.slice(0, -1).join(", ") + " and " + bits[bits.length - 1];
}
