/* RPGAtlas — src/editor/tools/import-folder.ts
   The import-assets folder: paste art or sounds into it and they turn up in the
   game. This module watches the folder, prepares each file (cuts tile sheets,
   splits sheets of characters, fits icons…) without asking questions, stores the
   result, and says so in a corner message. What a file means is decided by the
   tested rules in ../importers/import-rules.ts.

   The files stay where they were put. The game gets its own copy, and a note of
   what was brought in (.atlas/imports.json) makes sure
   nothing comes in twice; a picture saved again under the same name replaces its
   copy, so every place that uses it follows. Icons and autotiles live inside the
   project, so their notes live there too (proj.assets.imports).

   The folder sits inside the game's own folder.
   Copyright (C) 2026 RPGAtlas contributors — GPL-3.0-or-later (see LICENSE). */
/* eslint-disable @typescript-eslint/no-explicit-any */

import { t } from "../i18n";
import { Assets, TILE, editorState as S, editorHooks } from "../editor-state";
import { openFolderRoot, touch } from "../persistence";
import { activeManagerHost } from "../project-manager/manager-host";
import { isEditorBooted } from "../project-manager/project-context";
import { toast } from "../toast";
import { MAX_CUSTOM_ICONS } from "../icon-import";
import { deleteAutotile, importAutotileSheet, syncAutotileRegistry } from "../autotile-store";
import { cellName } from "../importers/sheet-math";
import { asepriteItems, loadImage, toBlob } from "../importers/import-wizard";
import {
  IMPORT_ROOT, animationGrid, autotileCell, characterLayout, countLine, faceBoxes, finishedNotes, isGroundSheet,
  lostItsCopy, planImport, sheetTiles, sizeHint, tileCell, walkHint,
  type Box, type ImportBook, type ImportFile, type ImportKind, type ImportRecord, type KeptArt, type Mask, type SortedFile,
} from "../importers/import-rules";
import {
  importAssets, libraryAvailable, libraryCatalog, libraryImageEntries, libraryMetas, replaceAsset, restoreAsset,
  rewriteAssetKey, sha256Hex, slugName, usedAssetKeys, type ImportItem,
} from "../../shared/asset-library";
import type { AssetMeta } from "../../shared/services";
import { notifyAssetsChanged, withAssetLock } from "./project-scan";

// ---------------------------------------------------------------------------
// Where the folder is
// ---------------------------------------------------------------------------

interface FolderHost {
  id: string;
  /** null = there is no such folder here. */
  scan(): Promise<ImportFile[] | null>;
  read(relPath: string): Promise<Blob | null>;
  /** The files that are in the game's own assets/ folder. */
  copies(): Promise<Set<string>>;
  readBook(): Promise<ImportBook>;
  writeBook(book: ImportBook): Promise<void>;
  reveal(): Promise<void>;
}

const MIME: Record<string, string> = {
  png: "image/png", webp: "image/webp", jpg: "image/jpeg", jpeg: "image/jpeg", gif: "image/gif", bmp: "image/bmp",
  ogg: "audio/ogg", mp3: "audio/mpeg", wav: "audio/wav", m4a: "audio/mp4", flac: "audio/flac",
};
const extOf = (rel: string) => (rel.split(".").pop() || "").toLowerCase();

function parseBook(json: string | null): ImportBook {
  try {
    const book = JSON.parse(json || "{}");
    return book && typeof book === "object" && !Array.isArray(book) ? book : {};
  } catch {
    return {};
  }
}

function gameFolder(root: string): FolderHost {
  const host = activeManagerHost();
  return {
    id: root,
    scan: () => host.importScan(root),
    async read(rel) {
      const res = await host.assetRead(root, IMPORT_ROOT + "/" + rel, null);
      if (!res || !res.data) return null;
      const bin = atob(res.data);
      const bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      return new Blob([bytes], { type: MIME[extOf(rel)] || "" });
    },
    copies: async () => new Set((await host.assetsScan(root)).map((f) => f.relPath)),
    readBook: async () => parseBook(await host.importBookRead(root)),
    writeBook: (book) => host.importBookWrite(root, JSON.stringify(book)),
    reveal: () => host.importReveal(root),
  };
}

