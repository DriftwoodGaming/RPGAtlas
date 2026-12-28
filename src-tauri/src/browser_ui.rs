/* RPGAtlas desktop wrapper — no browser menu, no browser keys.
   GPL-3.0-or-later (see ../LICENSE).

   WebView2 opens Edge's right-click menu (Back, Refresh, Save as, Print) and
   listens to Edge's keys (Ctrl+R, Ctrl+P, F5, Ctrl+F). The pages cancel both for
   themselves (src/platform/browser-ui.ts); this does it for the whole window, so
   it also holds while a page is loading. Text fields keep a menu, cut down to
   what is about text. */

/// Menu entries that stay, by WebView2's own names for them.
#[cfg_attr(not(windows), allow(dead_code))]
fn is_about_text(name: &str) -> bool {
    let name = name.to_ascii_lowercase();
    matches!(
        name.as_str(),
        "undo" | "redo" | "cut" | "copy" | "paste" | "pasteandmatchstyle" | "selectall"
    ) || name.starts_with("spell")
        || name == "addtodictionary"
}

/// Which entries to take out: everything that is not about text, and every
/// dividing line that would then stand first, last or next to another one.
#[cfg_attr(not(windows), allow(dead_code))]
fn unwanted(entries: &[(String, bool)]) -> Vec<bool> {
    let mut out: Vec<bool> = entries
        .iter()
        .map(|(name, line)| !line && !is_about_text(name))
        .collect();
    let mut line_before: Option<usize> = None;
    let mut any = false;
    for (i, (_, line)) in entries.iter().enumerate() {
        if out[i] {
            continue;
        }
        if !line {
            any = true;
            line_before = None;
        } else if !any || line_before.is_some() {
            out[i] = true;
        } else {
            line_before = Some(i);
        }
    }
    if let Some(i) = line_before {
        out[i] = true;
    }
    out
}

#[cfg(windows)]
pub fn quiet<R: tauri::Runtime>(window: &tauri::WebviewWindow<R>) {
    // Best effort: a very old WebView2 lacks the calls, and the pages still help.
    let _ = window.with_webview(|webview| {
        let _ = unsafe { windows_only::quiet(&webview.controller()) };
    });
}
#[cfg(not(windows))]
pub fn quiet<R: tauri::Runtime>(_window: &tauri::WebviewWindow<R>) {}

#[cfg(windows)]
mod windows_only {
    use webview2_com::Microsoft::Web::WebView2::Win32::{
        ICoreWebView2ContextMenuRequestedEventArgs, ICoreWebView2Controller, ICoreWebView2Settings3,
        ICoreWebView2_11, COREWEBVIEW2_CONTEXT_MENU_ITEM_KIND, COREWEBVIEW2_CONTEXT_MENU_ITEM_KIND_SEPARATOR,
    };
    use webview2_com::{take_pwstr, ContextMenuRequestedEventHandler};
    use windows_core::{Interface, BOOL, PWSTR};

    pub unsafe fn quiet(controller: &ICoreWebView2Controller) -> windows_core::Result<()> {
        let core = controller.CoreWebView2()?;
        // While developing, F12 and reload are welcome.
        if !cfg!(debug_assertions) {
            core.Settings()?
                .cast::<ICoreWebView2Settings3>()?
                .SetAreBrowserAcceleratorKeysEnabled(false)?;
        }
        let mut token = 0;
        core.cast::<ICoreWebView2_11>()?.add_ContextMenuRequested(
            &ContextMenuRequestedEventHandler::create(Box::new(|_, args| {
                args.map_or(Ok(()), |args| unsafe { shorten(&args) })
            })),
            &mut token,
        )
    }

    unsafe fn shorten(args: &ICoreWebView2ContextMenuRequestedEventArgs) -> windows_core::Result<()> {
        let mut editable = BOOL::default();
        args.ContextMenuTarget()?.IsEditable(&mut editable)?;
        if !editable.as_bool() {
            return args.SetHandled(true);
        }
        let menu = args.MenuItems()?;
        let mut count = 0;
        menu.Count(&mut count)?;
        let mut entries = Vec::new();
        for i in 0..count {
            let item = menu.GetValueAtIndex(i)?;
            let mut kind = COREWEBVIEW2_CONTEXT_MENU_ITEM_KIND::default();
            item.Kind(&mut kind)?;
            let mut name = PWSTR::null();
            item.Name(&mut name)?;
            entries.push((take_pwstr(name), kind == COREWEBVIEW2_CONTEXT_MENU_ITEM_KIND_SEPARATOR));
        }
        let out = super::unwanted(&entries);
        for i in (0..count).rev().filter(|i| out[*i as usize]) {
            menu.RemoveValueAtIndex(i)?;
        }
        if out.iter().all(|gone| *gone) {
            args.SetHandled(true)?;
        }
        Ok(())
    }
}

#[cfg(test)]
mod tests {
    use super::unwanted;

    fn left(names: &[&str]) -> Vec<String> {
        let entries: Vec<(String, bool)> = names.iter().map(|n| (n.to_string(), *n == "-")).collect();
        let out = unwanted(&entries);
        names.iter().zip(out).filter(|(_, gone)| !gone).map(|(n, _)| n.to_string()).collect()
    }

    #[test]
    fn a_text_field_keeps_only_what_is_about_text() {
        assert_eq!(
            left(&["emoji", "-", "undo", "redo", "-", "cut", "copy", "paste", "pasteAndMatchStyle", "selectAll", "-", "webCapture", "-", "inspectElement"]),
            ["undo", "redo", "-", "cut", "copy", "paste", "pasteAndMatchStyle", "selectAll"]
        );
    }

    #[test]
    fn a_page_menu_would_be_left_empty() {
        assert!(left(&["back", "forward", "reload", "-", "saveAs", "print", "-", "share", "other"]).is_empty());
    }
}
