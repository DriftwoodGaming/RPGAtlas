/* RPGAtlas desktop wrapper — native commands.
   GPL-3.0-or-later (see ../LICENSE).

   The editor is the existing static web app, embedded as the frontend. These
   commands give it the few things a browser tab cannot do well: native file
   dialogs for project save/load, and a dedicated window for play-testing. */

use base64::Engine as _;
use std::path::PathBuf;
use tauri::{Manager, WindowEvent};
use tauri_plugin_dialog::DialogExt;

// Project Harbor (H1·B): real project folders. `project_paths` owns the
// canonicalize-and-contain path guard + tagged error taxonomy; `project` holds the
// project_create/open/save, recents, and reveal commands built on it. No UI wiring
// lands this phase — H2 consumes these. See docs/harbor-1-spec.md.
mod project;
mod project_assets;
mod project_imports;
mod project_paths;
mod rm_source;
// Project Harbor (H5·A/H5·B): launch-from-a-project plumbing — capture the initial
// argv path + the take_launch_path command, plus the single-instance open event.
mod launch;
// One-click Windows games: write a game into a copy of this program, and run it.
mod game_export;
mod game_player;
// None of the browser's own menu and keys in our windows.
mod browser_ui;

/// The app's generated settings and embedded pages. In one place because every
/// expansion of the macro would embed another copy of the whole editor.
fn app_context() -> tauri::Context {
    tauri::generate_context!()
}

/// Tell the user why nothing opened. There is no window yet to show it in.
fn show_error(what: &str, why: &str) {
    #[cfg(windows)]
    {
        use windows_sys::Win32::UI::WindowsAndMessaging::{MessageBoxW, MB_ICONERROR, MB_OK};
        let wide = |s: &str| s.encode_utf16().chain([0]).collect::<Vec<u16>>();
        let (text, title) = (wide(&format!("{what}\n\n{why}")), wide("RPGAtlas"));
        // SAFETY: both strings end in a zero and outlive the call.
        unsafe { MessageBoxW(std::ptr::null_mut(), text.as_ptr(), title.as_ptr(), MB_OK | MB_ICONERROR) };
    }
    #[cfg(not(windows))]
    eprintln!("{what}\n{why}");
}

/// Save the editor's project JSON to a user-chosen file. Returns the chosen
/// path, or `None` if the user cancelled the dialog.
#[tauri::command]
fn save_project(
    app: tauri::AppHandle,
    json: String,
    suggested: String,
) -> Result<Option<String>, String> {
    let mut dialog = app
        .dialog()
        .file()
        .add_filter("RPGAtlas project", &["json"])
        .set_file_name(format!("{suggested}.json"));
    // Exports default to the user's Downloads folder (honors a relocated known
    // folder on Windows) instead of the dialog's Documents default.
    if let Ok(dir) = app.path().download_dir() {
        dialog = dialog.set_directory(dir);
    }
    let picked = dialog.blocking_save_file();

    match picked {
        Some(file) => {
            let path = file.into_path().map_err(|e| e.to_string())?;
            std::fs::write(&path, json).map_err(|e| e.to_string())?;
            Ok(Some(path.to_string_lossy().into_owned()))
        }
        None => Ok(None),
    }
}

/// Write the project JSON straight to a known path (no dialog). Used by the
/// Save button once the project is bound to a file. The path originates from a
/// prior Save dialog, so it is already user-authorized.
#[tauri::command]
fn save_project_to_path(path: String, json: String) -> Result<(), String> {
    std::fs::write(&path, json).map_err(|e| e.to_string())
}

/// Open a project file chosen by the user and return its contents. Returns
/// `None` if the user cancelled.
#[tauri::command]
fn open_project(app: tauri::AppHandle) -> Result<Option<String>, String> {
    let picked = app
        .dialog()
        .file()
        .add_filter("RPGAtlas project", &["json"])
        .blocking_pick_file();

    match picked {
        Some(file) => {
            let path = file.into_path().map_err(|e| e.to_string())?;
            let contents = std::fs::read_to_string(&path).map_err(|e| e.to_string())?;
            Ok(Some(contents))
        }
        None => Ok(None),
    }
}