function folderHost(): FolderHost | null {
  const root = openFolderRoot();
  return root ? gameFolder(root) : null;
}

export function importFolderAvailable(): boolean {
  return folderHost() !== null;
}

export async function revealImportAssets(): Promise<void> {
  const host = folderHost();
  if (!host) throw new Error(t("open a game first"));
  await host.reveal();
}

// ---------------------------------------------------------------------------
// Preparing one file
// ---------------------------------------------------------------------------

interface Piece {
  part: string;
  blob: Blob;
  name: string;
  type: AssetMeta["type"];
  kind?: string;
  meta?: Record<string, any>;
}
interface Prepared {
  pieces: Piece[];
  icons?: HTMLCanvasElement[];
  autotiles?: { sheet: HTMLCanvasElement; name: string };
  note?: string;
}

class CannotUse extends Error {}

const MAX_TILES = 1024;
const MAX_SIDE = 8192;

function canvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const g = c.getContext("2d", { willReadFrequently: true })!;
  g.imageSmoothingEnabled = false;
  return [c, g];
}

function crop(src: HTMLCanvasElement, box: Box, w = box.w, h = box.h): HTMLCanvasElement {
  const [c, g] = canvas(w, h);
  // Shrinking looks best smoothed; growing pixel art must stay crisp.
  g.imageSmoothingEnabled = w < box.w;
  g.imageSmoothingQuality = "high";
  g.drawImage(src, box.x, box.y, box.w, box.h, 0, 0, w, h);
  return c;
}

/** Pictures without see-through parts often sit on one flat colour: clear it,
 *  working inwards from the edges so the drawing itself stays whole. */
function clearBackdrop(data: Uint8ClampedArray, w: number, h: number): boolean {
  for (let i = 3; i < data.length; i += 4) if (data[i] < 250) return false;
  const at = (x: number, y: number) => (y * w + x) * 4;
  const o = at(0, 0);
  const like = (i: number) =>
    Math.abs(data[i] - r) + Math.abs(data[i + 1] - gr) + Math.abs(data[i + 2] - b) <= 12;
  const r = data[o], gr = data[o + 1], b = data[o + 2];
  if (![at(w - 1, 0), at(0, h - 1), at(w - 1, h - 1)].every(like)) return false;
  const stack: number[] = [];
  const seen = new Uint8Array(w * h);
  const push = (x: number, y: number) => {
    const k = y * w + x;
    if (x < 0 || y < 0 || x >= w || y >= h || seen[k] || !like(k * 4)) return;
    seen[k] = 1;
    stack.push(k);
  };
  for (let x = 0; x < w; x++) { push(x, 0); push(x, h - 1); }
  for (let y = 0; y < h; y++) { push(0, y); push(w - 1, y); }
  const clear: number[] = [];
  while (stack.length) {
    const k = stack.pop()!;
    clear.push(k);
    const x = k % w, y = (k - x) / w;
    push(x - 1, y); push(x + 1, y); push(x, y - 1); push(x, y + 1);
  }
  if (clear.length === w * h) return false; // one flat colour all over: that is the picture
  for (const k of clear) data[k * 4 + 3] = 0;
  return true;
}

interface Picture { sheet: HTMLCanvasElement; mask: Mask; blob: Blob; w: number; h: number }

async function openPicture(file: SortedFile, blob: Blob, clear: boolean): Promise<Picture> {
  const img = await loadImage(blob);
  const w = img.naturalWidth, h = img.naturalHeight;
  if (!w || !h) throw new Error(t("empty picture"));
  if (w > MAX_SIDE || h > MAX_SIDE) throw new CannotUse(t("it is too big ({w}×{h}); make it smaller than {MAX_SIDE} pixels", { w, h, MAX_SIDE }));
  const [sheet, g] = canvas(w, h);
  g.drawImage(img, 0, 0);
  const pixels = g.getImageData(0, 0, w, h);
  const cleared = clear && clearBackdrop(pixels.data, w, h);
  if (cleared) g.putImageData(pixels, 0, 0);
  const on = new Uint8Array(w * h);
  for (let i = 0; i < on.length; i++) on[i] = pixels.data[i * 4 + 3] > 8 ? 1 : 0;
  // Only plain PNG/WEBP/JPG files are kept as they are.
  const redo = cleared || /^(gif|bmp)$/.test(extOf(file.fileName));
  return { sheet, w, h, mask: { w, h, on }, blob: redo ? await toBlob(sheet) : blob };
}

