/* RPGAtlas desktop wrapper — new versions from GitHub.
   GPL-3.0-or-later (see ../LICENSE).

   `update_check` asks GitHub for the newest published release. `update_install`
   fetches its RPGAtlas-Desktop.exe, compares it with the checksum GitHub lists,
   puts it in this program's place and restarts into the open game. Nothing here
   runs by itself: the editor (src/editor/updates.ts) asks the person first. The
   page never names an address or a file, so nothing a project or a plugin does
   can make this fetch something else.

   A running program can't be overwritten on Windows, but it can be renamed: it
   steps aside as `<name>.old`, which the next start throws away.

   Errors are short codes; updates.ts has the words for them. */

use serde::Serialize;
use sha2::{Digest, Sha256};
use std::ffi::OsString;
use std::io::{Read, Write};
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::Mutex;
use tauri::ipc::Channel;

const LATEST: &str = "https://api.github.com/repos/DriftwoodGaming/RPGAtlas/releases/latest";
const RELEASES_PAGE: &str = "https://github.com/DriftwoodGaming/RPGAtlas/releases/latest";
const DOWNLOADS: &str = "https://github.com/DriftwoodGaming/RPGAtlas/releases/download/";
const FILE: &str = "RPGAtlas-Desktop.exe";
/// Far more than the app will ever be; stops a broken answer from filling the disk.
const MOST: u64 = 600 * 1024 * 1024;

#[derive(Serialize)]
pub struct Found {
    current: String,
    latest: String,
    newer: bool,
    notes: String,
}

/// What a release has for us.
#[derive(Debug, PartialEq)]
struct Release {
    version: [u64; 3],
    notes: String,
    url: String,
    sha256: String,
    size: u64,
}

fn version_of(text: &str) -> Option<[u64; 3]> {
    let mut parts = text.trim().trim_start_matches('v').split('.').map(|p| p.parse::<u64>().ok());
    let version = [parts.next()??, parts.next()??, parts.next()??];
    if parts.next().is_some() { None } else { Some(version) }
}
fn words(v: [u64; 3]) -> String {
    format!("{}.{}.{}", v[0], v[1], v[2])
}
fn own_version() -> [u64; 3] {
    version_of(env!("CARGO_PKG_VERSION")).unwrap_or([0, 0, 0])
}

/// Read GitHub's answer. A release without our file, or without its checksum, is no use.
fn read_release(json: &str) -> Result<Release, String> {
    let v: serde_json::Value = serde_json::from_str(json).map_err(|_| "ANSWER")?;
    let version = version_of(v["tag_name"].as_str().unwrap_or("")).ok_or("ANSWER")?;
    if v["draft"].as_bool() == Some(true) || v["prerelease"].as_bool() == Some(true) {
        return Err("ANSWER".into());
    }
    let asset = v["assets"].as_array().and_then(|all| all.iter().find(|a| a["name"] == FILE)).ok_or("NO_FILE")?;
    let url = asset["browser_download_url"].as_str().unwrap_or("");
    let sha256 = asset["digest"].as_str().and_then(|d| d.strip_prefix("sha256:")).unwrap_or("").to_ascii_lowercase();
    let size = asset["size"].as_u64().unwrap_or(0);
    if !url.starts_with(DOWNLOADS) || sha256.len() != 64 || size == 0 || size > MOST {
        return Err("NO_FILE".into());
    }
    Ok(Release { version, notes: v["body"].as_str().unwrap_or("").to_string(), url: url.to_string(), sha256, size })
}

fn beside(exe: &Path, ending: &str) -> PathBuf {
    let mut name: OsString = exe.as_os_str().to_owned();
    name.push(ending);
    PathBuf::from(name)
}

