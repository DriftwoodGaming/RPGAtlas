/* RPGAtlas — src/shared/asset-library.ts
   The asset library service (Phase 6 Stage A): everything above the AssetStore
   drivers (IndexedDB / Tauri FS) and below the UI. Owns:

   - the merged catalog published to js/assets.js via
     window.RPGATLAS_LIBRARY_ASSETS (image types only; audio stays here),
   - imports (slugging, SHA-256 content dedupe, name-collision suffixes,
     dimension/duration probing),
   - the used-asset audit (usedAssetKeys — the Phase 0 collectUsedExternalKeys
     walk extended to audio keys, ambience layers, system sounds, vehicle
     charsets, and animation flipbook sheets),
   - reference rewriting for renames (rewriteAssetKey),
   - project-embedded assets: embed used library blobs on FILE save/export,
     consume-and-strip them on file load, strip them from every localStorage
     autosave (the store already holds the blobs on this device).

   The asset reference is the string key "asset:<type>/<name>" — unchanged
   from the existing js/assets.js convention, so shipped img/ assets, library
   assets, and embedded assets resolve through one namespace (later sources
   shadow earlier ones at bind time).

   Pure helpers are exported for vitest; the stateful singleton is inert until
   initAssetLibrary() runs (boots pass a store, or null to degrade to
   shipped-assets-only). GPL-3.0-or-later (see LICENSE). */

/* eslint-disable @typescript-eslint/no-explicit-any */

import type { AssetMeta, AssetStore } from "./services";
import { tileId } from "./tile-flags";

export const IMAGE_ASSET_TYPES = ["characters", "facesets", "enemies", "tilesets", "pictures"] as const;
export const ASSET_TYPES = [...IMAGE_ASSET_TYPES, "audio"] as const;
export type AssetType = AssetMeta["type"];

export const ASSET_PREFIX = "asset:";

/** "asset:<type>/<name>" — the stable reference. */
export function assetKeyOf(type: string, name: string): string {
  return ASSET_PREFIX + type + "/" + name;
}

export function isAssetKey(value: unknown): value is string {
  return typeof value === "string" && value.startsWith(ASSET_PREFIX);
}

/** Parse an asset key; null when it isn't one. */
export function parseAssetKey(key: string): { type: string; name: string } | null {
  if (!isAssetKey(key)) return null;
  const rest = key.slice(ASSET_PREFIX.length);
  const slash = rest.indexOf("/");
  if (slash <= 0) return null;
  return { type: rest.slice(0, slash), name: rest.slice(slash + 1) };
}

/** File name → library slug: extension stripped, lowercased, everything
 *  outside [a-z0-9._-] collapsed to "-". Keeps the ".pass"/".terrain" tile
 *  suffix convention intact (dots survive). */
export function slugName(raw: string): string {
  const base = String(raw).replace(/^.*[\\/]/, "").replace(/\.[a-z0-9]+$/i, "");
  const slug = base
    .toLowerCase()
    .replace(/[^a-z0-9._-]+/g, "-")
    .replace(/-{2,}/g, "-")
    .replace(/^[-.]+|[-.]+$/g, "");
  return slug || "asset";
}

/** First free name among name, name-2, name-3, … given taken names. */
export function collisionName(name: string, taken: Set<string>): string {
  if (!taken.has(name)) return name;
  // Keep a trailing ".pass"/".terrain" convention suffix at the end where the
  // tile pipeline expects it: "cliff.pass" → "cliff-2.pass".
  const m = /^(.*?)(\.(?:pass|terrain))?$/.exec(name)!;
  const stem = m[1];
  const suffix = m[2] || "";
  for (let i = 2; ; i++) {
    const candidate = stem + "-" + i + suffix;
    if (!taken.has(candidate)) return candidate;
  }
}

/** SHA-256 hex of a blob (crypto.subtle — browser and Node ≥ 18). */
export async function sha256Hex(blob: Blob): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", await blob.arrayBuffer());
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("");
}

/** Guess an audio asset's role from its file name (editable in the browser
 *  UI): music/bgm → bgm, ambience/bgs/loop → bgs, jingle/victory/me → me,
 *  everything else → se. */
