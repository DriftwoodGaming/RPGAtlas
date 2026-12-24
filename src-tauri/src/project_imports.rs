/* RPGAtlas — src-tauri/src/project_imports.rs
   The `import-assets` drop folder of a game: people paste pictures and sounds into
   <game>/import-assets/<kind>/ and the editor brings them in by itself. This side
   only makes the folders, lists what is in them, opens them in the file manager and
   keeps the note of what was already brought in (.atlas/imports.json). What a file
   means is decided in src/editor/importers/import-rules.ts. Nothing here ever changes
   or removes a file in import-assets/. Same path guard as project_assets.rs, so no
   new Tauri capability is needed. GPL-3.0-or-later (see ../LICENSE). */

use std::path::Path;

use crate::project_paths::{canonical_root, contained_join, map_io, ProjectError, ProjectErrorCode};

pub(crate) const IMPORT_DIR: &str = "import-assets";
pub(crate) const IMPORT_SUBDIRS: [&str; 12] = [
    "tilesets", "actors", "faces", "enemies", "battlebacks", "pictures", "icons", "autotiles",
    "animations", "music", "ambience", "sounds",
];
const README_NAME: &str = "READ ME FIRST.txt";
const README: &str = include_str!("../import-assets-readme.txt");
const ATLAS_DIR: &str = ".atlas";
const BOOK_FILE: &str = "imports.json";
const MAX_DEPTH: usize = 5;
const MAX_FILES: usize = 5000;

/// Make <root>/import-assets/ with its sub-folders and note, whatever is missing.
pub(crate) fn ensure_folders(croot: &Path) -> Result<(), ProjectError> {
    for sub in IMPORT_SUBDIRS {
        std::fs::create_dir_all(contained_join(croot, &[IMPORT_DIR, sub])?).map_err(map_io)?;
    }
    let readme = contained_join(croot, &[IMPORT_DIR, README_NAME])?;
    if !readme.exists() {
        std::fs::write(&readme, README).map_err(map_io)?;
    }
    Ok(())
}

#[tauri::command]
pub fn project_import_ensure(root: String) -> Result<(), ProjectError> {
    ensure_folders(&canonical_root(&root)?)
}

/// Show the import-assets folder in the file manager (making it first if needed).
#[tauri::command]
pub fn project_import_reveal(root: String) -> Result<(), ProjectError> {
    let croot = canonical_root(&root)?;
    ensure_folders(&croot)?;
    let dir = contained_join(&croot, &[IMPORT_DIR])?;
    crate::reveal_path(&dir).map_err(|e| ProjectError::detailed(ProjectErrorCode::Io, e))
}

#[derive(serde::Serialize)]
struct FoundFile {
    #[serde(rename = "relPath")]
    rel_path: String,
    size: u64,
    #[serde(rename = "mtimeMs")]
    mtime_ms: u64,
}

fn walk(dir: &Path, prefix: &str, depth: usize, out: &mut Vec<FoundFile>) {
    let Ok(entries) = std::fs::read_dir(dir) else {
        return;
    };
    for entry in entries.flatten() {
        if out.len() >= MAX_FILES {
            return;
        }
        // file_type() does not follow links, so the walk never leaves the folder.
        let Ok(kind) = entry.file_type() else { continue };
        let name = entry.file_name();
        let Some(name) = name.to_str() else { continue };
        if name.starts_with('.') {
            continue;
        }
        let rel = if prefix.is_empty() { name.to_string() } else { format!("{prefix}/{name}") };
        if kind.is_dir() {
            if depth < MAX_DEPTH {
                walk(&entry.path(), &rel, depth + 1, out);
            }
        } else if kind.is_file() {
            let Ok(meta) = entry.metadata() else { continue };
            let mtime_ms = meta
                .modified()
                .ok()
                .and_then(|t| t.duration_since(std::time::UNIX_EPOCH).ok())
                .map(|d| d.as_millis() as u64)
                .unwrap_or(0);
            out.push(FoundFile { rel_path: rel, size: meta.len(), mtime_ms });
        }
    }
}