/// Copy the download to `to`, checking it on the way. Whatever goes wrong, no
/// half-finished file stays behind.
fn receive(from: &mut dyn Read, to: &Path, size: u64, sha256: &str, stop: &AtomicBool, progress: &mut dyn FnMut(u64)) -> Result<(), String> {
    let result = (|| {
        let mut file = std::fs::File::create(to).map_err(|_| "FOLDER")?;
        let (mut sum, mut buffer, mut done) = (Sha256::new(), vec![0u8; 128 * 1024], 0u64);
        loop {
            if stop.load(Ordering::Relaxed) {
                return Err("STOPPED".to_string());
            }
            let n = from.read(&mut buffer).map_err(|_| "OFFLINE")?;
            if n == 0 {
                break;
            }
            done += n as u64;
            if done > size {
                return Err("DAMAGED".into());
            }
            sum.update(&buffer[..n]);
            file.write_all(&buffer[..n]).map_err(|_| "FOLDER")?;
            progress(done);
        }
        file.sync_all().map_err(|_| "FOLDER")?;
        let got: String = sum.finalize().iter().map(|b| format!("{b:02x}")).collect();
        if done == size && got == sha256 { Ok(()) } else { Err("DAMAGED".into()) }
    })();
    if result.is_err() {
        let _ = std::fs::remove_file(to);
    }
    result
}

/// Virus scanners like to hold a fresh program for a moment.
fn rename_patiently(from: &Path, to: &Path) -> std::io::Result<()> {
    let mut tries = 0;
    loop {
        match std::fs::rename(from, to) {
            Err(e) if tries >= 20 => return Err(e),
            Err(_) => tries += 1,
            Ok(()) => return Ok(()),
        }
        std::thread::sleep(std::time::Duration::from_millis(150));
    }
}

/// Put `new` in the place of `exe`. If that fails, `exe` is back where it was.
fn swap(exe: &Path, new: &Path) -> Result<(), String> {
    let old = beside(exe, ".old");
    let _ = std::fs::remove_file(&old);
    if rename_patiently(exe, &old).is_err() {
        let _ = std::fs::remove_file(new);
        return Err("FOLDER".into());
    }
    if rename_patiently(new, exe).is_err() {
        let _ = std::fs::rename(&old, exe);
        let _ = std::fs::remove_file(new);
        return Err("FOLDER".into());
    }
    Ok(())
}

/// Throw away what the last update left. The old program may take a moment to end.
pub fn clean_up() {
    let Ok(exe) = std::env::current_exe() else { return };
    let left = [beside(&exe, ".old"), beside(&exe, ".update")];
    if !left.iter().any(|f| f.exists()) {
        return;
    }
    std::thread::spawn(move || {
        for _ in 0..40 {
            std::thread::sleep(std::time::Duration::from_millis(500));
            if left.iter().filter(|f| f.exists() && std::fs::remove_file(f).is_err()).count() == 0 {
                return;
            }
        }
    });
}

/// What to start once this program has let go of everything (see `on_exit`).
#[derive(Default)]
pub struct Updater {
    busy: AtomicBool,
    stop: AtomicBool,
    next: Mutex<Option<(PathBuf, Option<String>)>>,
}

/// The very end of the program. Only one RPGAtlas runs at a time, and a new one
/// started any earlier would hand its game to this one and quit.
pub fn on_exit(app: &tauri::AppHandle) {
    use tauri::Manager;
    let next = app.state::<Updater>().next.lock().ok().and_then(|mut n| n.take());
    if let Some((exe, game)) = next {
        let _ = std::process::Command::new(exe).args(game).spawn();
    }
}

#[cfg(windows)]
mod net {
    use super::{read_release, Release, LATEST};
    use std::time::Duration;

    fn agent() -> ureq::Agent {
        let tls = ureq::tls::TlsConfig::builder()
            .provider(ureq::tls::TlsProvider::NativeTls)
            .root_certs(ureq::tls::RootCerts::PlatformVerifier)
            .build();
        ureq::Agent::config_builder()
            .tls_config(tls)
            .https_only(true)
            .user_agent("RPGAtlas")
            .timeout_connect(Some(Duration::from_secs(10)))
            .timeout_recv_response(Some(Duration::from_secs(15)))
            .build()
            .into()
    }
    pub fn latest() -> Result<Release, String> {
        let mut answer = agent().get(LATEST).header("Accept", "application/vnd.github+json").call().map_err(|_| "OFFLINE")?;
        read_release(&answer.body_mut().read_to_string().map_err(|_| "OFFLINE")?)
    }
    pub fn open(url: &str) -> Result<impl std::io::Read, String> {
        Ok(agent().get(url).call().map_err(|_| "OFFLINE")?.into_body().into_reader())
    }
}
/// Only Windows versions are published, so elsewhere there is nothing to fetch.
#[cfg(not(windows))]
mod net {
    pub fn latest() -> Result<super::Release, String> {
        Err("NO_FILE".into())
    }
    pub fn open(_url: &str) -> Result<std::io::Empty, String> {
        Err("NO_FILE".into())
    }
}

