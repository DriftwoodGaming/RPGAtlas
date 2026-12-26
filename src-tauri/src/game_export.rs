/* RPGAtlas — src-tauri/src/game_export.rs
   One-click Windows game export. An exported game is a copy of THIS program
   with the game stored inside it as Windows resources, so the person exporting
   needs no toolchain and no download, and the player gets a real window with
   its own saves instead of a page in their browser.

   Exporting (the editor): copy our own exe, then write into the copy
     - ATLAS_GAME       the single-file game page (js/standalone-template.mjs)
     - ATLAS_GAME_INFO  title, window size and save identity, as JSON
     - ATLAS_GAME_ICON  the window icon (square RGBA pixels)
     - the game's own icon and version details, in place of RPGAtlas's
   Playing: `run()` in lib.rs asks `embedded_game()` first. When it finds a
   game, game_player.rs shows that and the editor never starts.

   Resources, not bytes stuck on the end of the file: Windows maps them for us,
   and a half-downloaded game fails to start instead of opening the editor.
   GPL-3.0-or-later (see ../LICENSE). */

use serde::{Deserialize, Serialize};

/// What the player side needs to know before the page loads.
#[derive(Serialize, Deserialize, Clone, Debug, PartialEq)]
pub struct GameInfo {
    pub title: String,
    pub width: u32,
    pub height: u32,
    /// Names the folder the game's saves live in, so no two games share one.
    pub identifier: String,
}

/// A game found inside the running program.
pub struct EmbeddedGame {
    pub info: GameInfo,
    pub html: &'static [u8],
    /// Square RGBA pixels, or empty.
    pub icon_rgba: &'static [u8],
}

#[derive(Deserialize)]
struct PackageHeader {
    path: String,
    title: String,
    width: u32,
    height: u32,
    /// PNG sizes in pixels and bytes, in the order their data follows.
    icons: Vec<IconEntry>,
    #[serde(rename = "windowIconBytes")]
    window_icon_bytes: usize,
}

#[derive(Deserialize, Clone, Copy)]
struct IconEntry {
    size: u32,
    bytes: usize,
}

struct Package<'a> {
    path: String,
    info: GameInfo,
    icons: Vec<(u32, &'a [u8])>,
    window_icon: &'a [u8],
    html: &'a [u8],
}

/// Letters and digits from the title, for a readable folder name, plus a hash of
/// the whole title so that "Drachen" and "Дракон" (or two titles that shorten to
/// the same thing) never share saves. The same title always gives the same
/// answer: an updated game keeps its players' saves.
pub fn game_identifier(title: &str) -> String {
    let mut slug = String::new();
    for c in title.chars() {
        if c.is_ascii_alphanumeric() {
            slug.push(c.to_ascii_lowercase());
        } else if !slug.ends_with('-') && !slug.is_empty() {
            slug.push('-');
        }
        if slug.len() >= 40 {
            break;
        }
    }
    let slug = slug.trim_matches('-');
    let mut hash: u64 = 0xcbf2_9ce4_8422_2325; // FNV-1a
    for b in title.bytes() {
        hash = (hash ^ u64::from(b)).wrapping_mul(0x0000_0100_0000_01b3);
    }
    let slug = if slug.is_empty() { "game" } else { slug };
    format!("com.rpgatlas.game.{slug}-{hash:016x}")
}

/// Split the editor's message: a 4-byte length, that much JSON, then the icon
/// PNGs, the window icon's pixels, and the game page.
fn parse_package(body: &[u8]) -> Result<Package<'_>, String> {
    const BAD: &str = "The game data did not arrive in one piece. Please try again.";
    fn take<'a>(rest: &mut &'a [u8], n: usize) -> Result<&'a [u8], String> {
        if n > rest.len() {
            return Err(BAD.into());
        }
        let (head, tail) = rest.split_at(n);
        *rest = tail;
        Ok(head)
    }
    let mut rest = body;
    let len = take(&mut rest, 4)?;
    let len = u32::from_le_bytes([len[0], len[1], len[2], len[3]]) as usize;
    let header: PackageHeader =
        serde_json::from_slice(take(&mut rest, len)?).map_err(|_| BAD.to_string())?;
    let mut icons = Vec::new();
    for icon in &header.icons {
        icons.push((icon.size, take(&mut rest, icon.bytes)?));
    }
    let window_icon = take(&mut rest, header.window_icon_bytes)?;
    if rest.is_empty() {
        return Err(BAD.into());
    }
    let title = match header.title.trim() {
        "" => "RPGAtlas Game".to_string(),
        t => t.to_string(),
    };
    Ok(Package {
        path: header.path,
        info: GameInfo {
            identifier: game_identifier(&title),
            title,
            width: header.width.clamp(384, 3840),
            height: header.height.clamp(288, 2160),
        },
        icons,
        window_icon,
        html: rest,
    })
}