/** A picture saved from Aseprite with its .json beside it: the frames and their
 *  names come from there. Null when there is no such file. */
async function fromAseprite(file: SortedFile, blob: Blob, read: FolderHost["read"]): Promise<Prepared | null> {
  const json = await read(file.relPath.replace(/\.[a-z0-9]+$/i, ".json"));
  if (!json) return null;
  try {
    const [sheet] = await asepriteItems(new File([json], file.fileName.replace(/\.[a-z0-9]+$/i, ".json")), new File([blob], file.fileName, { type: blob.type }));
    return { pieces: [{ part: "", blob: sheet.blob, name: slugName(file.fileName), type: "characters", meta: sheet.meta }] };
  } catch {
    return null; // some other kind of .json: the picture speaks for itself
  }
}

async function prepare(file: SortedFile, blob: Blob, read: FolderHost["read"]): Promise<Prepared> {
  const kind: ImportKind = file.folder.id;
  const name = slugName(file.fileName);
  if (kind === "animations") {
    const tagged = await fromAseprite(file, blob, read);
    if (tagged) return tagged;
  }
  if (file.folder.audio) {
    const said = /(^|[^a-z])(me|jingle|fanfare|victory)([^a-z]|$)/i.test(file.relPath);
    return { pieces: [{ part: "", blob, name, type: "audio", kind: kind === "music" ? "bgm" : kind === "ambience" ? "bgs" : said ? "me" : "se" }] };
  }
  const pic = await openPicture(file, blob, kind === "actors" || kind === "enemies" || kind === "icons" || kind === "animations");
  const { sheet, mask, w, h } = pic;
  if (!mask.on.includes(1)) throw new CannotUse(t("there is nothing drawn on it"));
  const one = (type: AssetMeta["type"], extra: Partial<Piece> = {}): Prepared =>
    ({ pieces: [{ part: "", blob: pic.blob, name, type, ...extra }] });

  switch (kind) {
    case "enemies": return one("enemies");
    case "pictures": return one("pictures");
    case "battlebacks": return one("pictures", { kind: "battleback" });

    case "faces": {
      const boxes = faceBoxes(mask);
      if (boxes.length === 1) return one("facesets");
      return { pieces: await Promise.all(boxes.map(async (box, i) => (
        { part: "f" + i, blob: await toBlob(crop(sheet, box)), name: name + "-" + (i + 1), type: "facesets" as const }))) };
    }

    case "actors": {
      const layout = characterLayout(mask, file.fileName);
      if (layout.asIs) return one("characters");
      return { pieces: await Promise.all(layout.characters.map(async (plan) => {
        const { w: bw, h: bh } = plan.frames[0];
        // One drawing has no steps of its own, so it rocks from foot to foot
        // (with some room around it for that) instead of sliding along.
        const fw = plan.waddle ? bw + 2 * Math.ceil(bw * 0.06) : bw, fh = plan.waddle ? Math.ceil(bh * 1.05) : bh;
        const [c, g] = canvas(fw * 3, fh * 4);
        plan.frames.forEach((box, i) => {
          const step = plan.waddle ? (i % 3) - 1 : 0;
          g.save();
          g.translate((i % 3) * fw + fw / 2, (Math.floor(i / 3) + 1) * fh - Math.abs(step) * Math.round(bh * 0.02));
          g.rotate(step * 0.05);
          g.drawImage(sheet, box.x, box.y, bw, bh, -bw / 2, -bh, bw, bh);
          g.restore();
        });
        return {
          part: plan.part && "c" + plan.part, blob: await toBlob(c),
          name: plan.part ? name + "-" + plan.part : name, type: "characters" as const,
        };
      })) };
    }

    case "animations": {
      const { cols, rows } = animationGrid(file.relPath, w, h);
      return one("characters", { meta: {
        charset: false, cols, rows, cellW: w / cols, cellH: h / rows,
        frames: [{ name: "all", from: 0, to: cols * rows - 1, fps: 12 }],
      } });
    }

    case "icons": {
      const said = sizeHint(file.relPath);
      const cell = said && w % said === 0 && h % said === 0 ? said
        : w % 32 === 0 && h % 32 === 0 && (w > 64 || h > 64 || w !== h) ? 32 : 0;
      if (!cell) {
        const size = Math.max(w, h);
        const [square, g] = canvas(size, size);
        g.drawImage(sheet, Math.floor((size - w) / 2), Math.floor((size - h) / 2));
        return { pieces: [], icons: [crop(square, { x: 0, y: 0, w: size, h: size }, 32, 32)] };
      }
      const icons: HTMLCanvasElement[] = [];
      for (const tile of sheetTiles(mask, cell, "")) icons.push(crop(sheet, { x: tile.x, y: tile.y, w: cell, h: cell }, 32, 32));
      return { pieces: [], icons };
    }

    case "autotiles": return groundSheet(file, sheet);

    case "tilesets": {
      if (isGroundSheet(file.fileName, w, h)) return groundSheet(file, sheet);
      const cell = tileCell(file.relPath, w, h);
      const hint = walkHint(file.relPath);
      const tiles = sheetTiles(mask, cell, hint);
      if (!tiles.length) throw new CannotUse(t("it is smaller than one tile"));
      const base = name.replace(/\.(pass|terrain|solid|block)$/, "");
      const single = Math.floor(w / cell) * Math.floor(h / cell) === 1;
      if (single) return one("tilesets", { name: base + tiles[0].walk, blob: pic.blob });
      return {
        note: tiles.length > MAX_TILES
          ? t("is very big, so only its first {MAX_TILES} tiles came in. Cut it into smaller sheets to use the rest.", { MAX_TILES }) : undefined,
        pieces: await Promise.all(tiles.slice(0, MAX_TILES).map(async (tile) => ({
          part: "r" + tile.row + "c" + tile.col,
          blob: await toBlob(crop(sheet, { x: tile.x, y: tile.y, w: cell, h: cell }, TILE, TILE)),
          name: cellName(base, tile.row, tile.col, tile.walk),
          type: "tilesets" as const,
          meta: { source: file.fileName, grid: { cell }, cellPos: { row: tile.row, col: tile.col } },
        }))),
      };
    }
  }
  throw new CannotUse(t("RPGAtlas doesn't know what to do with it"));
}

