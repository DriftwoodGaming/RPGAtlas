/* RPGAtlas — src/editor/project-manager/manager-host.ts
   The Project Manager's view of the world (Project Harbor, Phase H2·A). The
   manager UI talks to ONE interface — `ManagerHost` — so the real Tauri surface
   and the H2·D `?fakehost` test host are interchangeable. The real host delegates
   filesystem work to the H1 `projectHost` façade and pops the parent-directory /
   Browse pickers through the dialog plugin's JS API (available because
   `withGlobalTauri: true` and `dialog:default` is granted — no new command, no new
   capability). docs/harbor-2-spec.md §1.1. GPL-3.0-or-later (see LICENSE). */

/* eslint-disable @typescript-eslint/no-explicit-any */

import { isTauri } from "../../../js/editor/host.js";
import {
  projectHost,
  ProjectHostError,
  type AssetBlobResult,
  type ProjectBundle,
  type ScannedFile,
} from "../../platform/tauri/project-host";
import type { Recent } from "../../shared/recents";
import type { AssetMeta } from "../../shared/services";

/** The project surface the manager depends on. `create`/`open`/`recents*`/`reveal`
 *  mirror the H1 native commands; the two pickers and the optional `exists` are
 *  manager-only concerns. Every method rejects with a `ProjectHostError` carrying a
 *  `ProjectErrorCode`, which the UI resolves to kid copy via project-errors.ts. */
export interface ManagerHost {
  create(parentDir: string, leaf: string, documentJson: string): Promise<ProjectBundle>;
  open(target: string): Promise<ProjectBundle>;
  /** Persist the document into <root>/game.rpgatlas (atomic + rolling backup). The
   *  editor's autosave (persistence.ts, H3·A) drives this once a folder game is open. */
  save(root: string, documentJson: string): Promise<void>;
  recentsList(): Promise<Recent[]>;
  recentsTouch(path: string, name: string): Promise<void>;
  recentsRemove(path: string): Promise<void>;
  reveal(root: string): Promise<void>;
  /** New Project parent-directory picker (native dialog). null = cancelled. */
  pickDirectory(): Promise<string | null>;
  /** Browse (Open) — pick a game folder. null = cancelled. */
  pickFolder(): Promise<string | null>;
  /** Optional existence probe. The real desktop host omits it (the webview cannot
   *  stat the FS without a command/plugin, and H2 adds neither), so a vanished
   *  recent is detected on click; the fake host implements it so the "missing row
   *  up front" behavior is e2e-covered. */
  exists?(path: string): Promise<boolean>;

  /** The project path the exe was launched with (a `.rpgatlas` association or
   *  `RPGAtlas.exe <path>`, Project Harbor H5·A), read-and-cleared once so a later
   *  reload never re-triggers it. `null` = launched plainly → show the launcher.
   *  Absent on hosts that can't be launched with a path (never on the pure browser). */
  takeLaunchPath?(): Promise<string | null>;

  /** Subscribe to "open this project" requests raised by a SECOND launch (Project Harbor
   *  H5·B): tauri-plugin-single-instance forwards the new launch's path to the running
   *  app, which emits `atlas://open-project`. The manager installs one listener that
   *  routes the path through its normal open flow (guarding unsaved work). Absent on hosts
   *  with no second-launch concept (the pure browser never calls it). */
  onOpenProjectRequest?(cb: (path: string) => void): void;

  // --- Per-project asset filesystem (Project Harbor H4·A) -------------------
  // The per-project AssetStore (src/platform/project-asset-store.ts) talks to these,
  // so it works under real desktop AND the ?fakehost test host — the same real-vs-fake
  // split H3 used for `save`. See docs/harbor-4-spec.md §2.
  /** Read `.atlas/library.json` (the per-project asset index) as a JSON string. */
  assetIndexRead(root: string): Promise<string>;
  /** Atomically write `.atlas/library.json`. */
  assetIndexWrite(root: string, json: string): Promise<void>;
  /** Read one asset's bytes: `relPath` (in-place assets/ file) if set, else the cache
   *  blob `.atlas/cache/<hash>`. `null` when the file is gone (→ MISSING_ASSET state). */
  assetRead(root: string, relPath: string | null, hash: string | null): Promise<AssetBlobResult | null>;
  /** Write a whole-file asset in place under `assets/<type>/` (collision-suffixed);
   *  resolves to the actual project-relative path used. */
  assetWriteInPlace(root: string, type: string, fileName: string, dataBase64: string): Promise<string>;
  /** New bytes for a file that is already in `assets/<type>/`. */
  assetReplace(root: string, relPath: string, dataBase64: string): Promise<void>;
  /** Write a derived/sliced blob to the content-addressed cache `.atlas/cache/<hash>`. */
  assetWriteCache(root: string, hash: string, dataBase64: string): Promise<void>;
  /** Delete a cache blob (best-effort; never touches an in-place assets/ file). */
  assetDeleteCache(root: string, hash: string): Promise<void>;
  /** Move an `assets/<type>/` file to `.atlas/removed/` (taken out of the game). */
  assetSetAside(root: string, relPath: string): Promise<void>;
  /** Cheap snapshot of every known file under `assets/<type>/` (no bytes) — H4·B. */
  assetsScan(root: string): Promise<ScannedFile[]>;
  /** Re-create the in-place `assets/` README if the child deleted it (H4·C). */
  ensureAssetsReadme(root: string): Promise<void>;