/// Where the playtest webview parks when no playtest is running: a bundled
/// page with NO scripts, so parking there unloads the game engine — which is
/// what actually stops the music and game loop. The window is declared with
/// this URL in tauri.conf.json, so nothing runs at app startup either.
const PLAYTEST_IDLE_PATH: &str = "/playtest-idle.html";
/// The bundled player page an actual playtest runs.
const PLAYTEST_PLAY_PATH: &str = "/play.html";

/// `current` rewritten to `path` on the same origin (query/fragment dropped).
/// Pure, so the playtest navigation targets are cargo-testable.
fn same_origin(mut current: tauri::Url, path: &str) -> tauri::Url {
    current.set_path(path);
    current.set_query(None);
    current.set_fragment(None);
    current
}

/// The URL `open_playtest` must navigate the playtest webview to, or `None`
/// when it is already on the player page and a plain reload is right (a reload
/// reboots the game into the project the editor just autosaved).
fn playtest_boot_target(current: tauri::Url) -> Option<tauri::Url> {
    if current.path() == PLAYTEST_PLAY_PATH {
        None
    } else {
        Some(same_origin(current, PLAYTEST_PLAY_PATH))
    }
}

/// The size (in logical pixels) for a playtest window showing a `width` x `height`
/// game: the game's own, or smaller in the same shape when the screen is smaller.
fn playtest_size(width: f64, height: f64, screen: (f64, f64)) -> (f64, f64) {
    // Leave room for the title bar and the taskbar.
    let fit = (screen.0 * 0.95 / width).min(screen.1 * 0.88 / height).min(1.0);
    ((width * fit).floor(), (height * fit).floor())
}

/// The game size the playtest window was last opened for (it is built at 816 x 624).
struct PlaytestShape(std::sync::Mutex<(u32, u32)>);

/// Give the playtest window the shape of the game, when that is not the shape it
/// had last time: a window the user has resized stays the way they like it.
fn shape_playtest(app: &tauri::AppHandle, window: &tauri::WebviewWindow, width: u32, height: u32) {
    let shape = app.state::<PlaytestShape>();
    let Ok(mut last) = shape.0.lock() else { return };
    if *last == (width, height) || width < 100 || height < 100 {
        return;
    }
    *last = (width, height);
    if window.is_maximized().unwrap_or(false) || window.is_fullscreen().unwrap_or(false) {
        return;
    }
    let Ok(Some(monitor)) = window.current_monitor() else { return };
    let screen = monitor.size().to_logical::<f64>(monitor.scale_factor());
    let (w, h) = playtest_size(f64::from(width), f64::from(height), (screen.width, screen.height));
    let _ = window.set_size(tauri::LogicalSize::new(w, h));
    let _ = window.center();
}

/// Open (or focus) the play-test window, pointed at the bundled play.html.
/// localStorage is shared across windows of the same origin, so the player
/// reads the project the editor just autosaved.
#[tauri::command]
fn open_playtest(app: tauri::AppHandle, width: Option<u32>, height: Option<u32>) -> Result<(), String> {
    // The play-test window is declared in tauri.conf.json and created at startup
    // (hidden), parked on the script-free idle page so no game boots — and no
    // music plays — until asked. Building a window on demand from inside a
    // command instead causes a blank/frozen webview, so we reuse the pre-built
    // one: navigate it to play.html (or reload it if it is already there) so it
    // boots the project the editor just autosaved, then show and focus it.
    // Closing it parks it back on the idle page and hides it (see the
    // window-event handler in `run`), so it is always here to reuse, no matter
    // how many times the user plays and closes.
    let playtest = app
        .get_webview_window("playtest")
        .ok_or_else(|| "Play-test window was not initialized.".to_string())?;

    let current = playtest.url().map_err(|e| e.to_string())?;
    match playtest_boot_target(current) {
        Some(play) => playtest.navigate(play).map_err(|e| e.to_string())?,
        None => playtest.reload().map_err(|e| e.to_string())?,
    }
    shape_playtest(&app, &playtest, width.unwrap_or(816), height.unwrap_or(624));
    playtest.show().map_err(|e| e.to_string())?;
    playtest.set_focus().map_err(|e| e.to_string())?;
    Ok(())
}

