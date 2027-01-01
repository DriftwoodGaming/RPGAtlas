/* RPGAtlas — src/editor/importers/rm-art.ts
   Brings an RPG Maker project's own pictures and sounds along on import.

   The converters name everything by a stable key and leave the files alone. This
   step reads the files the converted game really uses, cuts the sheets into
   Atlas pieces, puts those in the asset library and points the project at them.
   Files nobody uses are left behind. A file that is missing or can't be read is
   counted, never fatal: the map, the events and the report still arrive.
   Copyright (C) 2026 RPGAtlas contributors — GPL-3.0-or-later (see LICENSE). */
/* eslint-disable @typescript-eslint/no-explicit-any */

import { t as tr } from "../i18n";
import { importAssets, libraryAvailable, slugName, type AssetType, type ImportItem } from "../../shared/asset-library";
import type { ImportReportDoc } from "../../shared/schema";
import { Assets } from "../editor-state";
import {
  decryptAsset, isEncryptedAssetPath, parseEncryptionKey, restoredPath, type MzFileSource, type MzProjectResult,
} from "./mz/index";
import {
  characterKey, isSingleCharacter, plainTileCell, SHEET_COLS, SHEET_SLOT, terrainCut, WATER_FPS,
} from "./mz/art-cuts";
import { slugKey } from "./mz/slug";
import type { RmTileFamily } from "./mz/tile-ids";

type Sheet = HTMLImageElement;
type Progress = (label: string) => Promise<void>;

