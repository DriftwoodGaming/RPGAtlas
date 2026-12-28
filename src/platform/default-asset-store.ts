/* RPGAtlas — src/platform/default-asset-store.ts
   Picks this session's AssetStore (Phase 6 Stage A): Tauri FS commands under
   the desktop wrapper, IndexedDB in the browser, null when neither is usable
   (the library degrades to shipped assets only). A playtest reads the open
   game's own folder instead: that is where the editor keeps imported art.
   Dynamic imports keep each driver out of the other platform's bundle path.
   GPL-3.0-or-later. */

/* eslint-disable @typescript-eslint/no-explicit-any */

import type { AssetStore } from "../shared/services";

/** localStorage: the folder of the game the editor has open. The playtest window
 *  shares it, along with the project itself (rpgatlas_project). */
const OPEN_ROOT_KEY = "rpgatlas_project_root";

/** The editor opened the game in `root` (null = a game without a folder). */
export function noteOpenRoot(root: string | null): void {
  try {
    if (root) localStorage.setItem(OPEN_ROOT_KEY, root);
    else localStorage.removeItem(OPEN_ROOT_KEY);
  } catch {
    /* no storage: a playtest has no project to read either */
  }
}

/** The store a playtest reads its pictures and sounds from. */
export async function createPlaytestAssetStore(): Promise<AssetStore | null> {
  try {
    const root = localStorage.getItem(OPEN_ROOT_KEY);
    const fake = (window as any).__ATLAS_TEST_HOST__;
    if (root && (fake || (window as any).__TAURI__)) {
      const { ProjectAssetStore } = await import("./project-asset-store");
      return new ProjectAssetStore(root, fake || (await import("./tauri/project-host")).projectHost);
    }
  } catch (e) {
    console.warn("[library] the game's own folder can't be read", e);
  }
  return createDefaultAssetStore();
}

export async function createDefaultAssetStore(): Promise<AssetStore | null> {
  try {
    if (typeof window === "undefined") return null;
    if ((window as any).__TAURI__) {
      const m = await import("./tauri/fs-asset-store");
      return new m.FsAssetStore();
    }
    if (window.indexedDB) {
      const m = await import("./browser/idb-asset-store");
      return new m.IdbAssetStore();
    }
  } catch (e) {
    console.warn("[library] no asset store available", e);
  }
  return null;
}