// ---------------------------------------------------------------------------
// Asset library (Phase 6): the desktop half of the AssetStore abstraction.
// Layout: <app-data>/library/index.json (JSON array of asset metadata) +
// <app-data>/library/blobs/<sha-256-hex> (content-addressed binaries). The
// metadata shape is owned by the frontend (src/shared/services.ts AssetMeta);
// Rust treats it as opaque JSON and only reads the "key", "hash", and "mime"
// fields it needs for file bookkeeping.
// ---------------------------------------------------------------------------

fn library_dir(app: &tauri::AppHandle) -> Result<PathBuf, String> {
    let dir = app
        .path()
        .app_data_dir()
        .map_err(|e| e.to_string())?
        .join("library");
    Ok(dir)
}

fn read_index(app: &tauri::AppHandle) -> Result<Vec<serde_json::Value>, String> {
    let path = library_dir(app)?.join("index.json");
    if !path.exists() {
        return Ok(Vec::new());
    }
    let raw = std::fs::read_to_string(&path).map_err(|e| e.to_string())?;
    match serde_json::from_str::<serde_json::Value>(&raw) {
        Ok(serde_json::Value::Array(items)) => Ok(items),
        // A corrupt index must not brick the library: surface an empty list
        // (blobs stay on disk; re-imports are hash-deduped by the frontend).
        _ => Ok(Vec::new()),
    }
}

fn write_index(app: &tauri::AppHandle, items: &[serde_json::Value]) -> Result<(), String> {
    let dir = library_dir(app)?;
    std::fs::create_dir_all(&dir).map_err(|e| e.to_string())?;
    let path = dir.join("index.json");
    let tmp = dir.join("index.json.tmp");
    let json = serde_json::to_string(items).map_err(|e| e.to_string())?;
    // Atomic-ish: write the temp file fully, then rename over the index so a
    // crash mid-write never leaves a truncated index behind.
    std::fs::write(&tmp, json).map_err(|e| e.to_string())?;
    std::fs::rename(&tmp, &path).map_err(|e| e.to_string())?;
    Ok(())
}

fn meta_str(meta: &serde_json::Value, field: &str) -> Option<String> {
    meta.get(field).and_then(|v| v.as_str()).map(String::from)
}

/// A safe blob filename: the content hash is produced by the frontend as
/// SHA-256 hex, but never trust IPC input as a path component. `pub(crate)` so
/// the per-project asset store (project_assets.rs) reuses it for `.atlas/cache/`.
pub(crate) fn blob_file_name(hash: &str) -> Result<String, String> {
    if !hash.is_empty() && hash.chars().all(|c| c.is_ascii_hexdigit()) {
        Ok(hash.to_ascii_lowercase())
    } else {
        Err("invalid blob hash".into())
    }
}

/// The library metadata index as a JSON string (empty array when absent).
#[tauri::command]
fn library_list(app: tauri::AppHandle) -> Result<String, String> {
    let items = read_index(&app)?;
    serde_json::to_string(&items).map_err(|e| e.to_string())
}

#[derive(serde::Serialize)]
struct LibraryBlob {
    data: String,
    mime: Option<String>,
}

/// Read one asset's blob (base64) by its stable key, or None when absent.
#[tauri::command]
fn library_read(app: tauri::AppHandle, key: String) -> Result<Option<LibraryBlob>, String> {
    let items = read_index(&app)?;
    let Some(meta) = items.iter().find(|m| meta_str(m, "key").as_deref() == Some(&key)) else {
        return Ok(None);
    };
    let hash = meta_str(meta, "hash").ok_or("asset has no hash")?;
    let path = library_dir(&app)?.join("blobs").join(blob_file_name(&hash)?);
    if !path.exists() {
        return Ok(None);
    }
    let bytes = std::fs::read(&path).map_err(|e| e.to_string())?;
    Ok(Some(LibraryBlob {
        data: base64::engine::general_purpose::STANDARD.encode(bytes),
        mime: meta_str(meta, "mime"),
    }))
}