const baseName = (path: string): string => path.replace(/^.*\//, "").replace(/\.[^.]+$/, "");
const canvasOf = (w: number, h: number): HTMLCanvasElement => {
  const c = document.createElement("canvas");
  c.width = Math.max(1, w); c.height = Math.max(1, h);
  return c;
};
const pngOf = (c: HTMLCanvasElement): Promise<Blob> =>
  new Promise((ok, no) => c.toBlob((b) => (b ? ok(b) : no(new Error(tr("could not make a picture")))), "image/png"));

/** Finds, unlocks and decodes the project's files. */
class ArtFiles {
  private readonly byKey = new Map<string, string>();
  private readonly sheets = new Map<string, Promise<Sheet | null>>();
  private readonly lock: Uint8Array | null;

  constructor(private readonly source: MzFileSource, readonly paths: string[], lockKey: unknown) {
    for (const p of paths) {
      const plain = restoredPath(p);
      const key = plain.replace(/\.[^./]+$/, "").toLowerCase();
      // Two copies of a sound (.ogg and .m4a): keep the .ogg, every player reads it.
      if (!this.byKey.has(key) || /\.(png|ogg)$/i.test(plain)) this.byKey.set(key, p);
    }
    let lock: Uint8Array | null = null;
    try { lock = lockKey ? parseEncryptionKey(String(lockKey)) : null; } catch { lock = null; }
    this.lock = lock;
  }

  find(folder: string, name: string): string | null {
    return name ? this.byKey.get((folder + "/" + name).toLowerCase()) || null : null;
  }
  list(folder: string): string[] {
    const start = folder.toLowerCase() + "/";
    return [...this.byKey].filter(([k]) => k.startsWith(start)).map(([, p]) => p);
  }
  async blob(path: string): Promise<Blob | null> {
    let bytes = await this.source.readBytes(path);
    if (!bytes) return null;
    if (isEncryptedAssetPath(path)) {
      if (!this.lock) return null;
      bytes = decryptAsset(bytes, this.lock);
    }
    const ext = (/\.([^.]+)$/.exec(restoredPath(path))?.[1] || "").toLowerCase();
    const mime = ext === "png" ? "image/png" : ext === "m4a" ? "audio/mp4" : ext === "mp3" ? "audio/mpeg" : `audio/${ext}`;
    return new Blob([bytes as any], { type: mime });
  }
  /** A decoded sheet, or null when the file is missing or broken. */
  sheet(path: string | null): Promise<Sheet | null> {
    if (!path) return Promise.resolve(null);
    let hit = this.sheets.get(path);
    if (!hit) this.sheets.set(path, (hit = this.decode(path).catch(() => null)));
    return hit;
  }
  private async decode(path: string): Promise<Sheet | null> {
    const blob = await this.blob(path);
    if (!blob) return null;
    const url = URL.createObjectURL(blob);
    try {
      const img = new Image();
      img.src = url;
      await img.decode();
      return img;
    } finally { URL.revokeObjectURL(url); }
  }
}

/** Calls `visit` for every text in the project; what it returns takes the text's place. */
function eachText(node: any, visit: (text: string, field: string) => string | null): void {
  if (!node || typeof node !== "object") return;
  if (Array.isArray(node) && typeof node[0] === "number") return; // tile layers
  for (const field of Object.keys(node)) {
    const value = node[field];
    if (typeof value === "string") {
      const now = visit(value, field);
      if (now === null) delete node[field];
      else if (now !== value) node[field] = now;
    } else eachText(value, visit);
  }
}
const partsOf = (project: any): any => {
  const parts = { ...project };
  for (const other of ["assets", "importReport", "autotiles", "plugins"]) delete parts[other];
  return parts;
};

/** Swap one tile number for another on every map. */
function swapTile(project: any, from: number, to: number, pass: boolean | null): void {
  for (const map of project.maps || []) {
    const { ground = [], decor = [], decor2 = [] } = map.layers || {};
    if (pass !== null && Array.isArray(map.passOv)) {
      for (let i = 0; i < ground.length; i++) {
        if ((decor2[i] || decor[i] || ground[i]) === from && !map.passOv[i]) map.passOv[i] = pass ? 1 : 2;
      }
    }
    for (const layer of Object.values(map.layers || {}) as number[][]) {
      for (let i = 0; i < layer.length; i++) if (layer[i] === from) layer[i] = to;
    }
  }
}

/** Bring the used art and sound into the library. Changes `project` and `report`. */
export async function bringInArt(
  source: MzFileSource, conv: MzProjectResult, project: any, report: ImportReportDoc, progress: Progress,
): Promise<void> {
  if (!libraryAvailable()) return;
  const files = new ArtFiles(source, conv.raw.assetPaths || [], (conv.raw.system as any).encryptionKey);
  if (!files.paths.length) return;
  const game = partsOf(project);
  const missing = new Set<string>(); // report lines that are still true
  const brought = { pictures: 0, sounds: 0 };
  const lost: string[] = [];

  /** Hand items to the library a few at a time, so the note on screen keeps moving. */
  const store = async (label: string, items: ImportItem[]): Promise<string[]> => {
    const keys: string[] = [];
    for (let i = 0; i < items.length; i += 60) {
      await progress(tr("{label} ({n} of {n2})…", { label, n: Math.min(i + 60, items.length), n2: items.length }));
      keys.push(...(await importAssets(items.slice(i, i + 60))).map((m) => m.key));
    }
    return keys;
  };
  const cut = async (type: AssetType, name: string, sheet: Sheet, x: number, y: number, w: number, h: number): Promise<ImportItem> => {
    const c = canvasOf(Math.round(w), Math.round(h));
    c.getContext("2d")!.drawImage(sheet, x, y, w, h, 0, 0, c.width, c.height);
    return { blob: await pngOf(c), name, exactName: name, type, tags: ["rpg-maker"] };
  };

  // ---- the map's tiles ----
  await progress(tr("Cutting out your map tiles…"));
  const sheetOf = (names: string[] | undefined, family: RmTileFamily): Promise<Sheet | null> =>
    files.sheet(files.find("img/tilesets", (names || [])[SHEET_SLOT[family] ?? -1] || ""));
  const tilesets = (conv.raw.tilesets || []).filter(Boolean) as any[];
  const tileItems: ImportItem[] = [], tileKeys: string[] = [];
  for (const key of Object.keys(conv.assetTiles)) {
    const m = /^asset:tilesets\/(.+)_(a5|b|c|d|e)-t(\d+)(?:\.\w+)?$/.exec(key);
    const set = m && tilesets.find((t) => slugName(t.name || `tileset-${t.id}`) === m[1]);
    const family = (m ? m[2].toUpperCase() : "B") as RmTileFamily;
    const sheet = set ? await sheetOf(set.tilesetNames, family) : null;
    if (!m || !sheet) { lost.push(tr("map tiles")); continue; }
    const size = sheet.naturalWidth / SHEET_COLS[family]!;
    const { col, row } = plainTileCell(family, Number(m[3]));
    if (size < 4 || (row + 1) * size > sheet.naturalHeight) { lost.push(tr("map tiles")); continue; }
    tileItems.push(await cut("tilesets", key.slice("asset:tilesets/".length), sheet, col * size, row * size, size, size));
    tileKeys.push(key);
  }
  const owner = new Map<string, number>();
  const tileIds = project.assets.tiles;
  (await store(tr("Bringing in your map tiles"), tileItems)).forEach((now, i) => {
    const was = tileKeys[i], id = tileIds[was];
    if (owner.has(now)) {
      // Two tiles with the same picture share one entry; the cells keep their own passability.
      const passable = (k: string): boolean => /\.(pass|terrain)$/.test(k);
      swapTile(project, id, owner.get(now)!, passable(was) === passable(now) ? null : passable(was));
      delete tileIds[was];
      return;
    }
    if (now !== was) {
      delete tileIds[was];
      tileIds[now] = id;
      for (const set of project.tilesets || []) {
        if (set.tileProps && set.tileProps[was]) { set.tileProps[now] = set.tileProps[was]; delete set.tileProps[was]; }
      }
    }
    owner.set(now, id);
    brought.pictures++;
  });

  // ---- terrains (water, grass, roofs, walls) ----
  for (const group of project.autotiles || []) {
    const from = conv.terrainSources[group.id];
    if (!from) continue;
    const set = tilesets.find((t) => t.id === from.tilesetId);
    const sheet = set ? await sheetOf(set.tilesetNames, from.family) : null;
    const size = sheet ? sheet.naturalWidth / 16 : 0;
    if (!sheet || size < 4) { lost.push(tr("map tiles")); continue; }
    const { frames, copies } = terrainCut(from.kind);
    const half = size / 2, c = canvasOf(Math.round(size * 2 * frames), Math.round(size * 3)), g = c.getContext("2d")!;
    for (const q of copies) g.drawImage(sheet, q.sx * half, q.sy * half, half, half, q.dx * half, q.dy * half, half, half);
    group.sheet = c.toDataURL("image/png");
    group.kind = frames > 1 ? "a1" : from.family === "A4" ? "a4" : "blob47";
    if (frames > 1) group.anim = { frames, fps: WATER_FPS }; else delete group.anim;
    brought.pictures++;
  }

  // ---- characters, their faces, and monsters ----
  await progress(tr("Cutting out your characters…"));
  const wanted = new Set<string>(), monsters = new Set<string>(), pictures = new Set<string>(), sounds = new Set<string>();
  eachText(game, (text, field) => {
    if (field === "charset" || field === "face") wanted.add(text);
    else if (field === "sprite") monsters.add(text);
    if (text.startsWith("asset:pictures/")) pictures.add(text);
    else if (text.startsWith("asset:audio/")) sounds.add(text);
    return text;
  });
  const people: ImportItem[] = [], peopleKeys: string[] = [];
  for (const path of files.list("img/characters")) {
    const name = baseName(path), single = isSingleCharacter(name);
    for (let i = 0; i < (single ? 1 : 8); i++) {
      const key = characterKey(name, i);
      if (!wanted.has(key) || peopleKeys.includes(key)) continue;
      const sheet = await files.sheet(path);
      if (!sheet || sheet.naturalWidth < 12) break;
      const w = sheet.naturalWidth / (single ? 1 : 4), h = sheet.naturalHeight / (single ? 1 : 2);
      people.push(await cut("characters", key, sheet, (i % 4) * w, Math.floor(i / 4) * h, w, h));
      peopleKeys.push(key);
    }
  }
  const newPeople = new Map<string, string>();
  (await store(tr("Bringing in your characters"), people)).forEach((now, i) => newPeople.set(peopleKeys[i], now));
  brought.pictures += people.length;

  // Atlas finds a face by its character's name. A hero may pair any face with any
  // walking sprite, so heroes go first; other faces belong to the sprite of the same name.
  const faceFor = new Map<string, string>(), faceItems: ImportItem[] = [];
  const addFace = async (faceName: string, index: number, character: string | undefined): Promise<void> => {
    const face = characterKey(faceName, index);
    if (!face || !character || faceItems.some((f) => f.exactName === character)) return;
    const sheet = await files.sheet(files.find("img/faces", faceName));
    if (!sheet || sheet.naturalWidth < 8) return;
    const w = sheet.naturalWidth / 4, h = sheet.naturalHeight / 2;
    faceItems.push(await cut("facesets", character, sheet, (index % 4) * w, Math.floor(index / 4) * h, w, h));
    if (!faceFor.has(face)) faceFor.set(face, "asset:characters/" + character);
  };
  const nameOf = (key: string): string | undefined => newPeople.get(key)?.slice("asset:characters/".length);
  for (const a of (conv.raw.actors || []).filter(Boolean) as any[]) {
    await addFace(a.faceName || "", a.faceIndex || 0, nameOf(characterKey(a.characterName || "", a.characterIndex || 0)));
  }
  for (const path of files.list("img/faces")) {
    for (let i = 0; i < 8; i++) {
      const key = characterKey(baseName(path), i);
      if (wanted.has(key) && !faceFor.has(key)) await addFace(baseName(path), i, nameOf(key));
    }
  }
  await store(tr("Bringing in your characters' faces"), faceItems);
  brought.pictures += faceItems.length;

  const sideView = !!(conv.raw.system as any).optSideView;
  const beasts: ImportItem[] = [], beastKeys: string[] = [];
  for (const folder of sideView ? ["img/sv_enemies", "img/enemies"] : ["img/enemies", "img/sv_enemies"]) {
    for (const path of files.list(folder)) {
      const key = slugKey(baseName(path));
      if (!monsters.has(key) || beastKeys.includes(key)) continue;
      const blob = (await files.sheet(path)) && (await files.blob(path));
      if (!blob) continue;
      beasts.push({ blob, name: key, exactName: key, type: "enemies", tags: ["rpg-maker"] });
      beastKeys.push(key);
    }
  }
  const newBeasts = new Map<string, string>();
  (await store(tr("Bringing in your monsters"), beasts)).forEach((now, i) => newBeasts.set(beastKeys[i], now));
  brought.pictures += beasts.length;

  // ---- whole pictures: Show Picture, backgrounds, animations, the title ----
  const title = files.find("img/titles1", (conv.raw.system as any).title1Name || "");
  const titleKey = title ? "asset:pictures/" + slugName(baseName(title)) : "";
  if (titleKey) pictures.add(titleKey);
  const whole: ImportItem[] = [], wholeKeys: string[] = [];
  for (const folder of ["img/titles1", "img/pictures", "img/parallaxes", "img/battlebacks1", "img/battlebacks2", "img/animations"]) {
    for (const path of files.list(folder)) {
      const name = slugName(baseName(path)), key = "asset:pictures/" + name;
      if (!pictures.has(key) || wholeKeys.includes(key)) continue;
      const blob = (await files.sheet(path)) && (await files.blob(path));
      if (!blob) continue;
      whole.push({ blob, name, exactName: name, type: "pictures", tags: ["rpg-maker"] });
      wholeKeys.push(key);
    }
  }
  const renamed = new Map<string, string>();
  (await store(tr("Bringing in your pictures"), whole)).forEach((now, i) => renamed.set(wholeKeys[i], now));
  brought.pictures += whole.length;
  if (titleKey && renamed.has(titleKey)) project.system.titlePicture = renamed.get(titleKey);

  // ---- sounds ----
  const tunes: ImportItem[] = [], tuneKeys: string[] = [];
  for (const kind of ["bgm", "bgs", "me", "se"]) {
    for (const key of sounds) {
      if (tuneKeys.includes(key)) continue;
      const path = files.find("audio/" + kind, key.slice("asset:audio/".length));
      const blob = path && (await files.blob(path));
      if (!blob || !path) continue;
      const file = baseName(path);
      tunes.push({ blob, name: file, exactName: slugName(file), type: "audio", kind, tags: ["rpg-maker"] });
      tuneKeys.push(key);
    }
  }
  (await store(tr("Bringing in your music and sounds"), tunes)).forEach((now, i) => renamed.set(tuneKeys[i], now));
  brought.sounds = tunes.length;

  // ---- point the game at all of it ----
  eachText(game, (text, field) => {
    if (field === "charset") {
      // "vehicle" stands for a boat, ship or airship the game never dressed.
      if (!newPeople.has(text) && text !== "vehicle" && Assets.charsetIndex(text) < 0) lost.push("characters");
      return newPeople.get(text) ?? text;
    }
    // Only a face that really arrived; an unknown one would show an empty box.
    if (field === "face") {
      const now = faceFor.get(text) ?? newPeople.get(text) ?? null;
      if (!now) missing.add("message portraits");
      return now;
    }
    if (field === "sprite") {
      if (!newBeasts.has(text) && !Assets.ENEMY_TYPES.includes(text)) lost.push("monsters");
      return newBeasts.get(text) ?? text;
    }
    if (pictures.has(text) && !renamed.has(text)) lost.push("pictures");
    if (sounds.has(text) && !renamed.has(text)) lost.push(tr("music and sounds"));
    return renamed.get(text) ?? text;
  });
  await bringInIcons(files, conv, project, game);

  // ---- tell the truth in the report ----
  if (!brought.pictures && !brought.sounds) return;
  const settled: Record<string, () => boolean> = {
    "picture image files": () => !lost.includes("pictures"),
    "battle background image files": () => !lost.includes("pictures"),
    "background picture files": () => !lost.includes("pictures"),
    "battle animation sheet images": () => !lost.includes("pictures"),
    "message portraits": () => !missing.has("message portraits"),
    "title screen background": () => !!project.system.titlePicture,
    "a hero's picture change": () => !lost.includes("characters"),
    "a vehicle's picture change": () => !lost.includes("characters"),
  };
  report.lines = report.lines.filter((l) => !(l.what in settled && settled[l.what]()));
  for (const what of new Set(lost)) {
    report.lines.push({
      area: "Art and sound", kind: "partial", what: tr("some {what}", { what }), count: lost.filter((x) => x === what).length,
      detail: tr("their files weren't in the project folder (or couldn't be read), so paste them into your game's import-assets folder"),
    });
  }
  Object.assign(report.summary, brought);
}

/** RM icons are 32px cells of one big sheet. The used ones join Atlas's own
 *  icons, and every item, skill and message is given the new number. */
async function bringInIcons(files: ArtFiles, conv: MzProjectResult, project: any, game: any): Promise<void> {
  const sheet = await files.sheet(files.find("img/system", "IconSet"));
  if (!sheet || sheet.naturalWidth < 16 * 8) return;
  const size = sheet.naturalWidth / 16, list: string[] = project.assets.icons = (project.assets.icons || []).slice();
  const numbers = new Map<number, number>();
  const iconFor = (old: number): number => {
    let now = numbers.get(old);
    if (now == null) {
      const x = (old % 16) * size, y = Math.floor(old / 16) * size;
      if (y + size > sheet.naturalHeight) return old;
      const c = canvasOf(32, 32);
      c.getContext("2d")!.drawImage(sheet, x, y, size, size, 0, 0, 32, 32);
      now = Assets.BASE_ICON_COUNT + list.length;
      list.push(c.toDataURL("image/png"));
      numbers.set(old, now!);
    }
    return now!;
  };
  for (const part of ["items", "weapons", "armors", "skills", "states"] as const) {
    if (!conv.db[part].length) continue; // nothing came in, so these are Atlas's own rows
    for (const row of project[part] || []) if (row && Number(row.icon) > 0) row.icon = iconFor(Number(row.icon));
  }
  eachText(game, (text) => text.replace(/\\I\[(\d+)\]/gi, (_all, n) => `\\I[${iconFor(Number(n))}]`));
}
