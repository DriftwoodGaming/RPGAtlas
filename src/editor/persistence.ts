/* RPGAtlas — src/editor/persistence.ts
   Autosave / load / project import & export (wraps js/editor/project-io.js).
   Verbatim move from the editor monolith (Phase 1 Stage C, Package 1):
   logic unchanged, closure vars already routed through editor-state.ts.
   Copyright (C) 2026 RPGAtlas contributors — GPL-3.0-or-later (see LICENSE). */
/* eslint-disable @typescript-eslint/no-explicit-any */

import {
  buildStandaloneGame,
  downloadBlob,
  exportProjectFile,
  exportStandaloneHtml as writeStandaloneHtml,
  loadStandaloneTemplate,
} from "../../js/editor/project-io.js";
import { buildWebZipEntries, buildZip, renderGameIcon } from "./export-web";
import { gamePackageFor, packGame } from "./export-exe";
import * as host from "../../js/editor/host.js";
import { isProjectLike, validateProject } from "../shared/schema";
import { packRecordings } from "../shared/recordings";
import { BrowserProjectRepository } from "../platform/browser/project-repository";
import {
  consumeEmbeddedAssets,
  embedUsedAssets,
  exportUsedAudioAssets,
  libraryImageEntries,
} from "../shared/asset-library";
import { Assets, RA, Sfx, t, editorState as S, editorHooks } from "./editor-state";
import { $, h } from "./dom";
import { modal } from "./modals";
import { flashStatus } from "./map-editor/status";
// Project Harbor H3: desktop folder saving. The active host (real project_save, or
// the ?fakehost test host) writes <root>/game.rpgatlas; the mirror bookkeeping lets a
// crash between the mirror write and the folder write be detected on the next boot.
import { activeManagerHost } from "./project-manager/manager-host";
import { setPendingOpen } from "./project-manager/pending-open";
import {
  MIRROR_META_KEY,
  stringifyMirrorMeta,
  parseMirrorMeta,
  decideExternalChange,
  type MirrorMeta,
} from "../shared/folder-sync";
import { viewportDirty } from "./map-editor/hd-viewport";
import { worldDirty } from "./map-editor/world-view";
import { advDirty } from "./advanced/adv-panel";
import { liveSoon } from "./studio/live";
import { noteEdit } from "./edit-scope";
import { offerNewBuiltIns } from "./animation-library";
import { offerNewStates } from "./state-library";