/// Write (or replace) one asset: blob to blobs/<hash>, metadata upserted into
/// the index by key.
#[tauri::command]
fn library_write(
    app: tauri::AppHandle,
    meta_json: String,
    data_base64: String,
) -> Result<(), String> {
    let meta: serde_json::Value = serde_json::from_str(&meta_json).map_err(|e| e.to_string())?;
    let key = meta_str(&meta, "key").ok_or("asset metadata has no key")?;
    let hash = meta_str(&meta, "hash").ok_or("asset metadata has no hash")?;
    let bytes = base64::engine::general_purpose::STANDARD
        .decode(data_base64)
        .map_err(|e| e.to_string())?;

    let blobs = library_dir(&app)?.join("blobs");
    std::fs::create_dir_all(&blobs).map_err(|e| e.to_string())?;
    std::fs::write(blobs.join(blob_file_name(&hash)?), bytes).map_err(|e| e.to_string())?;

    let mut items = read_index(&app)?;
    items.retain(|m| meta_str(m, "key").as_deref() != Some(&key));
    items.push(meta);
    write_index(&app, &items)
}

/// Remove one asset from the index; its blob file is deleted only when no
/// other asset shares the content hash (imports are content-addressed).
#[tauri::command]
fn library_delete(app: tauri::AppHandle, key: String) -> Result<(), String> {
    let mut items = read_index(&app)?;
    let removed_hash = items
        .iter()
        .find(|m| meta_str(m, "key").as_deref() == Some(&key))
        .and_then(|m| meta_str(m, "hash"));
    items.retain(|m| meta_str(m, "key").as_deref() != Some(&key));
    write_index(&app, &items)?;

    if let Some(hash) = removed_hash {
        let still_used = items.iter().any(|m| meta_str(m, "hash").as_deref() == Some(&hash));
        if !still_used {
            if let Ok(name) = blob_file_name(&hash) {
                let _ = std::fs::remove_file(library_dir(&app)?.join("blobs").join(name));
            }
        }
    }
    Ok(())
}

/// Update an asset's metadata (tags/kind/importer payloads) without touching
/// its blob.
#[tauri::command]
fn library_set_meta(app: tauri::AppHandle, meta_json: String) -> Result<(), String> {
    let meta: serde_json::Value = serde_json::from_str(&meta_json).map_err(|e| e.to_string())?;
    let key = meta_str(&meta, "key").ok_or("asset metadata has no key")?;
    let mut items = read_index(&app)?;
    items.retain(|m| meta_str(m, "key").as_deref() != Some(&key));
    items.push(meta);
    write_index(&app, &items)
}

// ---------------------------------------------------------------------------
// Import drop-folders: a human-friendly inbox so users can copy image/audio
// files straight from their file manager (Explorer/Finder) and have the editor
// pick them up — no in-app file picker required. Layout:
//   <app-data>/library/import/{characters,facesets,enemies,tilesets,audio}/
//   <app-data>/library/import/Imported/   (processed originals move here)
//   <app-data>/library/import/READ ME — how to add assets.txt
// The frontend calls library_scan_import, imports the returned files through
// the same wizard the Asset Browser uses (content-hash dedupe keeps it safe),
// and each scanned original is moved into Imported/ so re-scans stay clean and
// nothing is ever lost. Names from the file system are never trusted as paths.
// ---------------------------------------------------------------------------

/// The asset-type subfolders under import/ (index 0..3 are image types, the
/// last is audio); drives both directory creation and the scan.
const IMPORT_TYPES: [&str; 5] = ["characters", "facesets", "enemies", "tilesets", "audio"];
// `pub(crate)` so the per-project asset store (project_assets.rs) filters a scan of
// the in-place assets/ folders by the same known extensions.
pub(crate) const IMAGE_EXTS: [&str; 4] = ["png", "webp", "jpg", "jpeg"];
pub(crate) const AUDIO_EXTS: [&str; 5] = ["ogg", "mp3", "wav", "m4a", "flac"];