/// An installed RPGAtlas is listed in Windows' settings with its version; keep
/// that true. Portable copies have no entry, and none is made for them.
#[cfg(windows)]
fn tell_windows(exe: &Path, version: &str) {
    use windows_sys::Win32::System::Registry::{RegGetValueW, RegSetKeyValueW, HKEY_CURRENT_USER, REG_SZ, RRF_RT_REG_SZ};
    let wide = |s: &str| s.encode_utf16().chain([0]).collect::<Vec<u16>>();
    let key = wide("Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\RPGAtlas");
    let (mut place, mut bytes) = ([0u16; 1024], 2048u32);
    // SAFETY: every string ends in a zero, and `bytes` is the true size of `place`.
    let found = unsafe {
        RegGetValueW(HKEY_CURRENT_USER, key.as_ptr(), wide("InstallLocation").as_ptr(), RRF_RT_REG_SZ, std::ptr::null_mut(), place.as_mut_ptr().cast(), &mut bytes)
    };
    let place = String::from_utf16_lossy(&place);
    let place = place.trim_end_matches('\0').trim_matches('"');
    if found != 0 || place.is_empty() || exe.parent().map(dunce::canonicalize).and_then(Result::ok) != dunce::canonicalize(place).ok() {
        return;
    }
    let value = wide(version);
    // SAFETY: as above; the size is in bytes and counts the closing zero.
    unsafe { RegSetKeyValueW(HKEY_CURRENT_USER, key.as_ptr(), wide("DisplayVersion").as_ptr(), REG_SZ, value.as_ptr().cast(), (value.len() * 2) as u32) };
}
#[cfg(not(windows))]
fn tell_windows(_exe: &Path, _version: &str) {}

/// Is there a newer RPGAtlas? Sends nothing but the question.
#[tauri::command(async)]
pub fn update_check() -> Result<Found, String> {
    let release = net::latest()?;
    Ok(Found {
        current: words(own_version()),
        latest: words(release.version),
        newer: release.version > own_version(),
        notes: release.notes,
    })
}

/// Fetch the newest version, put it in place and restart, with `game` open again.
/// Reports how much of the download is here, from 0 to 1.
#[tauri::command(async)]
pub fn update_install(app: tauri::AppHandle, state: tauri::State<'_, Updater>, game: Option<String>, progress: Channel<f64>) -> Result<(), String> {
    if state.busy.swap(true, Ordering::SeqCst) {
        return Err("BUSY".into());
    }
    state.stop.store(false, Ordering::SeqCst);
    let result = (|| {
        let release = net::latest()?;
        if release.version <= own_version() {
            return Err("NOTHING_NEW".to_string());
        }
        let exe = std::env::current_exe().map_err(|_| "FOLDER")?;
        let new = beside(&exe, ".update");
        let (size, mut told) = (release.size as f64, 0.0);
        receive(&mut net::open(&release.url)?, &new, release.size, &release.sha256, &state.stop, &mut |done| {
            let part = done as f64 / size;
            if part - told >= 0.01 || part >= 1.0 {
                told = part;
                let _ = progress.send(part);
            }
        })?;
        swap(&exe, &new)?;
        tell_windows(&exe, &words(release.version));
        if let Ok(mut next) = state.next.lock() {
            *next = Some((exe, game));
        }
        Ok(())
    })();
    match result {
        Ok(()) => app.exit(0),
        Err(_) => state.busy.store(false, Ordering::SeqCst),
    }
    result
}

/// Stop the download. Too late once it is in place.
#[tauri::command]
pub fn update_stop(state: tauri::State<'_, Updater>) {
    state.stop.store(true, Ordering::SeqCst);
}

/// Show the newest release in the web browser.
#[tauri::command]
pub fn update_page() -> Result<(), String> {
    crate::reveal_path(Path::new(RELEASES_PAGE))
}

#[cfg(test)]
mod tests {
    use super::*;

    const SUM: &str = "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad"; // "abc"