export function guessAudioKind(name: string): string {
  // Normalize -_. separators to spaces so \b matches "rain_ambience" etc.
  const n = String(name).toLowerCase().replace(/\.[a-z0-9]+$/, "").replace(/[^a-z0-9]+/g, " ");
  if (/\b(bgm|music|theme|song)\b/.test(n)) return "bgm";
  if (/\b(bgs|ambien\w*|atmo\w*)\b/.test(n)) return "bgs";
  if (/\b(me|jingle|victory|fanfare)\b/.test(n)) return "me";
  return "se";
}

// ---------------------------------------------------------------------------
// data URL <-> Blob (no FileReader dependency, so tests run under plain Node)
// ---------------------------------------------------------------------------

export async function blobToDataUrl(blob: Blob): Promise<string> {
  const bytes = new Uint8Array(await blob.arrayBuffer());
  let bin = "";
  const CHUNK = 0x8000;
  for (let i = 0; i < bytes.length; i += CHUNK) {
    bin += String.fromCharCode(...bytes.subarray(i, i + CHUNK));
  }
  return "data:" + (blob.type || "application/octet-stream") + ";base64," + btoa(bin);
}

export function dataUrlToBlob(src: string): Blob {
  const m = /^data:([^;,]*)(;base64)?,(.*)$/s.exec(src);
  if (!m) throw new Error("not a data URL");
  const mime = m[1] || "application/octet-stream";
  if (m[2]) {
    const bin = atob(m[3]);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return new Blob([bytes], { type: mime });
  }
  return new Blob([decodeURIComponent(m[3])], { type: mime });
}

// ---------------------------------------------------------------------------
// The used-asset audit
// ---------------------------------------------------------------------------

/** Minimal catalog entry for audit pairing (a character's same-named faceset
 *  is used with it — the rule js/assets.js has always applied on export). */
export interface CatalogEntry {
  key: string;
  type: string;
  name: string;
}

/** Visit every place in the project that holds an `asset:` key. Walks the whole
 *  document, so a new command or field that names art is covered the day it is
 *  added. Skipped: `assets` (the tile registry lists every tile, used or not)
 *  and number arrays (tile layers, which refer to art by id). */
function eachAssetRef(project: any, visit: (holder: any, field: string | number, key: string) => void): void {
  const walk = (node: any) => {
    if (Array.isArray(node)) {
      if (typeof node[0] === "number") return;
      node.forEach((value, i) => (isAssetKey(value) ? visit(node, i, value) : walk(value)));
    } else if (node && typeof node === "object") {
      for (const field of Object.keys(node)) {
        if (isAssetKey(node[field])) visit(node, field, node[field]);
        else walk(node[field]);
      }
    }
  };
  for (const part of Object.keys(project || {})) {
    if (part !== "assets") walk(project[part]);
  }
}

/** The tile numbers on 3D pieces. */
const pieceTiles = (pieces: any[]): number[][] =>
  (pieces || []).flatMap((piece) => [[piece.top, piece.front, piece.side], Object.values(piece.paint || {}) as number[]]);

/** Every list of tile numbers on a map: the four classic layers, any extra
 *  ones, the pictures on its 3D pieces, and the tiles its automap rules name.
 *  js/assets.js collectUsedExternalKeys walks the same places for exported
 *  games, except the rules, which only the editor reads. */
function tileArrays(map: any): number[][] {
  const out: number[][] = Object.values(map.layers || {});
  const add = (layers: any[]) => {
    for (const layer of layers || []) {
      if (Array.isArray(layer.data)) out.push(layer.data);
      if (Array.isArray(layer.children)) add(layer.children);
    }
  };
  add(map.layersAdv);
  out.push(...pieceTiles(map.build?.pieces));
  for (const rule of map.automapRules || []) {
    for (const part of [...(rule.if || []), ...(rule.then || [])]) out.push([part.tile, part.terrain]);
  }
  return out;
}

/** The same for what waits in the editor to be placed again: the author's saved
 *  pieces (Library ▸ Mine) and stamps. Games never read these, so they are not
 *  in collectUsedExternalKeys. */
function savedTileArrays(project: any): number[][] {
  return [
    ...pieceTiles((project.piecePresets || []).flatMap((saved: any) => saved.pieces || [])),
    ...(project.stamps || []).flatMap((stamp: any) => Object.values(stamp.layers || {})),
  ];
}