const IMPORT_README: &str = "\
RPGAtlas — how to add your own pictures and sounds\r\n\
==================================================\r\n\
\r\n\
Copy (or drag) your files into the matching folder below. The editor picks\r\n\
them up automatically when you open the Asset Browser, or when you click\r\n\
\"Scan for New Files\" there. Once imported, each file is moved into the\r\n\
\"Imported\" folder so this inbox stays tidy — nothing is deleted.\r\n\
\r\n\
  characters\\  Walking sprites (PNG). A standard sheet is 3 columns x 4 rows.\r\n\
  facesets\\    Message-box face pictures (PNG).\r\n\
  enemies\\     Battler / enemy pictures (PNG).\r\n\
  tilesets\\    Map tiles (PNG). Large sheets open the tile slicer so you can\r\n\
               cut them into 48px tiles.\r\n\
  audio\\       Music & sound effects (OGG, MP3, WAV, M4A, FLAC).\r\n\
\r\n\
Tips\r\n\
----\r\n\
- The file name becomes the asset name (lower-cased; spaces become dashes).\r\n\
- Adding the same file twice is harmless — duplicates are ignored.\r\n\
- A sound's role is guessed from its name: \"music\"/\"theme\" -> BGM,\r\n\
  \"ambience\"/\"loop\" -> BGS, \"victory\"/\"jingle\" -> ME, otherwise a sound\r\n\
  effect (SE). You can change any of this later in the Asset Browser.\r\n";

fn import_dir(app: &tauri::AppHandle) -> Result<PathBuf, String> {
    Ok(library_dir(app)?.join("import"))
}

/// Create the import folder tree (per-type subfolders + README) if missing and
/// return its absolute path.
fn ensure_import_dirs(app: &tauri::AppHandle) -> Result<PathBuf, String> {
    let root = import_dir(app)?;
    for ty in IMPORT_TYPES {
        std::fs::create_dir_all(root.join(ty)).map_err(|e| e.to_string())?;
    }
    let readme = root.join("READ ME — how to add assets.txt");
    if !readme.exists() {
        // A missing README must never fail the whole operation.
        let _ = std::fs::write(&readme, IMPORT_README);
    }
    Ok(root)
}

/// `pub(crate)` so project_assets.rs maps an in-place file's extension to a MIME
/// type when it reads bytes back for the import wizard.
pub(crate) fn mime_for_ext(ext: &str) -> Option<&'static str> {
    Some(match ext {
        "png" => "image/png",
        "webp" => "image/webp",
        "jpg" | "jpeg" => "image/jpeg",
        "ogg" => "audio/ogg",
        "mp3" => "audio/mpeg",
        "wav" => "audio/wav",
        "m4a" => "audio/mp4",
        "flac" => "audio/flac",
        _ => return None,
    })
}

/// A free filename inside `dir` for `name`, suffixing -2, -3, … on collision so
/// archiving a same-named file never clobbers an earlier one. `pub(crate)` so the
/// per-project asset store (project_assets.rs) reuses it for in-place `assets/` writes.
pub(crate) fn free_path(dir: &std::path::Path, name: &str) -> PathBuf {
    if !dir.join(name).exists() {
        return dir.join(name);
    }
    let p = std::path::Path::new(name);
    let stem = p.file_stem().and_then(|s| s.to_str()).unwrap_or("asset");
    let ext = p.extension().and_then(|e| e.to_str());
    for i in 2..1_000_000 {
        let candidate = match ext {
            Some(e) => format!("{stem}-{i}.{e}"),
            None => format!("{stem}-{i}"),
        };
        if !dir.join(&candidate).exists() {
            return dir.join(candidate);
        }
    }
    dir.join(name)
}

/// Open a folder in the OS file manager. Uses the platform's own launcher (no
/// extra Tauri plugin/permission needed); we spawn and don't wait, since some
/// launchers return a nonzero exit code even on success. `pub(crate)` so the
/// project commands (project.rs, `project_reveal`) reuse it.
pub(crate) fn reveal_path(path: &std::path::Path) -> Result<(), String> {
    #[cfg(target_os = "windows")]
    let spawned = std::process::Command::new("explorer").arg(path).spawn();
    #[cfg(target_os = "macos")]
    let spawned = std::process::Command::new("open").arg(path).spawn();
    #[cfg(all(unix, not(target_os = "macos")))]
    let spawned = std::process::Command::new("xdg-open").arg(path).spawn();
    spawned.map(|_| ()).map_err(|e| e.to_string())
}

/// Ensure the import folder tree exists and return its absolute path (shown in
/// the Asset Browser so users know where to paste files).
#[tauri::command]
fn library_import_dir(app: tauri::AppHandle) -> Result<String, String> {
    Ok(ensure_import_dirs(&app)?.to_string_lossy().into_owned())
}