  // --- The import-assets drop folder ----------------------------------------
  /** Make `<root>/import-assets/` and its sub-folders if they are missing. */
  importEnsure(root: string): Promise<void>;
  /** Open that folder in the file manager. */
  importReveal(root: string): Promise<void>;
  /** Every file in it; relPath starts below `import-assets/`. */
  importScan(root: string): Promise<{ relPath: string; size: number; mtimeMs: number }[]>;
  /** `.atlas/imports.json`: what was already brought in. */
  importBookRead(root: string): Promise<string>;
  importBookWrite(root: string, json: string): Promise<void>;

  // --- Import from RPG Maker ------------------------------------------------
  // Absent on the test host, where the page's own file inputs do the picking.
  /** Pick an RPG Maker project's folder. null = cancelled. */
  pickRmFolder?(): Promise<string | null>;
  /** Its files, as project-relative paths. Rejects when the folder isn't an RPG Maker project. */
  rmFolderScan?(folder: string): Promise<string[]>;
  rmFolderRead?(folder: string, path: string): Promise<Uint8Array>;

  /** New versions of RPGAtlas itself (src/editor/updates.ts). */
  updates?: UpdateHost;

  // --- Legacy global-library bridge (Project Harbor H4·A) -------------------
  // Optional read-only access to the old `<app-data>/library` so opening a project
  // that references global-library assets can copy them into the project's assets/
  // (one-time). The real host wraps the existing app-data `library_*` commands; the
  // pure browser build omits them. See docs/harbor-4-spec.md §2.3.
  globalAssetList?(): Promise<AssetMeta[]>;
  globalAssetRead?(key: string): Promise<Blob | null>;
}

/** The newest published version next to this one (mirrors Rust `Found`). */
export interface UpdateFound { current: string; latest: string; newer: boolean; notes: string }
/** Every call rejects with one of the short codes in src-tauri/src/update.rs. */
export interface UpdateHost {
  check(): Promise<UpdateFound>;
  /** Fetch it, put it in place and restart with `game` open. `progress` gets 0 to 1. */
  install(game: string | null, progress: (part: number) => void): Promise<void>;
  stop(): Promise<void>;
  /** The download page, in the web browser. */
  page(): Promise<void>;
}
export const realUpdates: UpdateHost = {
  check: () => invokeTauri("update_check"),
  install(game, progress) {
    const channel = new (window as any).__TAURI__.core.Channel();
    channel.onmessage = progress;
    return invokeTauri("update_install", { game, progress: channel });
  },
  stop: () => invokeTauri("update_stop"),
  page: () => invokeTauri("update_page"),
};