/** Every `asset:` key the project uses: anything a page, command, map or
 *  Database entry names (a character brings its same-named faceset along, via
 *  `catalog`), plus the tiles on its maps and in saved pieces and stamps, through
 *  the proj.assets.tiles key→id registry.
 *  Pure — feeds export embedding, the browser's used/unused badges, rename
 *  rewrites, and delete warnings. */
export function usedAssetKeys(project: any, catalog: CatalogEntry[] = []): Set<string> {
  const used = new Set<string>();
  const facesByName = new Map<string, CatalogEntry>();
  const byKey = new Map<string, CatalogEntry>();
  for (const entry of catalog) {
    byKey.set(entry.key, entry);
    if (entry.type === "facesets") facesByName.set(entry.name, entry);
  }
  const hit = (key: any) => {
    if (!isAssetKey(key)) return;
    used.add(key);
    // A used character brings its same-named faceset along (message faces).
    const entry = byKey.get(key);
    if (entry && entry.type === "characters") {
      const face = facesByName.get(entry.name);
      if (face) used.add(face.key);
    }
  };

  eachAssetRef(project, (_holder, _field, key) => hit(key));

  // Painted tiles reference by numeric id; proj.assets.tiles is the
  // key → id registry bindExternalAssets maintains. Invert it once.
  const tileKeyById = new Map<number, string>();
  const tileIds = (project.assets && project.assets.tiles) || {};
  for (const key of Object.keys(tileIds)) tileKeyById.set(Number(tileIds[key]), key);

  if (tileKeyById.size) {
    for (const cells of [...(project.maps || []).flatMap(tileArrays), ...savedTileArrays(project)]) {
      for (const raw of cells || []) {
        const key = raw && tileKeyById.get(tileId(raw));
        if (isAssetKey(key)) used.add(key);
      }
    }
  }
  return used;
}

/** Rewrite every reference to `oldKey` in the project to `newKey` (rename
 *  support). Walks the same surfaces as usedAssetKeys; also re-keys the
 *  proj.assets.tiles registry entry, preserving the painted tile id. Mutates
 *  the project; returns the number of replaced references. */
export function rewriteAssetKey(project: any, oldKey: string, newKey: string): number {
  let count = 0;
  eachAssetRef(project, (holder, field, key) => {
    if (key !== oldKey) return;
    holder[field] = newKey;
    count++;
  });
  const tileIds = project.assets && project.assets.tiles;
  if (tileIds && Object.prototype.hasOwnProperty.call(tileIds, oldKey)) {
    tileIds[newKey] = tileIds[oldKey];
    delete tileIds[oldKey];
    count++;
  }
  const sizes = project.assets && project.assets.charSizes;
  if (sizes && sizes[oldKey] != null) {
    sizes[newKey] = sizes[oldKey];
    delete sizes[oldKey];
  }
  return count;
}

// ---------------------------------------------------------------------------
// The library singleton
// ---------------------------------------------------------------------------

let store: AssetStore | null = null;
let metas: AssetMeta[] = [];
const urls = new Map<string, string>(); // key → object URL (images eager, audio lazy)

function makeUrl(key: string, blob: Blob): string {
  const prev = urls.get(key);
  if (prev) URL.revokeObjectURL(prev);
  const url = URL.createObjectURL(blob);
  urls.set(key, url);
  return url;
}

/** The image-type entries js/assets.js consumes ({type,name,src} + extras),
 *  i.e. window.RPGATLAS_LIBRARY_ASSETS. Only entries whose blob resolved to
 *  an object URL are listed. */
export function libraryImageEntries(): any[] {
  const out: any[] = [];
  for (const meta of metas) {
    if (meta.type === "audio") continue;
    const src = urls.get(meta.key);
    if (!src) continue;
    out.push({ type: meta.type, name: meta.name, src, key: meta.key, meta: meta.meta });
  }
  return out;
}

function publish(): void {
  if (typeof window !== "undefined") {
    (window as any).RPGATLAS_LIBRARY_ASSETS = libraryImageEntries();
  }
}

/** All library metadata (browser UI, audit callers). Snapshot copy. */
export function libraryMetas(): AssetMeta[] {
  return metas.slice();
}