function groundSheet(file: SortedFile, sheet: HTMLCanvasElement): Prepared {
  const cell = autotileCell(file.relPath, sheet.width, sheet.height);
  if (!cell) throw new CannotUse(t("an autotile must be 2 tiles wide and 3 tiles high (96×144 pixels)"));
  const k = TILE / cell;
  const whole = { x: 0, y: 0, w: sheet.width, h: sheet.height };
  return {
    pieces: [],
    autotiles: {
      sheet: k === 1 ? sheet : crop(sheet, whole, Math.round(sheet.width * k), Math.round(sheet.height * k)),
      name: file.fileName.replace(/\.[a-z0-9]+$/i, "").replace(/[_-]+/g, " ").trim(),
    },
  };
}

// ---------------------------------------------------------------------------
// Storing what came out
// ---------------------------------------------------------------------------

/** Icons and autotiles are part of the project itself; so is their note. */
const inProject = (file: SortedFile) => file.folder.id === "icons" || file.folder.id === "autotiles" ||
  (file.folder.id === "tilesets" && /[ _-]a2\.[a-z]+$/i.test(file.fileName));

function projectBook(): ImportBook {
  if (!S.proj.assets || typeof S.proj.assets !== "object") (S.proj as any).assets = { tiles: {} };
  const assets = S.proj.assets as any;
  if (!assets.imports) assets.imports = {};
  return assets.imports;
}

