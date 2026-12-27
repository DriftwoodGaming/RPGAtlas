/* RPGAtlas — src/platform/browser-ui.ts
   The desktop app draws its windows with a browser engine, which brings a
   browser's menu (Back, Refresh, Save as, Print) and keys (Ctrl+R, Ctrl+P, F5)
   along. In a program they are only traps: one wrong key would reload the editor.

   This is the page's half: it cancels the browser's own answer and nothing else,
   so the editor's Ctrl+P, F5 and right-click menus work as before. The window's
   half is src-tauri/src/browser_ui.rs, which also shortens the menu of text
   fields to Cut, Copy and Paste.
   Copyright (C) 2026 RPGAtlas contributors — GPL-3.0-or-later (see LICENSE). */

const CTRL = new Set(["r", "p", "f", "g", "j", "u", "o", "h", "s"]);
const PLAIN = new Set(["F3", "F5", "F7"]);
const TYPED = new Set(["text", "search", "number", "email", "url", "tel", "password", ""]);

/** Would the browser do something of its own with this key? */
export function isBrowserKey(e: { key: string; ctrlKey: boolean; metaKey: boolean; altKey: boolean }): boolean {
  if (e.ctrlKey || e.metaKey) return CTRL.has(e.key.toLowerCase()) || PLAIN.has(e.key);
  if (e.altKey) return e.key === "ArrowLeft" || e.key === "ArrowRight";
  return PLAIN.has(e.key);
}

/** A place to type in, where Cut, Copy and Paste belong. */
export function isTextField(at: EventTarget | null): boolean {
  const el = at instanceof Element ? at.closest("input, textarea, [contenteditable=''], [contenteditable=true]") : null;
  return !!el && !(el instanceof HTMLInputElement && !TYPED.has(el.getAttribute("type") || ""));
}

export function blockBrowserMenu(): void {
  // Last of all listeners: whoever has a menu of their own has opened it by now.
  window.addEventListener("contextmenu", (e) => { if (!isTextField(e.target)) e.preventDefault(); });
}
export function blockBrowserKeys(): void {
  window.addEventListener("keydown", (e) => { if (isBrowserKey(e)) e.preventDefault(); }, true);
  // The side buttons of a mouse go back and forward.
  for (const type of ["mousedown", "mouseup"] as const) {
    window.addEventListener(type, (e) => { if (e.button === 3 || e.button === 4) e.preventDefault(); }, true);
  }
}