/// Open the import folder in the OS file manager.
#[tauri::command]
fn library_reveal_import(app: tauri::AppHandle) -> Result<(), String> {
    let root = ensure_import_dirs(&app)?;
    reveal_path(&root)
}

#[derive(serde::Serialize)]
struct ImportFile {
    #[serde(rename = "type")]
    asset_type: String,
    name: String,
    mime: String,
    data: String,
}

/// Scan every import subfolder, returning the files found (base64) as a JSON
/// array. Each file's asset type comes from its subfolder; only known image /
/// audio extensions are picked up. Every returned original is moved into the
/// Imported/ archive so the next scan sees only genuinely new files.
#[tauri::command]
fn library_scan_import(app: tauri::AppHandle) -> Result<String, String> {
    let root = ensure_import_dirs(&app)?;
    let archive = root.join("Imported");
    std::fs::create_dir_all(&archive).map_err(|e| e.to_string())?;

    let mut out: Vec<ImportFile> = Vec::new();
    for ty in IMPORT_TYPES {
        let exts: &[&str] = if ty == "audio" { &AUDIO_EXTS } else { &IMAGE_EXTS };
        let Ok(entries) = std::fs::read_dir(root.join(ty)) else {
            continue;
        };
        for entry in entries.flatten() {
            let path = entry.path();
            if !path.is_file() {
                continue;
            }
            let ext = path
                .extension()
                .and_then(|e| e.to_str())
                .map(|e| e.to_ascii_lowercase())
                .unwrap_or_default();
            if !exts.contains(&ext.as_str()) {
                continue;
            }
            let Some(mime) = mime_for_ext(&ext) else {
                continue;
            };
            let name = path
                .file_name()
                .and_then(|n| n.to_str())
                .unwrap_or("asset")
                .to_string();
            let Ok(bytes) = std::fs::read(&path) else {
                continue;
            };
            // Archive the original (rename first, copy+remove across volumes);
            // on total failure the file stays put and simply re-scans later.
            let dest = free_path(&archive, &name);
            if std::fs::rename(&path, &dest).is_err() && std::fs::write(&dest, &bytes).is_ok() {
                let _ = std::fs::remove_file(&path);
            }
            out.push(ImportFile {
                asset_type: ty.to_string(),
                name,
                mime: mime.to_string(),
                data: base64::engine::general_purpose::STANDARD.encode(&bytes),
            });
        }
    }
    serde_json::to_string(&out).map_err(|e| e.to_string())
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    // Every window here is drawn by WebView2. Windows 10 and 11 normally have it,
    // but without it the program would close without a word.
    if tauri::webview_version().is_err() {
        show_error(
            "This program needs Microsoft WebView2, and this computer doesn't have it yet.",
            "Search the web for \"WebView2 Runtime\", install it from Microsoft, then try again.",
        );
        return;
    }
    // An exported game: play it, and never start the editor.
    match game_export::embedded_game() {
        Some(Ok(game)) => return game_player::run(game, app_context()),
        Some(Err(why)) => return show_error("This game could not start.", &why),
        None => {}
    }

    // Project Harbor H5·A: capture the project path this process was launched with
    // (a `.rpgatlas` association or `RPGAtlas.exe <path>`), before the app is built,
    // so the frontend can pull it once during boot and open straight into that game.
    let initial_launch = launch::initial_launch_path();

    tauri::Builder::default()
        // Project Harbor H5·B: single-instance MUST be the first plugin registered, so it
        // intercepts a second launch before anything else initializes. Its callback runs
        // in the already-running process: focus main + open the requested game.
        .plugin(tauri_plugin_single_instance::init(|app, argv, cwd| {
            launch::focus_and_request_open(app, &argv, &cwd);
        }))
        .manage(launch::LaunchState::new(initial_launch))
        .manage(game_export::Incoming::default())
        .manage(PlaytestShape(std::sync::Mutex::new((816, 624))))
        .plugin(tauri_plugin_dialog::init())
        .setup(|app| {
            for window in app.webview_windows().values() {
                browser_ui::quiet(window);
            }
            Ok(())
        })
        .on_window_event(|window, event| {
            match (window.label(), event) {
                // Closing the play-test window hides it rather than destroying it,
                // so it can be reused for every subsequent play-test (destroying it
                // would free its "playtest" label and leave nothing for
                // open_playtest to reopen) — then parks its webview on the
                // script-free idle page, which unloads the engine and stops the
                // game loop and its music. Best-effort: a failed park still hides
                // the window, and open_playtest navigates/reloads it regardless.
                ("playtest", WindowEvent::CloseRequested { api, .. }) => {
                    api.prevent_close();
                    let _ = window.hide();
                    if let Some(webview) = window.app_handle().get_webview_window("playtest") {
                        if let Ok(url) = webview.url() {
                            let _ = webview.navigate(same_origin(url, PLAYTEST_IDLE_PATH));
                        }
                    }
                }
                // The hidden play-test window outlives the editor window, so
                // Tauri's exit-when-the-last-window-closes never fires on its own
                // — without this, closing the editor left the process (and its
                // WebView2 children) running in the background forever. Closing
                // the editor IS quitting the app: exit once main is gone.
                ("main", WindowEvent::Destroyed) => {
                    window.app_handle().exit(0);
                }
                _ => {}
            }
        })
        .invoke_handler(tauri::generate_handler![
            save_project,
            save_project_to_path,
            open_project,
            open_playtest,
            library_list,
            library_read,
            library_write,
            library_delete,
            library_set_meta,
            library_import_dir,
            library_reveal_import,
            library_scan_import,
            project::project_create,
            project::project_open,
            project::project_save,
            project::recents_list,
            project::recents_touch,
            project::recents_remove,
            project::project_reveal,
            project_assets::project_asset_index_read,
            project_assets::project_asset_index_write,
            project_assets::project_asset_read,
            project_assets::project_asset_write_inplace,
            project_assets::project_asset_replace,
            project_assets::project_asset_write_cache,
            project_assets::project_asset_delete_cache,
            project_assets::project_assets_scan,
            project_assets::project_ensure_assets_readme,
            project_imports::project_import_ensure,
            project_imports::project_import_reveal,
            project_imports::project_import_scan,
            project_imports::project_import_book_read,
            project_imports::project_import_book_write,
            rm_source::rm_folder_scan,
            rm_source::rm_folder_read,
            launch::take_launch_path,
            game_export::game_export_choose,
            game_export::game_export_data,
            game_export::game_export_write
        ])
        .run(app_context())
        .expect("error while running RPGAtlas");
}