/// The RT_GROUP_ICON directory that ties the RT_ICON images together.
fn icon_directory(icons: &[(u32, &[u8])]) -> Vec<u8> {
    let mut out = Vec::new();
    for v in [0u16, 1, icons.len() as u16] {
        out.extend(v.to_le_bytes());
    }
    for (i, (size, png)) in icons.iter().enumerate() {
        let edge = if *size >= 256 { 0 } else { *size as u8 }; // 0 means 256
        out.extend([edge, edge, 0, 0]);
        out.extend(1u16.to_le_bytes()); // planes
        out.extend(32u16.to_le_bytes()); // bits per pixel
        out.extend((png.len() as u32).to_le_bytes());
        out.extend((i as u16 + 1).to_le_bytes()); // RT_ICON id
    }
    out
}

/// One node of a VS_VERSIONINFO tree. Every node starts on a 4-byte boundary.
fn version_node(key: &str, value: &[u8], value_len: u16, text: bool, children: &[Vec<u8>]) -> Vec<u8> {
    fn pad(v: &mut Vec<u8>) {
        while v.len() % 4 != 0 {
            v.push(0);
        }
    }
    let mut out = vec![0u8, 0];
    out.extend(value_len.to_le_bytes());
    out.extend(u16::from(text).to_le_bytes());
    out.extend(key.encode_utf16().chain([0]).flat_map(u16::to_le_bytes));
    pad(&mut out);
    out.extend(value);
    for child in children {
        pad(&mut out);
        out.extend(child);
    }
    let len = out.len() as u16;
    out[..2].copy_from_slice(&len.to_le_bytes());
    out
}

/// Version details: what Explorer's Details tab and Task Manager show.
fn version_info(title: &str) -> Vec<u8> {
    let title: String = title.chars().take(200).collect();
    let made_with = concat!("Made with RPGAtlas ", env!("CARGO_PKG_VERSION"));
    let strings: Vec<Vec<u8>> = [
        ("FileDescription", title.as_str()),
        ("ProductName", title.as_str()),
        ("FileVersion", "1.0.0.0"),
        ("ProductVersion", "1.0.0.0"),
        ("Comments", made_with),
    ]
    .iter()
    .map(|(key, value)| {
        let wide: Vec<u16> = value.encode_utf16().chain([0]).collect();
        let bytes: Vec<u8> = wide.iter().flat_map(|c| c.to_le_bytes()).collect();
        version_node(key, &bytes, wide.len() as u16, true, &[])
    })
    .collect();
    let mut fixed = Vec::new();
    for v in [
        0xFEEF_04BDu32, 0x0001_0000, // signature, structure version
        0x0001_0000, 0, 0x0001_0000, 0, // file and product version 1.0.0.0
        0x3F, 0, // flags mask, flags
        0x0004_0004, 1, 0, 0, 0, // Windows NT, application
    ] {
        fixed.extend(v.to_le_bytes());
    }
    let table = version_node("040904b0", &[], 0, true, &strings);
    let string_info = version_node("StringFileInfo", &[], 0, true, &[table]);
    let translation = version_node("Translation", &[0x09, 0x04, 0xb0, 0x04], 4, false, &[]);
    let var_info = version_node("VarFileInfo", &[], 0, true, &[translation]);
    version_node("VS_VERSION_INFO", &fixed, fixed.len() as u16, false, &[string_info, var_info])
}

/// A file name Windows accepts, keeping letters from every language.
fn suggested_file_name(title: &str) -> String {
    let name: String = title
        .chars()
        .map(|c| if c.is_control() || "<>:\"/\\|?*".contains(c) { ' ' } else { c })
        .collect();
    let name = name.split_whitespace().collect::<Vec<_>>().join(" ");
    let name = name.trim_matches(['.', ' ']);
    format!("{}.exe", if name.is_empty() { "RPGAtlas Game" } else { name })
}

/// Ask where the finished game should go. `None` when the user cancels.
#[tauri::command(async)]
pub fn game_export_choose(app: tauri::AppHandle, title: String) -> Result<Option<String>, String> {
    use tauri::Manager;
    use tauri_plugin_dialog::DialogExt;
    let mut dialog = app
        .dialog()
        .file()
        .add_filter("Windows game", &["exe"])
        .set_file_name(suggested_file_name(&title));
    if let Ok(dir) = app.path().download_dir() {
        dialog = dialog.set_directory(dir);
    }
    match dialog.blocking_save_file() {
        Some(file) => {
            let path = file.into_path().map_err(|e| e.to_string())?;
            Ok(Some(path.to_string_lossy().into_owned()))
        }
        None => Ok(None),
    }
}