    fn release(tag: &str, name: &str, url: &str, digest: &str) -> String {
        serde_json::json!({ "tag_name": tag, "draft": false, "prerelease": false, "body": "News",
            "assets": [{ "name": "Atlas-Quest.exe", "size": 9, "digest": "sha256:00", "browser_download_url": "x" },
                       { "name": name, "size": 3, "digest": digest, "browser_download_url": url }] }).to_string()
    }
    fn scratch(name: &str) -> PathBuf {
        let dir = std::env::temp_dir().join(format!("rpgatlas-update-{}-{name}", std::process::id()));
        let _ = std::fs::remove_dir_all(&dir);
        std::fs::create_dir_all(&dir).unwrap();
        dir
    }
    fn take(bytes: &[u8], to: &Path, size: u64, stop: bool) -> Result<(), String> {
        receive(&mut &bytes[..], to, size, SUM, &AtomicBool::new(stop), &mut |_| {})
    }

    #[test]
    fn versions_are_compared_as_numbers() {
        assert!(version_of("v2.14.0") > version_of("2.13.9"));
        assert!(version_of("v2.10.0") > version_of("v2.9.9"));
        for odd in ["", "v2", "2.1", "2.1.0-beta", "beacon-9", "1.2.3.4"] {
            assert_eq!(version_of(odd), None, "{odd}");
        }
        assert_ne!(own_version(), [0, 0, 0]);
    }

    #[test]
    fn only_our_own_checked_file_is_taken() {
        let (url, sum) = (format!("{DOWNLOADS}v3.0.0/{FILE}"), format!("sha256:{SUM}"));
        let good = read_release(&release("v3.0.0", FILE, &url, &sum)).unwrap();
        assert_eq!((good.version, good.size, good.sha256.as_str()), ([3, 0, 0], 3, SUM));
        for bad in [
            release("v3.0.0", "Other.exe", &url, &sum),
            release("v3.0.0", FILE, "https://example.com/RPGAtlas-Desktop.exe", &sum),
            release("v3.0.0", FILE, &url, ""),
            release("nightly", FILE, &url, &sum),
            "{\"message\":\"API rate limit exceeded\"}".into(),
            "<html>".into(),
        ] {
            assert!(read_release(&bad).is_err(), "{bad}");
        }
    }

    #[test]
    fn a_damaged_or_stopped_download_leaves_nothing() {
        let to = scratch("receive").join("new");
        assert_eq!(take(b"abc", &to, 3, false), Ok(()));
        assert_eq!(std::fs::read(&to).unwrap(), b"abc");
        for (bytes, size, stop, why) in [(&b"abd"[..], 3, false, "DAMAGED"), (b"ab", 3, false, "DAMAGED"), (b"abcabc", 3, false, "DAMAGED"), (b"abc", 3, true, "STOPPED")] {
            assert_eq!(take(bytes, &to, size, stop), Err(why.to_string()));
            assert!(!to.exists());
        }
    }

    #[test]
    fn the_new_program_takes_the_place_of_the_old_one_or_nothing_changes() {
        let dir = scratch("swap");
        let (exe, new) = (dir.join("App.exe"), dir.join("App.exe.update"));
        std::fs::write(&exe, "one").unwrap();
        assert!(swap(&exe, &new).is_err()); // there is no new one
        assert_eq!(std::fs::read(&exe).unwrap(), b"one");
        std::fs::write(&new, "two").unwrap();
        swap(&exe, &new).unwrap();
        assert_eq!(std::fs::read(&exe).unwrap(), b"two");
        assert_eq!(std::fs::read(beside(&exe, ".old")).unwrap(), b"one");
        assert!(!new.exists());
    }

    /// Needs the internet and fetches the whole app:
    /// `cargo test --lib update -- --ignored`
    #[test]
    #[ignore]
    #[cfg(windows)]
    fn the_newest_release_on_github_can_be_fetched() {
        let release = net::latest().unwrap();
        let exe = scratch("real").join(FILE);
        std::fs::write(&exe, "one").unwrap();
        let (new, mut told) = (beside(&exe, ".update"), 0);
        receive(&mut net::open(&release.url).unwrap(), &new, release.size, &release.sha256, &AtomicBool::new(false), &mut |n| told = n).unwrap();
        assert_eq!(told, release.size);
        swap(&exe, &new).unwrap();
        assert!(std::fs::read(&exe).unwrap().starts_with(b"MZ"));
        println!("fetched {} ({} bytes)", words(release.version), release.size);
        std::fs::remove_dir_all(exe.parent().unwrap()).unwrap();
    }
}