function storeIcons(icons: HTMLCanvasElement[], rec: ImportRecord): { added: number; note?: string } {
  const assets = S.proj.assets as any;
  const list: string[] = Array.isArray(assets.icons) ? assets.icons.slice() : [];
  const base = Assets.BASE_ICON_COUNT;
  let added = 0, left = 0;
  icons.forEach((icon, i) => {
    const known = rec.parts["i" + i];
    if (known != null && list[Number(known) - base] != null) { list[Number(known) - base] = icon.toDataURL("image/png"); return; }
    if (list.length >= MAX_CUSTOM_ICONS) { left++; return; }
    rec.parts["i" + i] = base + list.length;
    list.push(icon.toDataURL("image/png"));
    added++;
  });
  assets.icons = list;
  return { added, note: left ? t("has {left} icons that didn't fit: a game can hold {what} extra icons.", { left, what: MAX_CUSTOM_ICONS }) : undefined };
}

async function storeAutotiles(what: { sheet: HTMLCanvasElement; name: string }, rec: ImportRecord): Promise<number> {
  const made = await importAutotileSheet(S.proj, what.sheet.toDataURL("image/png"), what.name);
  let added = 0;
  made.forEach((group, i) => {
    const known = rec.parts["a" + i];
    const old = known != null ? (S.proj.autotiles || []).find((a: any) => a.id === known) : null;
    if (known == null) { rec.parts["a" + i] = group.id; added++; return; }
    if (old) old.sheet = group.sheet; // else: it was deleted on purpose, leave it out
    deleteAutotile(S.proj, group.id);
  });
  return added;
}

/** Bring in the pieces of one file. A piece we know keeps its name and only gets
 *  its new look. A piece whose copy was lost gets a new copy under the same name,
 *  so whatever uses it is whole again. One the person removed stays removed, until
 *  the file itself changes. */