/// The game data received so far. It arrives in pieces: a game with music can be
/// far too big for JSON, and WebView2 crashes on a single message of 120 MB.
#[derive(Default)]
pub struct Incoming(std::sync::Mutex<Vec<u8>>);

/// Take the next piece of game data, as raw bytes. An empty one starts afresh.
#[tauri::command(async)]
pub fn game_export_data(
    incoming: tauri::State<'_, Incoming>,
    request: tauri::ipc::Request<'_>,
) -> Result<(), String> {
    let tauri::ipc::InvokeBody::Raw(piece) = request.body() else {
        return Err("The game data did not arrive in one piece. Please try again.".into());
    };
    let mut data = incoming.0.lock().map_err(|e| e.to_string())?;
    if piece.is_empty() {
        data.clear();
    }
    data.extend_from_slice(piece);
    Ok(())
}

/// Everything has arrived (see `parse_package`): build the game at the path the
/// user chose.
#[tauri::command(async)]
pub fn game_export_write(incoming: tauri::State<'_, Incoming>) -> Result<String, String> {
    let body = std::mem::take(&mut *incoming.0.lock().map_err(|e| e.to_string())?);
    let package = parse_package(&body)?;
    build(&package)?;
    Ok(package.path)
}

#[cfg(not(windows))]
fn build(_package: &Package<'_>) -> Result<(), String> {
    Err("Windows games can only be made in RPGAtlas for Windows. Choose a web page instead.".into())
}

#[cfg(not(windows))]
pub fn embedded_game() -> Option<Result<EmbeddedGame, String>> {
    None
}

#[cfg(windows)]
pub use win::embedded_game;
#[cfg(windows)]
use win::build;

#[cfg(windows)]
mod win {
    use super::*;
    use std::ffi::c_void;
    use std::path::Path;
    use std::ptr::{null, null_mut};
    use windows_sys::core::{BOOL, PCWSTR};
    use windows_sys::Win32::Foundation::HMODULE;
    use windows_sys::Win32::System::LibraryLoader::{
        BeginUpdateResourceW, EndUpdateResourceW, EnumResourceLanguagesW, EnumResourceNamesW,
        FindResourceW, LoadResource, LockResource, SizeofResource, UpdateResourceW,
    };

    const RT_ICON: u16 = 3;
    const RT_RCDATA: u16 = 10;
    const RT_GROUP_ICON: u16 = 14;
    const RT_VERSION: u16 = 16;
    /// The id Tauri gives the program icon, which its windows also look up.
    const MAIN_ICON: u16 = 32512;
    const US_ENGLISH: u16 = 0x0409;
    const GAME: &str = "ATLAS_GAME";
    const INFO: &str = "ATLAS_GAME_INFO";
    const ICON: &str = "ATLAS_GAME_ICON";

    fn wide(s: &str) -> Vec<u16> {
        s.encode_utf16().chain([0]).collect()
    }

    /// MAKEINTRESOURCE: small numbers travel in the pointer itself.
    fn id(n: u16) -> PCWSTR {
        n as usize as PCWSTR
    }

