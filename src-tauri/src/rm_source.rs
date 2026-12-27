/* RPGAtlas — src-tauri/src/rm_source.rs
   Reads an RPG Maker MV/MZ project folder for File ▸ Import from RPG Maker. The
   player picks the folder in the normal Windows dialog; this side lists its files
   and hands over their bytes. Read-only, and only inside a folder that really is an
   RPG Maker project (it has data/System.json), and there only its data, js, img and
   audio folders. Same path guard as project_paths.rs, so no new Tauri capability is
   needed. GPL-3.0-or-later (see ../LICENSE). */

use std::path::{Path, PathBuf};

use crate::project_paths::{canonical_root, contained_join, map_io, ProjectError, ProjectErrorCode};

const PARTS: [&str; 4] = ["data", "js", "img", "audio"];
const MAX_DEPTH: usize = 6;
const MAX_FILES: usize = 50_000;

/// The project's own folder: the picked one, or `www` inside it (a finished MV game).
fn rm_root(folder: &str) -> Result<PathBuf, ProjectError> {
    let picked = canonical_root(folder)?;
    for root in [picked.clone(), picked.join("www")] {
        if root.join("data").join("System.json").is_file() {
            return dunce::canonicalize(root).map_err(map_io);
        }
    }
    Err(ProjectError::new(ProjectErrorCode::NotAProject))
}

fn walk(dir: &Path, prefix: &str, depth: usize, out: &mut Vec<String>) {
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
        let rel = format!("{prefix}/{name}");
        if kind.is_dir() && depth < MAX_DEPTH {
            walk(&entry.path(), &rel, depth + 1, out);
        } else if kind.is_file() {
            out.push(rel);
        }
    }
}

/// Every file of the project as a JSON list of paths like "img/faces/Actor1.png".
#[tauri::command(async)]
pub fn rm_folder_scan(folder: String) -> Result<String, ProjectError> {
    let root = rm_root(&folder)?;
    let mut out = Vec::new();
    for part in PARTS {
        walk(&root.join(part), part, 0, &mut out);
    }
    serde_json::to_string(&out).map_err(|e| ProjectError::detailed(ProjectErrorCode::Io, e.to_string()))
}

fn read_file(folder: &str, path: &str) -> Result<Vec<u8>, ProjectError> {
    let root = rm_root(folder)?;
    let rel: Vec<&str> = path.split('/').collect();
    if !PARTS.contains(&rel[0]) {
        return Err(ProjectError::new(ProjectErrorCode::UnsafePath));
    }
    std::fs::read(contained_join(&root, &rel)?).map_err(map_io)
}

/// The bytes of one listed file.
#[tauri::command(async)]
pub fn rm_folder_read(folder: String, path: String) -> Result<tauri::ipc::Response, ProjectError> {
    read_file(&folder, &path).map(tauri::ipc::Response::new)
}

#[cfg(test)]
mod tests {
    use super::*;

    fn make(tag: &str, files: &[&str]) -> (PathBuf, String) {
        let n = std::time::SystemTime::now()
            .duration_since(std::time::UNIX_EPOCH)
            .unwrap()
            .as_nanos();
        let root = std::env::temp_dir().join(format!("rpgatlas-rm-{tag}-{n}"));
        std::fs::create_dir_all(&root).unwrap();
        for f in files {
            let p = root.join(f);
            std::fs::create_dir_all(p.parent().unwrap()).unwrap();
            std::fs::write(p, f.as_bytes()).unwrap();
        }
        let s = root.to_string_lossy().into_owned();
        (root, s)
    }

    #[test]
    fn lists_and_reads_only_the_project_parts() {
        let (root, s) = make("ok", &["data/System.json", "img/characters/!$Gate.png", "save/file1.rpgsave", "secret.txt"]);
        let mut found: Vec<String> = serde_json::from_str(&rm_folder_scan(s.clone()).unwrap()).unwrap();
        found.sort();
        assert_eq!(found, ["data/System.json", "img/characters/!$Gate.png"]);
        assert_eq!(read_file(&s, "img/characters/!$Gate.png").unwrap(), b"img/characters/!$Gate.png");
        for bad in ["secret.txt", "save/file1.rpgsave", "data/../secret.txt", "img/../../x", ""] {
            assert!(read_file(&s, bad).is_err(), "{bad} should be refused");
        }
        std::fs::remove_dir_all(root).unwrap();
    }

    #[test]
    fn finds_the_www_folder_and_refuses_other_folders() {
        let (root, s) = make("www", &["www/data/System.json"]);
        assert_eq!(rm_folder_scan(s.clone()).unwrap(), "[\"data/System.json\"]");
        assert_eq!(read_file(&s, "data/System.json").unwrap(), b"www/data/System.json");
        std::fs::remove_dir_all(root).unwrap();
        let (root, s) = make("other", &["data/notes.txt"]);
        assert!(rm_folder_scan(s.clone()).is_err());
        assert!(read_file(&s, "data/notes.txt").is_err());
        std::fs::remove_dir_all(root).unwrap();
    }
}
