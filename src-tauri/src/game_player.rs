/* RPGAtlas — src-tauri/src/game_player.rs
   Runs an exported game (see game_export.rs): one window showing the game page
   stored inside this program. None of the editor's commands, plugins or
   permissions exist here, so a game and its plugins can't reach the player's
   files. GPL-3.0-or-later (see ../LICENSE). */

use crate::game_export::{EmbeddedGame, GameInfo};
use std::borrow::Cow;
use tauri::utils::assets::{AssetKey, AssetsIter, CspHash};
use tauri::{Manager, WebviewUrl, WebviewWindowBuilder};

/// Not "main": the editor's permissions (capabilities/default.json) go by name.
const WINDOW: &str = "game";

/// Runs before the game page. Hides Tauri's bridge, so the engine behaves as it
/// does in every other export, and turns off the browser's own shortcuts: F5
/// would throw away the player's progress. F11 and Alt+Enter fill the screen.
const PAGE_SETUP: &str = r#"
(() => {
  try { delete window.__TAURI__; } catch { window.__TAURI__ = undefined; }
  const blocked = new Set(["r", "p", "f", "g", "j", "s", "u", "o", "h", "+", "-", "=", "0"]);
  addEventListener("keydown", (e) => {
    if (e.key === "F11" || (e.altKey && e.key === "Enter")) {
      e.preventDefault();
      e.stopImmediatePropagation();
      if (e.repeat) return;
      if (document.fullscreenElement) document.exitFullscreen();
      else document.documentElement.requestFullscreen().catch(() => {});
      return;
    }
    if (["F3", "F5", "F7"].includes(e.key) || ((e.ctrlKey || e.metaKey) && blocked.has(e.key.toLowerCase()))
      || (e.altKey && (e.key === "ArrowLeft" || e.key === "ArrowRight"))) e.preventDefault();
  }, true);
  addEventListener("contextmenu", (e) => {
    if (!e.target.closest || !e.target.closest("input, textarea")) e.preventDefault();
  });
  addEventListener("wheel", (e) => { if (e.ctrlKey) e.preventDefault(); }, { passive: false });
})();
"#;

/// Serves the game page and nothing else. Any other address gets an empty
/// answer; Tauri would otherwise fall back to sending the whole game again.
struct GameFiles(&'static [u8]);

impl<R: tauri::Runtime> tauri::Assets<R> for GameFiles {
    fn get(&self, key: &AssetKey) -> Option<Cow<'_, [u8]>> {
        let path = key.as_ref().trim_start_matches('/');
        Some(Cow::Borrowed(if path == "index.html" { self.0 } else { &[] }))
    }
    fn iter(&self) -> Box<AssetsIter<'_>> {
        Box::new(std::iter::once((Cow::Borrowed("/index.html"), Cow::Borrowed(self.0))))
    }
    fn csp_hashes(&self, _: &AssetKey) -> Box<dyn Iterator<Item = CspHash<'_>> + '_> {
        Box::new(std::iter::empty())
    }
}

/// The edge of a square RGBA picture, when the bytes really are one.
fn square_edge(rgba: &[u8]) -> Option<u32> {
    let edge = ((rgba.len() / 4) as f64).sqrt() as usize;
    (edge > 0 && edge * edge * 4 == rgba.len()).then_some(edge as u32)
}

fn open_window(app: &tauri::App, info: &GameInfo) -> tauri::Result<()> {
    let (width, height) = (f64::from(info.width), f64::from(info.height));
    let window = WebviewWindowBuilder::new(app, WINDOW, WebviewUrl::App("index.html".into()))
        .title(&info.title)
        .inner_size(width, height)
        .min_inner_size(384.0, 288.0)
        .center()
        .use_https_scheme(true)
        .initialization_script(PAGE_SETUP)
        .build()?;
    // A game made for a bigger screen than this one still has to fit on it.
    if let Ok(Some(monitor)) = window.current_monitor() {
        let screen = monitor.size().to_logical::<f64>(monitor.scale_factor());
        if width > screen.width || height > screen.height {
            window.maximize()?;
        }
    }
    window.set_focus()
}

pub fn run(game: EmbeddedGame, mut context: tauri::Context) {
    // The identifier names the folder WebView2 keeps the saves in.
    context.config_mut().identifier = game.info.identifier.clone();
    context.config_mut().product_name = Some(game.info.title.clone());
    context.config_mut().app.windows.clear();
    context.package_info_mut().name = game.info.title.clone();
    if let Some(edge) = square_edge(game.icon_rgba) {
        context.set_default_window_icon(Some(tauri::image::Image::new(game.icon_rgba, edge, edge)));
    }
    context.set_assets(Box::new(GameFiles(game.html)));

    let info = game.info;
    let result = tauri::Builder::default()
        // Two copies of one game would overwrite each other's saves.
        .plugin(tauri_plugin_single_instance::init(|app, _, _| {
            if let Some(window) = app.get_webview_window(WINDOW) {
                let _ = window.unminimize();
                let _ = window.set_focus();
            }
        }))
        .setup(move |app| Ok(open_window(app, &info)?))
        .run(context);
    if let Err(e) = result {
        crate::show_error("This game could not start.", &e.to_string());
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn only_the_game_page_is_served() {
        let files = GameFiles(b"<game>");
        let get = |k: &str| tauri::Assets::<tauri::Wry>::get(&files, &AssetKey::from(k)).unwrap().into_owned();
        assert_eq!(get("index.html"), b"<game>");
        assert!(get("img/assets.json").is_empty());
    }

    #[test]
    fn a_window_icon_must_be_square() {
        assert_eq!(square_edge(&[0; 64 * 64 * 4]), Some(64));
        assert_eq!(square_edge(&[0; 63]), None);
        assert_eq!(square_edge(&[]), None);
    }
}