// The editor's project store over localStorage. The migrator runs the project
// through RA.migrateProject then the load-boundary schema guard, so both
// loadStored() and the first-run gate see the same behavior as before.
const projectRepo = new BrowserProjectRepository(
  (project: any) => validateProject(RA.migrateProject(project), "load"),
);

  let saveTimer: any = null;
  // Set while a deliberate discard-and-reload is in flight (H3·B "Load the newer
  // version"): the page is being replaced by the disk version ON PURPOSE, so the
  // leaving-the-page flush below must NOT write the discarded project back.
  let discardReloadInFlight = false;

  // Project Harbor H3·A: with a project folder open, autosave writes
  // <root>/game.rpgatlas via the active host's project_save (atomic + rolling backup)
  // and localStorage stays a crash-recovery mirror. folderRoot is bound by the Project
  // Manager (bindFolderProject) the instant a game is chosen — under real desktop AND
  // the ?fakehost test host — so folderRoot != null is the single "a folder game is
  // open" gate. The pure browser build never binds it, so saveNow() there is
  // byte-identical to before (mirror only).
  let folderRoot: string | null = null;
  // The exact bytes we believe are on disk (opened, or last written) — the H3·B
  // external-change baseline. Set at bind time to the opened document.
  let lastSavedJson: string | null = null;
  // Set by touch() on any edit; cleared once a folder save persists it. Gates the
  // folder write so merely opening a game (or a post-boot normalization save) never
  // rolls a backup for content the folder already holds.
  let folderDirty = false;
  // Serialize folder writes: project_save is atomic (tmp-then-rename), but overlapping
  // calls still waste backups; coalesce a save requested mid-write into one re-run.
  let folderSaveInFlight = false;
  let folderSaveQueued = false;
  // H5·B: callers that must not switch away from the open game until its edits are safely
  // on disk (a second-launch "open this other game") await here; resolved once the folder
  // write queue drains (nothing in flight and nothing queued).
  let folderIdleWaiters: Array<() => void> = [];
  function settleFolderIdleIfDone(): void {
    if (folderSaveInFlight || folderSaveQueued) return;
    const waiters = folderIdleWaiters;
    folderIdleWaiters = [];
    for (const resolve of waiters) resolve();
  }

  /** Called by the Project Manager (bootChosen) when a folder game is chosen: record
   *  the root and the exact on-disk bytes we booted from. `dirty` is true only when the
   *  in-memory project intentionally differs from disk (H3·B crash recovery restored a
   *  newer mirror), so the next autosave writes the recovered content back to the folder. */
  export function bindFolderProject(root: string, diskDocument: string, dirty = false): void {
    folderRoot = root;
    lastSavedJson = diskDocument;
    folderDirty = dirty;
    folderSaveInFlight = false;
    folderSaveQueued = false;
  }

  /** The open folder root, or null (browser / no folder game). Read by H3·B. */
  export function openFolderRoot(): string | null { return folderRoot; }
  /** The bytes we last wrote to / opened from the folder file (H3·B baseline). */
  export function folderBaseline(): string | null { return lastSavedJson; }
  /** H3·B: accept a re-read disk state as the new baseline (stops re-nagging), and
   *  optionally mark the folder out of date so our version overwrites it next save. */
  export function noteDiskBaseline(diskDoc: string, dirty: boolean): void {
    lastSavedJson = diskDoc;
    if (dirty) folderDirty = true;
  }

  // The crash-recovery mirror payload (also the same-origin playtest bridge). Owned by
  // BrowserProjectRepository; read here (H3·B) for crash-recovery + external-change.
  const MIRROR_KEY = "rpgatlas_project";

  function writeMirrorMeta(root: string, folderConfirmed: boolean): void {
    try {
      const meta: MirrorMeta = { root, savedAt: Date.now(), folderConfirmed };
      localStorage.setItem(MIRROR_META_KEY, stringifyMirrorMeta(meta));
    } catch {
      /* storage may be unavailable — the mirror simply loses its bookkeeping */
    }
  }

  /** The localStorage mirror contents (or null). Read by the manager for crash recovery. */
  export function peekMirror(): string | null {
    try { return localStorage.getItem(MIRROR_KEY); } catch { return null; }
  }
  /** The parsed mirror bookkeeping (or null). Read by the manager for crash recovery. */
  export function peekMirrorMeta(): MirrorMeta | null {
    try { return parseMirrorMeta(localStorage.getItem(MIRROR_META_KEY)); } catch { return null; }
  }

  export function touch() {
    // Runs on every key typed in a live field, so only queue work here.
    const mark = $("save-ind"), unsaved = "● " + t("unsaved");
    if (mark.textContent !== unsaved) mark.textContent = unsaved;
    folderDirty = true;                       // H3·A: the folder file is now out of date
    clearTimeout(saveTimer);
    saveTimer = setTimeout(saveNow, 700);
    viewportDirty(); // keep the live HD-2D viewport in sync with edits
    worldDirty();    // and the World View map-connection graph
    advDirty();      // and the Advanced Map Editor (Phase 8)
    liveSoon();      // and a running playtest (Atlas Studio)
    noteEdit();      // unified undo: extend an active scoped-edit window (Stage F)
  }

  export function saveNow() {
    // A direct save supersedes any pending debounced one (touch() reschedules on the
    // next edit). Nulling the handle also tells the leaving-the-page flush that
    // there is nothing left to rescue.
    clearTimeout(saveTimer);
    saveTimer = null;
    // The localStorage mirror is always written first — synchronously, on every build.
    // It is the crash-recovery copy AND the same-origin playtest bridge (play.html reads
    // rpgatlas_project), so it must be current before anything opens the player.
    let mirrorOk = true;
    try {
      projectRepo.saveProject(S.proj);
    } catch (e: any) {
      mirrorOk = false;
      console.error(e);
    }
    if (folderRoot) {
      // A project folder is open: the folder file is the truth. Record that the mirror
      // is (about to be) ahead of the folder, then persist to the folder.
      if (folderDirty) writeMirrorMeta(folderRoot, false);
      saveToFolder();
    } else {
      // Browser (or desktop before a game is chosen): localStorage IS the truth.
      $("save-ind").textContent = mirrorOk ? "✓ " + t("saved") : "⚠ " + t("save failed");
    }
  }

  // Persist the live document into <root>/game.rpgatlas (atomic + rolling backup) via
  // the active host — the real project_save on desktop, the fake host under ?fakehost.
  // Skips entirely when nothing changed since the last folder write, so opening a game
  // (or a post-boot normalization save) never rolls a spurious backup.
  function saveToFolder(): void {
    const root = folderRoot;
    if (!root) return;
    const json = JSON.stringify(S.proj);
    if (!folderDirty || json === lastSavedJson) {
      // The folder already holds this content — confirm the mirror and tick
      // saved. "Confirmed" must mean the write queue is DRAINED: with a write
      // still in flight the disk is one revision behind, and a crash-recovery
      // that trusts the flag boots the older folder copy and throws the
      // mirror's newer edits away.
      folderDirty = false;
      if (!folderSaveInFlight && !folderSaveQueued) writeMirrorMeta(root, true);
      $("save-ind").textContent = "✓ " + t("saved");
      return;
    }
    if (folderSaveInFlight) { folderSaveQueued = true; return; }
    folderSaveInFlight = true;
    folderDirty = false;
    // Disarm before the write, not just in the caller: this keeps the
    // invariant local (the retry path below re-arms folderDirty without going
    // back through saveNow, which is what used to write the false).
    writeMirrorMeta(root, false);
    activeManagerHost()
      .save(root, json)
      .then(() => {
        lastSavedJson = json;
        // Newer content already queued (or dirtied again mid-write) ⇒ the
        // folder is behind the mirror; the queued write confirms it.
        if (!folderSaveQueued && !folderDirty) writeMirrorMeta(root, true);
        $("save-ind").textContent = "✓ " + t("saved");
      })
      .catch((e: any) => {
        folderDirty = true;                   // let a later save retry
        $("save-ind").textContent = "⚠ " + t("save failed");
        console.error(e);
      })
      .finally(() => {
        folderSaveInFlight = false;
        if (folderSaveQueued) { folderSaveQueued = false; saveToFolder(); }
        settleFolderIdleIfDone(); // H5·B: wake any "flush before I switch games" waiter
      });
  }

  /** Flush any pending folder autosave and RESOLVE once it has landed on disk (H5·B).
   *  Used before switching away from the open game (a second-launch "open this other
   *  game") so the child's unsaved edits are written into the current game's folder
   *  first. Resolves immediately on the browser build (no folder root) or when nothing
   *  changed since the last folder write (saveToFolder's unchanged-content fast path
   *  leaves the queue idle). */
  export function flushFolderNow(): Promise<void> {
    if (!folderRoot) return Promise.resolve();
    clearTimeout(saveTimer);
    saveNow(); // writes the mirror + kicks (or fast-path skips) the folder write
    if (!folderSaveInFlight && !folderSaveQueued) return Promise.resolve();
    return new Promise<void>((resolve) => { folderIdleWaiters.push(resolve); });
  }

  /** Ctrl+S / File ▸ Save on desktop: flush any pending autosave to the folder now
   *  (no debounce). The atomic write + the mirror both run inside saveNow().
   *  Resolves once it is really on disk, to whether that worked. */
  export async function desktopFlush(): Promise<boolean> {
    if (folderRoot) await flushFolderNow();
    else saveNow();
    const ok = !($("save-ind").textContent || "").startsWith("⚠");
    flashStatus(ok ? t("Saved to your game's folder") : t("Your game could not be saved. Check that its folder is still there, then try again."));
    return ok;
  }

  // --- H3·B: external-change detection on focus ------------------------------
  // When the window regains focus, re-read <root>/game.rpgatlas: if it changed outside
  // the editor, offer a friendly reload (no local edits) or reload-or-keep-mine (local
  // edits). Inert unless a folder game is bound (browser build + the existing 70 specs
  // never trip it). One prompt at a time; re-entrancy-guarded across the async read.
  let externalPromptOpen = false;

  async function checkExternalChange(): Promise<void> {
    const root = folderRoot;
    const base = lastSavedJson;
    if (!root || base == null || externalPromptOpen) return;
    let disk: string;
    try {
      disk = (await activeManagerHost().open(root)).document;
    } catch {
      return; // the file vanished mid-session — leave it (H4 handles missing state)
    }
    if (root !== folderRoot || externalPromptOpen) return; // switched games during the await
    const verdict = decideExternalChange({
      diskDoc: disk,
      lastSavedDoc: lastSavedJson ?? base,
      hasLocalEdits: folderDirty,
    });
    if (verdict === "none") return;
    externalPromptOpen = true;
    offerExternalReload(root, disk, verdict === "conflict");
  }

  function offerExternalReload(root: string, disk: string, conflict: boolean): void {
    const bodyText = conflict
      ? t("This game changed on your computer, and you have changes here that aren't saved yet.")
      : t("This game changed on your computer since you opened it.");
    const keepLabel = conflict ? t("Keep my version") : t("Keep looking at this");
    modal({
      title: "This game changed on your computer",
      content: h(
        "div",
        null,
        h("p", null, bodyText),
        h("p", { class: "dim" }, t("Loading the newer version replaces what's open here.")),
      ),
      buttons: [
        { label: "Load the newer version", primary: true, onClick(c: any) {
          c(); externalPromptOpen = false; reloadFolder(root);
        } },
        { label: keepLabel, onClick(c: any) {
          c(); externalPromptOpen = false;
          // Accept the disk state as our new baseline so we stop re-prompting for it.
          // On a conflict, also mark dirty so our version overwrites the folder next save.
          noteDiskBaseline(disk, conflict);
          if (conflict) saveNow();
        } },
      ],
      dismissable: false,
    });
  }

  /** Start the editor again with this game open and everything saved: a new
   *  language is picked up as the windows are built. False = it could not save,
   *  so nothing was closed. */
  export async function reopenGame(): Promise<boolean> {
    if (!(await desktopFlush())) return false;
    if (folderRoot) setPendingOpen(folderRoot);
    location.reload();
    return true;
  }

  // Reload the newest folder bytes cleanly: mark the mirror as no longer crash evidence
  // (the child chose to discard the in-memory version), queue this game, and reload —
  // the fresh load's launchManager re-opens the folder and boots it (no double-bind).
  function reloadFolder(root: string): void {
    discardReloadInFlight = true; // the child chose the disk version — don't flush ours back
    writeMirrorMeta(root, true);
    setPendingOpen(root);
    location.reload();
  }

  // Flush a still-pending debounced autosave when the page is going away (window or
  // tab close, reload, navigation) or being backgrounded — otherwise the child's last
  // ≤700ms of edits silently die with the timer. The mirror write inside saveNow() is
  // synchronous, so it always lands; with a folder game open the folder write is
  // kicked too, and if the process dies before it finishes, the unconfirmed mirror
  // meta turns it into crash evidence the next boot offers to restore (H3·B).
  function flushPendingOnLeave(): void {
    if (discardReloadInFlight || saveTimer == null) return;
    saveNow();
  }

  if (typeof window !== "undefined") {
    window.addEventListener("focus", () => { void checkExternalChange(); });
    document.addEventListener("visibilitychange", () => {
      if (document.hidden) flushPendingOnLeave();
      else void checkExternalChange();
    });
    window.addEventListener("pagehide", flushPendingOnLeave);
  }

  export function loadStored() {
    return projectRepo.loadProject();
  }

  function baseName(p: any) { return String(p).replace(/^.*[\\/]/, ""); }

  // Export = a shareable single-file copy: the native Save dialog + embedded used
  // assets (so a .json opens complete on another device). Distinct from autosave, which
  // writes the blob-free game.rpgatlas into the project folder (H3·A). Kept on the
  // proven save_project dialog command (host.saveProjectToFile), unchanged from before.
  export async function exportDesktopFile(): Promise<void> {
    try {
      const bundled = await embedUsedAssets(S.proj);
      const path = await host.saveProjectToFile(bundled); // native Save dialog
      if (!path) { flashStatus(t("Export cancelled — your game is still saved in its folder")); return; }
      flashStatus(t("Exported a shareable copy to {baseName}", { baseName: baseName(path) }));
    } catch (e: any) {
      flashStatus(t("Export failed: {message}", { message: e.message }));
    }
  }

  export async function exportProject() {
    if (host.isTauri) { await exportDesktopFile(); return; } // Export keeps the dialog
    try {
      const result = await exportProjectFile(await embedUsedAssets(S.proj));
      if (result && result.cancelled) {
        flashStatus(t("Project export cancelled"));
      } else if (result && result.method === "picker") {
        flashStatus(t("Project exported to {fileName}", { fileName: result.fileName }));
      } else if (result) {
        flashStatus(t("Project export downloaded as {fileName}", { fileName: result.fileName }));
      }
    } catch (e: any) {
      alert(t("Project export failed: {n}", { n: (e && e.message) || e }));
    }
  }
  // Standalone exports embed images through the js/assets.js used-asset walk;
  // audio lives only in the library, so this wrapper merges the used audio
  // entries into the same RPGATLAS_ASSETS payload (Phase 6).
  const assetsWithAudio = {
    ...Assets,
    async exportUsedExternalAssets(project: any) {
      const images = await Assets.exportUsedExternalAssets(project);
      return images.concat(await exportUsedAudioAssets(project), await packRecordings(project, Sfx.RECORDINGS));
    },
  };
  // Web / itch.io zip (Phase 7 Stage E): the standalone HTML at the zip root
  // (itch.io's HTML5 layout) wired up as an installable, offline-capable PWA.
  // Exported: the Console's `build web` drives the same pipeline as the dialog.
  export async function exportWebZip() {
    const [game, template] = await Promise.all([
      buildStandaloneGame(S.proj, assetsWithAudio),
      loadStandaloneTemplate(),
    ]);
    const title = S.proj.system.title || "RPGAtlas Game";
    const [icon192, icon512] = await Promise.all([
      renderGameIcon(title, 192).then(async (b: Blob) => new Uint8Array(await b.arrayBuffer())),
      renderGameIcon(title, 512).then(async (b: Blob) => new Uint8Array(await b.arrayBuffer())),
    ]);
    const entries = buildWebZipEntries(game.html, title, template, icon192, icon512);
    const zipBytes = buildZip(entries);
    downloadBlob(new Blob([zipBytes as any], { type: "application/zip" }), game.baseName + "-web.zip");
  }
  /** Make a Windows game: ask where it goes, then build it there. Resolves to the
   *  file's name, or null when the user cancelled. The Console's `build exe` and
   *  the export window both call this. `onStart` runs once the place is chosen. */
  export async function exportWindowsGame(onStart?: () => void): Promise<string | null> {
    if (!host.isTauri) throw new Error(t("Windows games can only be made in the RPGAtlas desktop app."));
    const path = await host.gameExportChoose(S.proj.system.title || "");
    if (!path) return null;
    if (onStart) onStart();
    const game = await buildStandaloneGame(S.proj, assetsWithAudio);
    await host.gameExportWrite(packGame(await gamePackageFor(S.proj, game.html, path)));
    return baseName(path);
  }
  export function exportStandaloneHtmlFile() {
    return writeStandaloneHtml(S.proj, assetsWithAudio);
  }

  export function openStandaloneExport() {
    const status = h("p", { class: "export-status", role: "status" });
    let busy = false;
    /** One way to share the game: its name, what it is for, and a button. `run`
     *  resolves to the message to show, or null when nothing was made. */
    const way = (title: string, about: string, label: string, run: () => Promise<string | null>, primary?: boolean) =>
      h("div", { class: "export-way" },
        h("div", null, h("div", { class: "export-name" }, t(title)), h("div", { class: "dim" }, t(about))),
        h("button", { class: primary ? "primary" : "", async onclick() {
          if (busy) return;
          busy = true;
          status.className = "export-status";
          status.textContent = "";
          try {
            const made = await run();
            status.textContent = made || "";
            if (made) flashStatus(made);
          } catch (e: any) {
            status.className = "export-status bad";
            status.textContent = t("That didn't work. {n}", { n: (e && e.message) || e });
          } finally {
            busy = false;
          }
        } }, t(label)));
    const working = () => { status.textContent = t("Making your game…"); };
    modal({
      title: "Export Standalone Game",
      class: "roomy export-modal",
      content: h("div", null,
        h("p", null, t("Turn your game into something other people can play. They don't need RPGAtlas.")),
        way(t("Windows game"), t("One .exe file. It opens in its own window, like any other game, and keeps its own saves."),
          t("Make Windows Game"), async () => {
            const name = await exportWindowsGame(working);
            return name && "Your game is ready: " + name;
          }, true),
        way(t("Web page"), t("One .html file that opens in any web browser, on Windows, Mac, Linux and tablets."),
          t("Make Web Page"), async () => {
            working();
            await exportStandaloneHtmlFile();
            return t("Your web page is in your Downloads folder.");
          }),
        way(t("itch.io or your own website"), t("A .zip ready to upload. Players can install it like an app and play it offline."),
          t("Make Web Zip"), async () => {
            working();
            await exportWebZip();
            return t("Your web zip is in your Downloads folder.");
          }),
        status,
        h("p", { class: "dim" }, t("Windows may warn players about a game from an unknown publisher. They can choose More info, then Run anyway.")),
      ),
    });
  }
  export function importProject(file: any) {
    const r: any = new FileReader();
    r.onload = async () => {
      try {
        const p = JSON.parse(r.result);
        if (!isProjectLike(p)) throw new Error(t("Not an RPGAtlas project file."));
        S.proj = validateProject(RA.migrateProject(p), "import");
        offerNewBuiltIns(S.proj, RA.stockAnimations());
        offerNewStates(S.proj, RA.defaultStates());
        // Embedded assets (Phase 6): intake into this device's library
        // (hash-deduped), strip from the document, then live-register the
        // image entries so pickers/tiles see them without a reload.
        await consumeEmbeddedAssets(S.proj);
        Assets.registerCustomChars(S.proj.customChars);
        await Assets.loadIconSet(S.proj.assets.icons);
        // registerExternalAssets discovers-if-needed, binds the shipped
        // catalog AND any just-consumed library entries in one pass.
        await Assets.registerExternalAssets(libraryImageEntries(), S.proj);
        S.curMapId = S.proj.maps[0].id;
        S.selectedEvent = null;
        S.undoStack.length = 0; S.redoStack.length = 0;
        editorHooks.rebuildAll();
        touch();
      } catch (e: any) { alert(t("Import failed: {message}", { message: e.message })); }
    };
    r.readAsText(file);
  }