/** base64 → Blob for the legacy global-library reads (mirrors fs-asset-store.ts). */
function base64ToBlob(base64: string, mime?: string): Blob {
  const bin = atob(base64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new Blob([bytes], mime ? { type: mime } : undefined);
}

/** Raw invoke for the app-data `library_*` commands (the legacy bridge only). */
function invokeTauri(cmd: string, args?: Record<string, unknown>): Promise<any> {
  return (window as any).__TAURI__.core.invoke(cmd, args);
}

/** The dialog plugin's JS API (withGlobalTauri). Missing → a friendly IO error
 *  rather than a raw `undefined is not a function`. */
function tauriDialog(): any {
  const d = (window as any).__TAURI__ && (window as any).__TAURI__.dialog;
  if (!d || typeof d.open !== "function") {
    throw new ProjectHostError("IO", "The folder picker isn't available.");
  }
  return d;
}

/** The dialog `open` result is a string, a string[] (multiple), or null. */
function firstPath(res: unknown): string | null {
  if (typeof res === "string") return res;
  if (Array.isArray(res) && typeof res[0] === "string") return res[0];
  return null;
}

/** The desktop host: H1 native commands + dialog-plugin pickers. */
const realManagerHost: ManagerHost = {
  updates: realUpdates,
  create: (parentDir, leaf, documentJson) => projectHost.create(parentDir, leaf, documentJson),
  open: (target) => projectHost.open(target),
  save: (root, documentJson) => projectHost.save(root, documentJson),
  recentsList: () => projectHost.recentsList(),
  recentsTouch: (path, name) => projectHost.recentsTouch(path, name),
  recentsRemove: (path) => projectHost.recentsRemove(path),
  reveal: (root) => projectHost.reveal(root),
  takeLaunchPath: () => projectHost.takeLaunchPath(),
  onOpenProjectRequest(cb) {
    // The withGlobalTauri event API (core:default covers listen). A second launch's
    // path arrives as the event payload; a missing API just means no second-launch
    // support (never throws — the running editor keeps working).
    const ev = (window as any).__TAURI__ && (window as any).__TAURI__.event;
    if (ev && typeof ev.listen === "function") {
      void ev.listen("atlas://open-project", (e: any) => {
        if (e && typeof e.payload === "string" && e.payload) cb(e.payload);
      });
    }
  },
  async pickDirectory() {
    const res = await tauriDialog().open({
      directory: true,
      multiple: false,
      title: "Choose where to make your game",
    });
    return firstPath(res);
  },
  async pickFolder() {
    const res = await tauriDialog().open({
      directory: true,
      multiple: false,
      title: "Open your game's folder",
    });
    return firstPath(res);
  },

  // Per-project asset filesystem → the H4 project_assets.rs commands via the façade.
  assetIndexRead: (root) => projectHost.assetIndexRead(root),
  assetIndexWrite: (root, json) => projectHost.assetIndexWrite(root, json),
  assetRead: (root, relPath, hash) => projectHost.assetRead(root, relPath, hash),
  assetWriteInPlace: (root, type, fileName, dataBase64) =>
    projectHost.assetWriteInPlace(root, type, fileName, dataBase64),
  assetReplace: (root, relPath, dataBase64) => projectHost.assetReplace(root, relPath, dataBase64),
  assetWriteCache: (root, hash, dataBase64) => projectHost.assetWriteCache(root, hash, dataBase64),
  assetDeleteCache: (root, hash) => projectHost.assetDeleteCache(root, hash),
  assetSetAside: (root, relPath) => projectHost.assetSetAside(root, relPath),
  assetsScan: (root) => projectHost.assetsScan(root),
  ensureAssetsReadme: (root) => projectHost.ensureAssetsReadme(root),
  importEnsure: (root) => projectHost.importEnsure(root),
  importReveal: (root) => projectHost.importReveal(root),
  importScan: (root) => projectHost.importScan(root),
  importBookRead: (root) => projectHost.importBookRead(root),
  importBookWrite: (root, json) => projectHost.importBookWrite(root, json),

  async pickRmFolder() {
    const res = await tauriDialog().open({
      directory: true,
      multiple: false,
      title: "Choose your RPG Maker game's folder",
    });
    return firstPath(res);
  },
  rmFolderScan: (folder) => projectHost.rmFolderScan(folder),
  rmFolderRead: (folder, path) => projectHost.rmFolderRead(folder, path),

  // Legacy bridge → the existing app-data library_* commands (no new Rust needed).
  async globalAssetList() {
    const json: string = await invokeTauri("library_list");
    const parsed = JSON.parse(json || "[]");
    return Array.isArray(parsed) ? (parsed as AssetMeta[]) : [];
  },
  async globalAssetRead(key: string) {
    const res: { data: string; mime?: string } | null = await invokeTauri("library_read", { key });
    if (!res || !res.data) return null;
    return base64ToBlob(res.data, res.mime || undefined);
  },
};

/** True when the URL carries `?fakehost` (the H2·D browser test hook). */
export function hasFakeHostParam(): boolean {
  try {
    return new URLSearchParams(window.location.search).has("fakehost");
  } catch {
    return false;
  }
}

/** Whether the Project Manager should mount at all: desktop, or the test hook. */
export function managerActive(): boolean {
  return isTauri || hasFakeHostParam();
}

/** The host the manager should use right now: the installed fake host if present
 *  (only under ?fakehost), otherwise the real Tauri host. */
export function activeManagerHost(): ManagerHost {
  const fake = (window as any).__ATLAS_TEST_HOST__;
  if (fake) return fake as ManagerHost;
  return realManagerHost;
}