async function storePieces(
  file: SortedFile, pieces: Piece[], rec: ImportRecord, kept: KeptArt, changed: boolean,
): Promise<{ added: number; back: number }> {
  const metas = libraryMetas();
  const allRemoved = changed && !Object.values(rec.parts).some((key) => kept.known.has(String(key)));
  const byPart = new Map<string, AssetMeta>();
  for (const m of metas) if (m.meta && m.meta.importRel === file.relPath) byPart.set(m.meta.part || "", m);
  const fresh: Piece[] = [];
  let back = 0;
  for (const piece of pieces) {
    const knownKey = rec.parts[piece.part];
    const hash = await sha256Hex(piece.blob);
    const old = byPart.get(piece.part) || (knownKey ? metas.find((m) => m.key === knownKey) : undefined) ||
      // The same picture, or one of that name, went missing from assets/ (perhaps it was moved here).
      metas.find((m) => m.type === piece.type && kept.lost.has(m.key) && (m.hash === hash || m.name === piece.name));
    if (old) {
      rec.parts[piece.part] = old.key;
      const extra = { ...piece.meta, importRel: file.relPath, part: piece.part };
      if (kept.lost.has(old.key)) { await restoreAsset(old.key, piece.blob, extra); kept.lost.delete(old.key); back++; }
      else if (old.hash !== hash) await replaceAsset(old.key, piece.blob, piece.meta);
    } else if (!knownKey || allRemoved) fresh.push(piece);
    else if (lostItsCopy(knownKey, kept)) { fresh.push({ ...piece, name: String(knownKey).replace(/^asset:[^/]+\//, "") }); back++; }
  }
  if (!fresh.length) return { added: 0, back };
  const tags = file.inside.map((dir) => dir.toLowerCase());
  const sheetName = file.fileName.replace(/\.[a-z0-9]+$/i, "").toLowerCase();
  const items: ImportItem[] = fresh.map((piece) => ({
    blob: piece.blob, name: file.fileName, exactName: piece.name, type: piece.type, kind: piece.kind,
    tags: fresh.length > 8 ? [...tags, sheetName] : tags,
    meta: { ...piece.meta, importRel: file.relPath, part: piece.part },
  }));
  const before = new Set(metas.map((m) => m.key));
  const made = await importAssets(items);
  fresh.forEach((piece, i) => {
    const was = rec.parts[piece.part];
    if (was && was !== made[i].key) rewriteAssetKey(S.proj, String(was), made[i].key);
    rec.parts[piece.part] = made[i].key;
  });
  const added = new Set(made.filter((m) => !before.has(m.key)).map((m) => m.key)).size;
  return { added: Math.max(0, added - back), back };
}

// ---------------------------------------------------------------------------
// One look at the folder
// ---------------------------------------------------------------------------

export interface ImportResult {
  added: number;
  updated: number;
  /** Files whose copy the game had lost, now put back. */
  back: number;
  problems: { relPath: string; why: string }[];
}

let problemsNow: ImportResult["problems"] = [];
/** Files lying in the folder that can't be used, with the reason. */
export function importProblems(): ImportResult["problems"] { return problemsNow; }

const failures = new Map<string, number>(); // relPath → tries (it may still be copying)

/** `thorough` also checks that the game still has its copy of everything. */
async function lookOnce(thorough: boolean): Promise<ImportResult | null> {
  const host = folderHost();
  if (!host || !isEditorBooted() || !libraryAvailable()) return null;
  let files: ImportFile[] | null;
  try { files = await host.scan(); } catch { return null; }
  if (!files) return null;

  const book = await host.readBook();
  const bookFor = (file: SortedFile) => (inProject(file) ? projectBook() : book);
  const metas = libraryMetas();
  const kept: KeptArt = { known: new Set(metas.map((m) => m.key)), lost: new Set(), used: () => used ||= usedAssetKeys(S.proj, libraryCatalog()) };
  let used: Set<string> | undefined;
  const findLost = async () => {
    const copies = await host.copies().catch(() => null);
    if (copies) for (const m of metas) if (m.relPath && !copies.has(m.relPath)) kept.lost.add(m.key);
  };
  if (thorough) await findLost();
  const plan = planImport(files, (file) => bookFor(file)[file.relPath], thorough ? kept : undefined);
  if (!thorough && plan.todo.length) await findLost();
  const counts: Partial<Record<ImportKind, number>> = {};
  const count = (kind: ImportKind, n: number) => { if (n) counts[kind] = (counts[kind] || 0) + n; };
  const news: string[] = []; // problems worth a message now
  const problems = plan.problems.slice();
  let updated = 0, back = 0, bookChanged = false, art = false, icons = false, terrain = false, projectChanged = false;

  const refuse = (file: ImportFile, why: string, into: ImportBook) => {
    news.push(file.relPath + " — " + why);
    into[file.relPath] = { size: file.size, mtime: file.mtimeMs, hash: "", parts: into[file.relPath]?.parts || {}, bad: why };
    bookChanged = true;
  };
  if (thorough) for (const rel of finishedNotes(book, files, kept.known)) { delete book[rel]; bookChanged = true; }
  const sizes = new Map(files.map((f) => [f.relPath, f]));
  for (const p of plan.problems) {
    const file = sizes.get(p.relPath)!;
    const known = book[p.relPath];
    if (!known || known.bad !== p.why || known.size !== file.size) refuse(file, p.why, book);
  }

  for (const file of plan.todo) {
    const into = bookFor(file);
    const known = into[file.relPath];
    const stamp = { size: file.size, mtime: file.mtimeMs };
    try {
      const blob = await host.read(file.relPath);
      if (!blob || !blob.size) continue; // gone again, or still being copied
      const hash = await sha256Hex(blob);
      const changed = !known || known.hash !== hash;
      const lost = !!known && Object.values(known.parts).some((key) => lostItsCopy(key, kept));
      if (known && !changed && !lost) { into[file.relPath] = { ...known, ...stamp }; bookChanged = true; continue; }
      const ready = await prepare(file, blob, host.read);
      const rec: ImportRecord = { ...stamp, hash, parts: { ...(known ? known.parts : {}) } };
      const isNew = !known || !Object.keys(known.parts).length;
      let note = ready.note;
      if (ready.icons) {
        const res = storeIcons(ready.icons, rec);
        note = res.note;
        count("icons", res.added);
        icons = projectChanged = true;
      } else if (ready.autotiles) {
        count("autotiles", await storeAutotiles(ready.autotiles, rec));
        terrain = projectChanged = true;
      } else {
        const res = await storePieces(file, ready.pieces, rec, kept, changed);
        count(file.folder.id, file.folder.id === "tilesets" ? Math.min(1, res.added) : res.added);
        if (res.back) back++;
        if (!file.folder.audio) art = true;
      }
      if (!isNew && changed) updated++;
      if (note) news.push(file.fileName + " " + note);
      into[file.relPath] = rec;
      bookChanged = true;
      failures.delete(file.relPath);
    } catch (e: any) {
      const tries = (failures.get(file.relPath) || 0) + 1;
      failures.set(file.relPath, tries);
      if (e instanceof CannotUse) refuse(file, e.message, into);
      else if (tries >= 3) { refuse(file, t("it could not be opened; the file may be damaged"), into); failures.delete(file.relPath); }
      console.warn("[import-assets] " + file.relPath, e);
    }
  }

  for (const file of files) {
    const bad = (book[file.relPath] || projectBook()[file.relPath] || {}).bad;
    if (bad && !problems.some((p) => p.relPath === file.relPath)) problems.push({ relPath: file.relPath, why: bad });
  }
  problemsNow = problems;

  const added = Object.values(counts).reduce((sum, n) => sum + n, 0);
  if (icons) await Assets.loadIconSet((S.proj.assets as any).icons);
  if (art) await Assets.registerExternalAssets(libraryImageEntries(), S.proj);
  if (terrain) await new Promise<void>((done) => { syncAutotileRegistry(S.proj, () => done()); setTimeout(done, 4000); });
  if (art || icons || terrain) editorHooks.rebuildAll();
  if (art || projectChanged) touch();
  if (bookChanged) {
    try { await host.writeBook(book); } catch (e) { console.warn("[import-assets] could not save the note", e); }
  }
  if (added || updated || back || news.length) {
    notifyAssetsChanged();
    announce(countLine(counts), updated, back, news);
  }
  return { added, updated, back, problems };
}

function announce(added: string, updated: number, back: number, news: string[]): void {
  const lines: string[] = [];
  if (added) lines.push(t("Added {added}.", { added }));
  if (updated) lines.push((updated === 1 ? t("Updated {updated} file you changed.", { updated }) : t("Updated {updated} files you changed.", { updated })));
  if (back) lines.push((back === 1 ? t("Put back {back} file your game had lost.", { back }) : t("Put back {back} files your game had lost.", { back })));
  const shown = news.slice(0, 4);
  if (news.length > shown.length) shown.push(t("…and {n} more.", { n: news.length - shown.length }));
  toast({
    title: added || updated || back ? t("Your new files are ready") : t("Some files need a little help"),
    lines: lines.concat(shown),
    stay: news.length > 0,
    action: {
      label: t("Show Me"),
      run() { void import("./resource-manager").then((m) => m.openResourceManager("mine")); },
    },
  });
}

let looking = false;
/** Look at the folder now. Calls that come while it is busy are simply skipped:
 *  the next look is only seconds away. */
export async function runImportFolder(thorough = true): Promise<ImportResult | null> {
  if (looking) return null;
  looking = true;
  try {
    return await withAssetLock(() => lookOnce(thorough));
  } finally {
    looking = false;
  }
}

let watching = false;
/** Keep an eye on the folder: at start, when the person comes back to the window,
 *  and every few seconds while the editor can be seen. */
export function watchImportFolder(): void {
  if (watching) return;
  watching = true;
  let held = false; // never swap art under a brush stroke
  let typed = -9999; // nor go to the disk between two keys
  window.addEventListener("keydown", () => { typed = performance.now(); }, true);
  window.addEventListener("pointerdown", () => { held = true; }, true);
  window.addEventListener("pointerup", () => { held = false; }, true);
  window.addEventListener("pointercancel", () => { held = false; }, true);
  const look = (thorough = true) => { if (!document.hidden && !held && folderHost()) void runImportFolder(thorough); };
  window.addEventListener("focus", () => { held = false; look(); });
  document.addEventListener("visibilitychange", () => look());
  setInterval(() => { if (performance.now() - typed > 1500) look(false); }, 4000);
  const root = openFolderRoot();
  if (root) void activeManagerHost().importEnsure(root).catch(() => {}).then(() => look());
  else look();
}