    fn resource(name: &str) -> Option<&'static [u8]> {
        let name = wide(name);
        // SAFETY: a null module is this program. Its resources stay mapped, and
        // unchanged, for as long as it runs, hence 'static.
        unsafe {
            let found = FindResourceW(null_mut(), name.as_ptr(), id(RT_RCDATA));
            if found.is_null() {
                return None;
            }
            let len = SizeofResource(null_mut(), found) as usize;
            let data = LockResource(LoadResource(null_mut(), found)) as *const u8;
            if data.is_null() {
                return None;
            }
            Some(std::slice::from_raw_parts(data, len))
        }
    }

    /// The game inside this program, if there is one. `Some(Err)` means there
    /// should be one but it can't be read.
    pub fn embedded_game() -> Option<Result<EmbeddedGame, String>> {
        let info = resource(INFO)?;
        let game = serde_json::from_slice::<GameInfo>(info)
            .ok()
            .zip(resource(GAME))
            .map(|(info, html)| EmbeddedGame {
                info,
                html,
                icon_rgba: resource(ICON).unwrap_or(&[]),
            });
        Some(game.ok_or_else(|| "This game file is damaged. Please download it again.".into()))
    }

    /// Every (id, language) this program has for a resource type, so the copy's
    /// can be removed: writing under another language would add, not replace.
    fn existing(kind: u16) -> Vec<(u16, u16)> {
        unsafe extern "system" fn on_language(
            _: HMODULE, _: PCWSTR, name: PCWSTR, language: u16, out: isize,
        ) -> BOOL {
            let out = &mut *(out as *mut Vec<(u16, u16)>);
            out.push((name as usize as u16, language));
            1
        }
        unsafe extern "system" fn on_name(
            module: HMODULE, kind: PCWSTR, name: PCWSTR, out: isize,
        ) -> BOOL {
            if (name as usize) >> 16 == 0 {
                EnumResourceLanguagesW(module, kind, name, Some(on_language), out);
            }
            1
        }
        let mut out: Vec<(u16, u16)> = Vec::new();
        // SAFETY: the callbacks only run during this call, while `out` is alive.
        unsafe {
            EnumResourceNamesW(
                null_mut(), id(kind), Some(on_name), &mut out as *mut _ as isize,
            );
        }
        out
    }

    /// Write the game into the program at `path`.
    fn write_resources(path: &Path, package: &Package<'_>) -> std::io::Result<()> {
        use std::os::windows::ffi::OsStrExt;
        let error = std::io::Error::last_os_error;
        let file: Vec<u16> = path.as_os_str().encode_wide().chain([0]).collect();
        let info = serde_json::to_vec(&package.info)?;
        let directory = icon_directory(&package.icons);
        let version = version_info(&package.info.title);
        let (game_name, info_name, icon_name) = (wide(GAME), wide(INFO), wide(ICON));

        let mut writes: Vec<(u16, PCWSTR, &[u8])> = vec![
            (RT_RCDATA, game_name.as_ptr(), package.html),
            (RT_RCDATA, info_name.as_ptr(), &info),
            (RT_VERSION, id(1), &version),
        ];
        if !package.window_icon.is_empty() {
            writes.push((RT_RCDATA, icon_name.as_ptr(), package.window_icon));
        }
        let mut replaced = vec![RT_VERSION];
        if !package.icons.is_empty() {
            replaced.extend([RT_ICON, RT_GROUP_ICON]);
            writes.push((RT_GROUP_ICON, id(MAIN_ICON), &directory));
            for (i, (_, png)) in package.icons.iter().enumerate() {
                writes.push((RT_ICON, id(i as u16 + 1), png));
            }
        }

        // SAFETY: every buffer above outlives the update, and the handle is
        // closed exactly once whichever way this ends.
        unsafe {
            let update = BeginUpdateResourceW(file.as_ptr(), 0);
            if update.is_null() {
                return Err(error());
            }
            let mut failed = None;
            for kind in replaced {
                for (name, language) in existing(kind) {
                    if UpdateResourceW(update, id(kind), id(name), language, null(), 0) == 0 {
                        failed.get_or_insert_with(error);
                    }
                }
            }
            for (kind, name, data) in writes {
                let len = u32::try_from(data.len())
                    .map_err(|_| std::io::Error::other("the game is bigger than 4 GB"));
                let ok = match len {
                    Ok(len) => UpdateResourceW(
                        update, id(kind), name, US_ENGLISH, data.as_ptr() as *const c_void, len,
                    ) != 0,
                    Err(e) => {
                        failed.get_or_insert(e);
                        true
                    }
                };
                if !ok {
                    failed.get_or_insert_with(error);
                }
            }
            if let Some(e) = failed {
                EndUpdateResourceW(update, 1); // throw the changes away
                return Err(e);
            }
            if EndUpdateResourceW(update, 0) == 0 {
                return Err(error());
            }
        }
        Ok(())
    }

    pub fn build(package: &Package<'_>) -> Result<(), String> {
        let target = Path::new(&package.path);
        let program = std::env::current_exe().map_err(|e| e.to_string())?;
        let same = |a: &Path, b: &Path| match (dunce::canonicalize(a), dunce::canonicalize(b)) {
            (Ok(a), Ok(b)) => a == b,
            _ => false,
        };
        if same(target, &program) {
            return Err("That is RPGAtlas itself. Please give your game another name.".into());
        }
        // Finish the file beside the target first, so a failed export never
        // damages the copy that was there before.
        let mut part = target.as_os_str().to_owned();
        part.push(".part");
        let part = std::path::PathBuf::from(part);
        let result = attempt(&program, &part, target, package);
        if result.is_err() {
            let _ = std::fs::remove_file(&part);
        }
        result
    }

    fn attempt(program: &Path, part: &Path, target: &Path, package: &Package<'_>) -> Result<(), String> {
        // Virus scanners like to open a brand-new program the moment it lands,
        // which makes Windows refuse the update for a second or two.
        let mut tries = 0;
        loop {
            tries += 1;
            let wrote = std::fs::copy(program, part)
                .map_err(|e| format!("Your game could not be saved there: {e}"))
                .and_then(|_| {
                    write_resources(part, package)
                        .map_err(|e| format!("Windows would not finish the game file: {e}"))
                });
            match wrote {
                Ok(()) => break,
                Err(e) if tries >= 5 => return Err(e),
                Err(_) => std::thread::sleep(std::time::Duration::from_millis(400 * tries)),
            }
        }
        std::fs::rename(part, target).map_err(|e| {
            if target.exists() {
                "The old copy of your game is still open. Close it, then export again.".to_string()
            } else {
                format!("Your game could not be saved there: {e}")
            }
        })
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn package(header: &str, blobs: &[&[u8]]) -> Vec<u8> {
        let mut out = (header.len() as u32).to_le_bytes().to_vec();
        out.extend(header.as_bytes());
        blobs.iter().for_each(|b| out.extend(*b));
        out
    }

    #[test]
    fn identifiers_are_stable_and_never_shared() {
        let id = game_identifier("My Game!");
        assert_eq!(id, game_identifier("My Game!"));
        assert!(id.starts_with("com.rpgatlas.game.my-game-"), "{id}");
        assert_ne!(id, game_identifier("My Game?"));
        // Titles without a single ASCII letter still get their own saves.
        assert!(game_identifier("ドラゴン").starts_with("com.rpgatlas.game.game-"));
        assert_ne!(game_identifier("ドラゴン"), game_identifier("Дракон"));
        assert!(game_identifier(&"long ".repeat(99))
            .chars()
            .all(|c| c.is_ascii_alphanumeric() || c == '.' || c == '-'));
    }

    #[test]
    fn a_package_splits_into_its_parts() {
        let header = r#"{"path":"C:/g.exe","title":" Hi ","width":816,"height":99999,
            "icons":[{"size":16,"bytes":2},{"size":256,"bytes":3}],"windowIconBytes":4}"#;
        let body = package(header, &[b"aa", b"bbb", b"rgba", b"<html>"]);
        let p = parse_package(&body).unwrap();
        assert_eq!((p.info.title.as_str(), p.info.width, p.info.height), ("Hi", 816, 2160));
        assert_eq!(p.icons, vec![(16, &b"aa"[..]), (256, &b"bbb"[..])]);
        assert_eq!((p.window_icon, p.html), (&b"rgba"[..], &b"<html>"[..]));
    }

    #[test]
    fn a_cut_off_package_is_refused() {
        let header = r#"{"path":"g","title":"","width":1,"height":1,
            "icons":[{"size":16,"bytes":9}],"windowIconBytes":0}"#;
        assert!(parse_package(&package(header, &[b"abc"])).is_err());
        assert!(parse_package(&package(header, &[b"123456789"])).is_err()); // no game page
        assert!(parse_package(&[1, 2]).is_err());
        assert!(parse_package(&[255, 255, 255, 255, 0]).is_err());
    }

    #[test]
    fn file_names_keep_every_language_but_nothing_windows_forbids() {
        assert_eq!(suggested_file_name("Atlas Quest: Part 2?"), "Atlas Quest Part 2.exe");
        assert_eq!(suggested_file_name("ドラゴン"), "ドラゴン.exe");
        assert_eq!(suggested_file_name(" ... "), "RPGAtlas Game.exe");
    }

    #[test]
    fn the_icon_directory_lists_each_size() {
        let dir = icon_directory(&[(16, &[0; 7]), (256, &[0; 9])]);
        assert_eq!(dir.len(), 6 + 2 * 14);
        assert_eq!(&dir[..6], [0, 0, 1, 0, 2, 0]);
        assert_eq!((dir[6], dir[20]), (16, 0)); // 256 is written as 0
        assert_eq!((dir[14], dir[28]), (7, 9)); // byte lengths
        assert_eq!((dir[18], dir[32]), (1, 2)); // image ids
    }

    #[test]
    fn version_details_carry_the_title() {
        let info = version_info("Tiny Tale");
        assert_eq!(usize::from(u16::from_le_bytes([info[0], info[1]])), info.len());
        let wide: Vec<u8> = "Tiny Tale".encode_utf16().flat_map(u16::to_le_bytes).collect();
        assert_eq!(info.windows(wide.len()).filter(|w| *w == wide).count(), 2);
    }
}