/** Audit catalog view of the library (usedAssetKeys pairing). */
export function libraryCatalog(): CatalogEntry[] {
  return metas.map((m) => ({ key: m.key, type: m.type, name: m.name }));
}

/** Synchronous URL for an already-materialized library asset (images are
 *  eager at init/import). In standalone game exports the library is absent
 *  and used assets ride in window.RPGATLAS_ASSETS — fall through to their
 *  embedded data URLs so the same reference resolves in both worlds. */
export function assetUrlSync(key: string): string | null {
  const hit = urls.get(key);
  if (hit) return hit;
  if (typeof window !== "undefined") {
    const embedded = (window as any).RPGATLAS_ASSETS;
    if (Array.isArray(embedded)) {
      const entry = embedded.find((e: any) => e && assetKeyOf(e.type, e.name) === key);
      if (entry && entry.src) return entry.src;
    }
  }
  return null;
}

/** Flipbook-sheet resolver for the anim player (PlayEnv.resolveSheet):
 *  asset keys resolve through the library/embedded assets, everything else
 *  (URLs, "icons") passes through. */
export function resolvePlaybackSheet(sheet: string): string | null {
  return isAssetKey(sheet) ? assetUrlSync(sheet) : sheet;
}

/** Object URL for a library asset's blob (lazy for audio). Null when absent. */
export async function assetUrl(key: string): Promise<string | null> {
  const hit = urls.get(key);
  if (hit) return hit;
  if (!store) return null;
  const blob = await store.get(key);
  return blob ? makeUrl(key, blob) : null;
}

/** Initialize the library over a store (null = degrade to shipped-only).
 *  Loads metadata, eagerly materializes image object URLs (js/assets.js binds
 *  them at boot), publishes window.RPGATLAS_LIBRARY_ASSETS. Failures degrade
 *  to an empty library with a console warning — a broken IndexedDB must never
 *  block the editor. */
export async function initAssetLibrary(assetStore: AssetStore | null): Promise<void> {
  store = assetStore;
  metas = [];
  for (const url of urls.values()) URL.revokeObjectURL(url);
  urls.clear();
  if (store) {
    try {
      metas = await store.list();
      const images = metas.filter((m) => m.type !== "audio");
      if (store.getAllBlobs) {
        // Bulk fast-path: one pass over the blob store. Firing get() per key
        // put thousands of concurrent transactions in flight on a big
        // (oversliced) library — enough to crash the renderer at boot.
        const blobs = await store.getAllBlobs();
        for (const m of images) {
          const blob = blobs.get(m.key);
          if (blob) makeUrl(m.key, blob);
          else console.warn("[library] blob unavailable for " + m.key);
        }
      } else {
        // Per-key store (Tauri FS): read through a small pool, never all at once.
        const POOL = 16;
        let next = 0;
        const worker = async () => {
          for (;;) {
            const m = images[next++];
            if (!m) return;
            try {
              const blob = await store!.get(m.key);
              if (blob) makeUrl(m.key, blob);
            } catch (e) {
              console.warn("[library] blob unavailable for " + m.key, e);
            }
          }
        };
        await Promise.all(Array.from({ length: Math.min(POOL, images.length) }, worker));
      }
    } catch (e) {
      console.warn("[library] unavailable — shipped assets only", e);
      store = null;
      metas = [];
    }
  }
  publish();
}

export function libraryAvailable(): boolean {
  return !!store;
}

// ---------------------------------------------------------------------------
// Imports
// ---------------------------------------------------------------------------

export interface ImportItem {
  blob: Blob;
  /** Original file name (slug + extension/mime hints). */
  name: string;
  /** Explicit type; images REQUIRE one (the UI passes its active tab). */
  type?: AssetType;
  kind?: string;
  tags?: string[];
  meta?: Record<string, any>;
  /** Pre-slugged name to keep verbatim (embedded-asset intake); still gets a
   *  collision suffix when a different-content asset owns it. */
  exactName?: string;
  /** Project Harbor H4: for an already-in-place assets/ file (auto-discovery, H4·B),
   *  its project-relative path. The per-project store ADOPTS it — indexes without
   *  rewriting — so the child's file is never moved. Ignored by the browser store. */
  relPath?: string;
  /** Project Harbor H4: the in-place file's last-modified time (epoch ms), recorded
   *  on the meta so a later focus-scan can skip it unchanged without re-hashing. */
  mtimeMs?: number;
}

