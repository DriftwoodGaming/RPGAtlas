/* RPGAtlas — src/editor/theme.ts
   The editor's look: puts a color theme (src/shared/editor-themes.ts) on the page
   and offers them all under View ▸ Theme. A setting of this device, like the
   language. index.html puts the remembered shades on the page before the first
   picture appears, so a light theme never starts with a dark flash.
   GPL-3.0-or-later (see LICENSE). */

import { colorsOf, CUSTOM_THEME, cleanColors, EDITOR_THEMES, isLight, readChoice, themeTokens, type ThemeChoice, type ThemeColors } from "../shared/editor-themes";
import { h } from "./dom";
import { t } from "./editor-state";
import { modal } from "./modals";

export const THEME_KEY = "rpgatlas_editor_theme";
const stored = (): string | null => { try { return localStorage.getItem(THEME_KEY); } catch { return null; } };
let now: ThemeChoice = readChoice(stored());

export function applyTheme(choice: ThemeChoice = now) {
  now = choice;
  const root = document.documentElement, colors = colorsOf(choice);
  const vars = colors ? themeTokens(colors) : null;
  for (const name of [...root.style]) if (name.startsWith("--")) root.style.removeProperty(name);
  for (const [name, value] of Object.entries(vars || {})) root.style.setProperty(name, value);
  root.style.colorScheme = colors && isLight(colors.base) ? "light" : "";
  if (vars) root.dataset.theme = choice.id;
  else delete root.dataset.theme;
  try { localStorage.setItem(THEME_KEY, JSON.stringify({ ...choice, vars, light: !!colors && isLight(colors.base) })); } catch { /* this session only */ }
}

/** A tiny editor in the theme's own colors. */
function miniature(colors: ThemeColors) {
  const style = Object.entries(themeTokens(colors)).map(([name, value]) => name + ":" + value).join(";");
  return h("span", { class: "theme-mini", style, "aria-hidden": "true" },
    h("span", { class: "tm-bar" }, h("i", { class: "on" }), h("i"), h("i"), h("b")),
    h("span", { class: "tm-side" }, h("i"), h("i", { class: "on" }), h("i"), h("i")),
    h("span", { class: "tm-map" }),
    h("span", { class: "tm-side" }, h("i", { class: "mark" }), h("i"), h("i")));
}

const OWN: [keyof ThemeColors, string][] = [["base", t("Background")], ["text", t("Text")], ["accent", t("Buttons")], ["mark", t("Highlights")]];

export function openThemePicker() {
  const before = now;
  const cards = h("div", { class: "theme-cards", role: "group", "aria-label": t("Theme") });
  const own = h("div", { class: "theme-own" });
  /** The person's own colors; until they have any, the theme they are looking at. */
  const mine = () => cleanColors(now.colors || colorsOf(now) || EDITOR_THEMES[0]);
  const choose = (id: string) => {
    const colors = id === CUSTOM_THEME ? mine() : now.colors;
    applyTheme({ id, ...(colors ? { colors } : {}) });
    mark();
  };
  const card = (id: string, name: string, hint: string, colors: ThemeColors) =>
    h("button", { class: "theme-card", "data-theme-id": id, onclick: () => choose(id) },
      miniature(colors), h("b", null, name), h("span", { class: "dim" }, hint));
  const ownCard = () => card(CUSTOM_THEME, t("My Theme"), t("Pick your own colors"), mine());
  for (const q of EDITOR_THEMES) cards.append(card(q.id, q.name, q.hint, q));
  cards.append(ownCard());

  function mark() {
    for (const c of [...cards.children] as HTMLElement[]) {
      const on = c.dataset.themeId === now.id;
      c.classList.toggle("sel", on);
      c.setAttribute("aria-pressed", String(on));
    }
    const show = now.id === CUSTOM_THEME;
    if (show === !!own.childElementCount) return;
    own.replaceChildren(...(show ? [
      ...OWN.map(([key, label]) => h("label", { class: "fld" }, h("span", null, t(label)),
        h("input", { type: "color", value: mine()[key], "data-color": key, oninput(e: Event) {
          applyTheme({ id: CUSTOM_THEME, colors: { ...mine(), [key]: (e.target as HTMLInputElement).value } });
          cards.lastElementChild!.replaceWith(ownCard());
          mark();
        } }))),
      h("p", { class: "dim" }, t("All other shades follow from these. Text that would be hard to read is made clearer by itself. A bright background makes a light theme.")),
    ] : []));
    if (show) own.scrollIntoView({ block: "nearest" });
  }
  mark();
  modal({
    title: "Theme", wide: true, class: "theme-modal", dialogKeys: true,
    content: h("div", null, h("p", null, t("Click a theme to try it on. It changes only the editor, never your game.")), cards, own),
    buttons: [
      { label: "OK", primary: true },
      { label: "Cancel", onClick(close: () => void) { applyTheme(before); close(); } },
    ],
  });
}