#[cfg(test)]
mod playtest_nav_tests {
    #[test]
    fn the_window_takes_the_shape_of_the_game_and_fits_the_screen() {
        assert_eq!(super::playtest_size(816.0, 624.0, (1920.0, 1080.0)), (816.0, 624.0));
        let (w, h) = super::playtest_size(2560.0, 1440.0, (1920.0, 1080.0));
        assert!(w <= 1920.0 * 0.95 && h <= 1080.0 * 0.88);
        assert!((w / h - 16.0 / 9.0).abs() < 0.01);
    }

    use super::*;

    fn url(s: &str) -> tauri::Url {
        tauri::Url::parse(s).expect("test URL parses")
    }

    #[test]
    fn idle_page_navigates_to_the_player_on_the_same_origin() {
        // Windows app origin (useHttpsScheme): the parked window must be sent
        // to play.html without leaving the origin (localStorage sharing).
        let got = playtest_boot_target(url("https://tauri.localhost/playtest-idle.html"));
        assert_eq!(got, Some(url("https://tauri.localhost/play.html")));
        // Non-Windows app origin keeps its scheme/host too.
        let got = playtest_boot_target(url("tauri://localhost/playtest-idle.html"));
        assert_eq!(got, Some(url("tauri://localhost/play.html")));
    }

    #[test]
    fn player_page_reloads_instead_of_navigating() {
        // Play pressed while a playtest is already up: reload (None) so the
        // game reboots into the freshest autosave.
        assert_eq!(
            playtest_boot_target(url("https://tauri.localhost/play.html")),
            None
        );
    }

    #[test]
    fn same_origin_drops_query_and_fragment() {
        // A page that navigated itself (e.g. with ?flags) still parks clean.
        let got = same_origin(
            url("https://tauri.localhost/play.html?fakehost=1#s"),
            PLAYTEST_IDLE_PATH,
        );
        assert_eq!(got, url("https://tauri.localhost/playtest-idle.html"));
    }
}