export interface ImportOptions {
  /** Fill w/h (images) or dur (audio) on the meta. The default probe uses
   *  Image/Audio elements and silently skips outside a DOM. Injectable for
   *  tests. */
  probe?: (blob: Blob, meta: AssetMeta) => Promise<void>;
}

function detectType(item: ImportItem): AssetType {
  if (item.type) return item.type;
  const mime = item.blob.type || "";
  if (mime.startsWith("audio/")) return "audio";
  if (/\.(ogg|mp3|wav|m4a|flac)$/i.test(item.name)) return "audio";
  throw new Error("Image imports need a target type (characters/facesets/enemies/tilesets/pictures): " + item.name);
}

async function domProbe(blob: Blob, meta: AssetMeta): Promise<void> {
  if (typeof document === "undefined") return;
  const url = URL.createObjectURL(blob);
  try {
    if (meta.type === "audio") {
      meta.dur = await new Promise<number>((resolve, reject) => {
        const el = document.createElement("audio");
        el.preload = "metadata";
        el.onloadedmetadata = () => resolve(el.duration);
        el.onerror = () => reject(new Error("audio metadata failed"));
        el.src = url;
      });
    } else {
      const img = new Image();
      await new Promise<void>((resolve, reject) => {
        img.onload = () => resolve();
        img.onerror = () => reject(new Error("image decode failed"));
        img.src = url;
      });
      meta.w = img.naturalWidth;
      meta.h = img.naturalHeight;
    }
  } catch (e) {
    console.warn("[library] probe failed for " + meta.key, e);
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** Import blobs into the library: content-hash dedupe (same type + hash →
 *  existing asset, tags merged), name-collision suffixes, kind guessing for
 *  audio, probing, store put, catalog publish. Returns the resulting metas
 *  (existing ones for dedupe hits) in input order. */
export async function importAssets(items: ImportItem[], opts: ImportOptions = {}): Promise<AssetMeta[]> {
  if (!store) throw new Error("Asset library is unavailable in this session.");
  const probe = opts.probe || domProbe;
  const results: AssetMeta[] = [];
  // Index the catalog once — a sliced tileset sheet imports hundreds of tiles
  // in one call, and the per-item find/filter scans made big batches quadratic.
  const byTypeHash = new Map(metas.map((m) => [m.type + "\0" + m.hash, m]));
  const takenByType = new Map<string, Set<string>>();
  const takenFor = (type: string): Set<string> => {
    let taken = takenByType.get(type);
    if (!taken) {
      taken = new Set(metas.filter((m) => m.type === type).map((m) => m.name));
      takenByType.set(type, taken);
    }
    return taken;
  };
  // The per-project store (H4) offers a batch write so a sliced tileset persists the
  // index once instead of after every one of hundreds of tiles (trap 5). When absent
  // (the IndexedDB browser store) each new asset writes through per-item put(), as before.
  const batch = (store as any).putMany ? ([] as { meta: AssetMeta; blob: Blob }[]) : null;
  for (const item of items) {
    const type = detectType(item);
    const hash = await sha256Hex(item.blob);

    const existing = byTypeHash.get(type + "\0" + hash);
    if (existing) {
      const mergedTags = Array.from(new Set([...(existing.tags || []), ...(item.tags || [])]));
      if (mergedTags.length !== (existing.tags || []).length) {
        existing.tags = mergedTags;
        await store.setMeta(existing);
      }
      results.push(existing);
      continue;
    }

    const taken = takenFor(type);
    const name = collisionName(item.exactName || slugName(item.name), taken);
    const meta: AssetMeta = {
      key: assetKeyOf(type, name),
      type,
      name,
      tags: item.tags ? item.tags.slice() : [],
      bytes: item.blob.size,
      hash,
      addedAt: Date.now(),
      mime: item.blob.type || undefined,
      kind: type === "audio" ? item.kind || guessAudioKind(item.name) : undefined,
      meta: item.meta,
      relPath: item.relPath,
      mtimeMs: item.mtimeMs,
    };
    await probe(item.blob, meta);
    if (batch) batch.push({ meta, blob: item.blob });
    else await store.put(meta, item.blob);
    metas.push(meta);
    byTypeHash.set(type + "\0" + hash, meta);
    taken.add(name);
    if (type !== "audio") makeUrl(meta.key, item.blob);
    results.push(meta);
  }
  if (batch && batch.length) await (store as any).putMany(batch);
  publish();
  return results;
}

/** Give an asset new content while everything that uses it stays as it is (the
 *  picture was changed in the import-assets folder). Returns the new meta. */
export async function replaceAsset(
  key: string,
  blob: Blob,
  extra: Record<string, any> = {},
  opts: ImportOptions = {},
): Promise<AssetMeta | null> {
  const old = metas.find((m) => m.key === key);
  if (!store || !old) return null;
  const next: AssetMeta = {
    ...old,
    hash: await sha256Hex(blob),
    bytes: blob.size,
    mime: blob.type || old.mime,
    mtimeMs: undefined,
    meta: { ...old.meta, ...extra },
  };
  await (opts.probe || domProbe)(blob, next);
  if (store.replace) await store.replace(next, blob);
  else await store.put(next, blob);
  metas = metas.map((m) => (m.key === key ? next : m));
  if (next.type !== "audio") makeUrl(key, blob);
  else dropUrl(key); // fetched again when next played
  publish();
  return next;
}

/** Store an asset again whose file is gone from the game's folder. Same key, so
 *  everything that uses it finds it again. Returns the new meta. */
export async function restoreAsset(
  key: string,
  blob: Blob,
  extra: Record<string, any> = {},
  opts: ImportOptions = {},
): Promise<AssetMeta | null> {
  const old = metas.find((m) => m.key === key);
  if (!store || !old) return null;
  // Without a relPath the store writes a new file and notes where it went.
  const next: AssetMeta = {
    ...old,
    hash: await sha256Hex(blob),
    bytes: blob.size,
    mime: blob.type || old.mime,
    relPath: undefined,
    mtimeMs: undefined,
    meta: { ...old.meta, ...extra },
  };
  await (opts.probe || domProbe)(blob, next);
  await store.put(next, blob);
  metas = metas.map((m) => (m.key === key ? next : m));
  dropUrl(key);
  if (next.type !== "audio") makeUrl(key, blob);
  publish();
  return next;
}

/** Forget assets (one catalog publish at the end). Files in the game's folder stay. */
export async function removeAssets(keys: string[]): Promise<void> {
  await forget(keys, async (doomed) => { for (const key of doomed) await store!.remove(key); });
}

/** The person took these out of the game: their files go out of the way as well. */
export async function discardAssets(keys: string[]): Promise<void> {
  if (store && store.discard) await forget(keys, (doomed) => store!.discard!(doomed));
  else await removeAssets(keys);
}

async function forget(keys: string[], drop: (keys: string[]) => Promise<void>): Promise<void> {
  if (!store || !keys.length) return;
  const doomed = new Set(keys);
  await drop([...doomed]);
  for (const key of doomed) dropUrl(key);
  metas = metas.filter((m) => !doomed.has(m.key));
  publish();
}

function dropUrl(key: string): void {
  const url = urls.get(key);
  if (!url) return;
  URL.revokeObjectURL(url);
  urls.delete(key);
}

/** Update an asset's tags/kind/meta. */
export async function updateAssetMeta(meta: AssetMeta): Promise<void> {
  if (!store) return;
  await store.setMeta(meta);
  const i = metas.findIndex((m) => m.key === meta.key);
  if (i >= 0) metas[i] = meta;
  publish();
}

/** Rename an asset: re-key in the store (put under the new key, remove the
 *  old) and rewrite every reference in the open project. Returns the new
 *  meta, or null when the asset/blob is missing. */
export async function renameAsset(key: string, newName: string, project: any): Promise<AssetMeta | null> {
  if (!store) return null;
  const meta = metas.find((m) => m.key === key);
  if (!meta) return null;
  const taken = new Set(metas.filter((m) => m.type === meta.type && m.key !== key).map((m) => m.name));
  const name = collisionName(slugName(newName), taken);
  if (name === meta.name) return meta;
  const blob = await store.get(key);
  if (!blob) return null;
  const next: AssetMeta = { ...meta, name, key: assetKeyOf(meta.type, name) };
  await store.put(next, blob);
  await store.remove(key);
  metas = metas.map((m) => (m.key === key ? next : m));
  const url = urls.get(key);
  if (url) {
    urls.delete(key);
    urls.set(next.key, url);
  }
  rewriteAssetKey(project, key, next.key);
  publish();
  return next;
}

// ---------------------------------------------------------------------------
// Project-embedded assets (file save/load round-trip across devices)
// ---------------------------------------------------------------------------

/** Autosave hygiene: a copy of the project without embedded asset blobs (the
 *  localStorage document must stay blob-free; this device's library already
 *  has them). Returns the SAME object when there is nothing to strip. */
export function stripEmbeddedAssets<T extends { assets?: any }>(project: T): T {
  if (!project || !project.assets || !project.assets.external) return project;
  const assets = { ...project.assets };
  delete assets.external;
  return { ...project, assets };
}

/** File-save embedding: a copy of the project whose assets.external carries
 *  data URLs for every USED library asset (shipped img/ assets are on every
 *  install and are embedded by the standalone-game export path, not here).
 *  The copy is what gets written to disk; the live project is untouched. */
export async function embedUsedAssets<T extends { assets?: any }>(project: T): Promise<T> {
  const base = stripEmbeddedAssets(project);
  if (!store || metas.length === 0) return base;
  const used = usedAssetKeys(project, libraryCatalog());
  const entries: any[] = [];
  for (const meta of metas) {
    if (!used.has(meta.key)) continue;
    const blob = await store.get(meta.key);
    if (!blob) continue;
    entries.push({
      type: meta.type,
      name: meta.name,
      src: await blobToDataUrl(blob),
      kind: meta.kind,
      meta: meta.meta,
      tags: meta.tags && meta.tags.length ? meta.tags : undefined,
    });
  }
  if (!entries.length) return base;
  return { ...base, assets: { ...(base.assets || { tiles: {} }), external: entries } };
}

/** Standalone-game export: the used AUDIO assets as embeddable entries
 *  ({type:"audio", name, src(data URL), kind, meta}) — the image types ride
 *  the existing js/assets.js exportUsedExternalAssets path; audio lives only
 *  in the library, so the export merges this list in (see persistence.ts). */
export async function exportUsedAudioAssets(project: any): Promise<any[]> {
  if (!store) return [];
  const used = usedAssetKeys(project, libraryCatalog());
  const out: any[] = [];
  for (const meta of metas) {
    if (meta.type !== "audio" || !used.has(meta.key)) continue;
    const blob = await store.get(meta.key);
    if (!blob) continue;
    out.push({ type: "audio", name: meta.name, src: await blobToDataUrl(blob), kind: meta.kind, meta: meta.meta });
  }
  return out;
}

/** File-load intake: import any embedded assets into this device's library
 *  (hash-deduped, so repeated opens are free), then strip them from the
 *  in-memory project — the document stays references-only. When an embedded
 *  asset lands under a different key (name collision with different content,
 *  or hash-dedupe onto an existing asset with another name), the project's
 *  references are rewritten to the landing key so nothing dangles. Mutates
 *  the project. Returns the imported/matched metas ([] when none/no store). */
export async function consumeEmbeddedAssets(project: any): Promise<AssetMeta[]> {
  const entries = project && project.assets && project.assets.external;
  if (!entries || !Array.isArray(entries) || !entries.length) {
    if (entries) delete project.assets.external;
    return [];
  }
  delete project.assets.external;
  if (!store) return [];
  const items: ImportItem[] = [];
  const intendedKeys: string[] = [];
  for (const entry of entries) {
    try {
      const item: ImportItem = {
        blob: dataUrlToBlob(entry.src),
        name: entry.name || "asset",
        type: entry.type,
        kind: entry.kind,
        tags: entry.tags,
        meta: entry.meta,
        exactName: entry.name,
      };
      items.push(item);
      intendedKeys.push(assetKeyOf(entry.type, entry.name));
    } catch (e) {
      console.warn("[library] skipping malformed embedded asset", e);
    }
  }
  const results = await importAssets(items);
  results.forEach((meta, i) => {
    if (meta.key !== intendedKeys[i]) rewriteAssetKey(project, intendedKeys[i], meta.key);
  });
  return results;
}