/// Every file under import-assets/ as `[{relPath, size, mtimeMs}]` (no bytes), with
/// relPath starting below the folder. A missing folder is simply an empty list.
// (async) = off the window's own thread. Read-only commands only: writes keep
// their order (and finish before the app can quit) by staying on it.
#[tauri::command(async)]
pub fn project_import_scan(root: String) -> Result<String, ProjectError> {
    let croot = canonical_root(&root)?;
    let mut out = Vec::new();
    walk(&contained_join(&croot, &[IMPORT_DIR])?, "", 0, &mut out);
    serde_json::to_string(&out).map_err(|e| ProjectError::detailed(ProjectErrorCode::Io, e.to_string()))
}

/// The note of what was already brought in. Absent → `{}`.
#[tauri::command(async)]
pub fn project_import_book_read(root: String) -> Result<String, ProjectError> {
    let croot = canonical_root(&root)?;
    match std::fs::read_to_string(contained_join(&croot, &[ATLAS_DIR, BOOK_FILE])?) {
        Ok(s) => Ok(s),
        Err(e) if e.kind() == std::io::ErrorKind::NotFound => Ok("{}".into()),
        Err(e) => Err(map_io(e)),
    }
}

#[tauri::command]
pub fn project_import_book_write(root: String, json: String) -> Result<(), ProjectError> {
    let croot = canonical_root(&root)?;
    std::fs::create_dir_all(contained_join(&croot, &[ATLAS_DIR])?).map_err(map_io)?;
    let path = contained_join(&croot, &[ATLAS_DIR, BOOK_FILE])?;
    crate::project::atomic_write(&path, json.as_bytes())
}

#[cfg(test)]
mod tests {
    use super::*;

    fn make_root(tag: &str) -> (std::path::PathBuf, String) {
        let n = std::time::SystemTime::now()
            .duration_since(std::time::UNIX_EPOCH)
            .unwrap()
            .as_nanos();
        let root = std::env::temp_dir().join(format!("rpgatlas-imports-{tag}-{n}"));
        std::fs::create_dir_all(&root).unwrap();
        let s = canonical_root(&root.to_string_lossy()).unwrap().to_string_lossy().into_owned();
        (root, s)
    }

    #[test]
    fn ensure_makes_every_folder_and_keeps_an_edited_note() {
        let (root, croot) = make_root("ensure");
        project_import_ensure(croot.clone()).unwrap();
        for sub in IMPORT_SUBDIRS {
            assert!(root.join(IMPORT_DIR).join(sub).is_dir());
        }
        let note = root.join(IMPORT_DIR).join(README_NAME);
        assert!(std::fs::read_to_string(&note).unwrap().contains("Paste them"));
        std::fs::write(&note, "mine").unwrap();
        project_import_ensure(croot).unwrap();
        assert_eq!(std::fs::read_to_string(&note).unwrap(), "mine");
        std::fs::remove_dir_all(&root).ok();
    }

    #[test]
    fn scan_looks_inside_nested_folders_and_a_missing_folder_is_empty() {
        let (root, croot) = make_root("scan");
        assert_eq!(project_import_scan(croot.clone()).unwrap(), "[]");
        project_import_ensure(croot.clone()).unwrap();
        std::fs::create_dir_all(root.join("import-assets/actors/town")).unwrap();
        std::fs::write(root.join("import-assets/actors/town/baker.png"), b"PNG").unwrap();
        std::fs::write(root.join("import-assets/actors/.hidden"), b"x").unwrap();
        let list: Vec<serde_json::Value> =
            serde_json::from_str(&project_import_scan(croot).unwrap()).unwrap();
        let found = list.iter().find(|v| v["relPath"] == "actors/town/baker.png").unwrap();
        assert_eq!(found["size"], 3);
        assert!(list.iter().all(|v| v["relPath"] != "actors/.hidden"));
        std::fs::remove_dir_all(&root).ok();
    }

    #[test]
    fn book_roundtrips_and_absent_is_an_empty_object() {
        let (root, croot) = make_root("book");
        assert_eq!(project_import_book_read(croot.clone()).unwrap(), "{}");
        project_import_book_write(croot.clone(), "{\"a\":1}".into()).unwrap();
        assert_eq!(project_import_book_read(croot).unwrap(), "{\"a\":1}");
        std::fs::remove_dir_all(&root).ok();
    }
}
