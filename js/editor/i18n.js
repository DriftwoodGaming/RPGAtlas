/* RPGAtlas - editor/i18n.js
   The language of the editor: which one is chosen, and the translator that uses
   it. The words themselves are in src/words/, one line for each text.
   Still English on purpose: the tutorials, Quick Help, the patch notes, the
   Console, and the names of ready-made content (tiles, icons, skills, monsters),
   because those names are copied into a game. */

import { LANGUAGES, fill, languageOf, lookup, wordsIn } from "../../src/words/table.js";
import { EDITOR_TABLES } from "../../src/words/editor.js";

export const EDITOR_LOCALE_STORAGE_KEY = "rpgatlas_editor_locale";

export const normalizeEditorLocale = languageOf;

export function createEditorI18n(options = {}) {
  const storage = options.storage || null;
  const documentRef = options.document || null;
  let storedLocale = "";
  try {
    storedLocale = storage ? storage.getItem(EDITOR_LOCALE_STORAGE_KEY) : "";
  } catch {
    storedLocale = "";
  }
  let locale = languageOf(storedLocale || options.browserLocale || "en");
  let words = wordsIn(locale, EDITOR_TABLES);

  const t = (key, values) => fill(lookup(words, String(key == null ? "" : key)), values);

  function applyDocumentLanguage() {
    if (documentRef && documentRef.documentElement) documentRef.documentElement.lang = locale;
  }

  function setLocale(nextLocale) {
    locale = languageOf(nextLocale);
    words = wordsIn(locale, EDITOR_TABLES);
    try {
      if (storage) storage.setItem(EDITOR_LOCALE_STORAGE_KEY, locale);
    } catch {
      // Language switching still works when browser storage is unavailable.
    }
    applyDocumentLanguage();
    return locale;
  }

  function localizeStatic(root = documentRef) {
    if (!root || !root.querySelectorAll) return;
    root.querySelectorAll("[data-i18n]").forEach((element) => {
      element.textContent = t(element.getAttribute("data-i18n"));
    });
    root.querySelectorAll("[data-i18n-title]").forEach((element) => {
      element.title = t(element.getAttribute("data-i18n-title"));
    });
  }

  applyDocumentLanguage();
  return {
    get locale() { return locale; },
    locales: () => [["en", "English"], ...Object.entries(LANGUAGES)].map(([id, label]) => ({ id, label })),
    localizeStatic,
    setLocale,
    t,
  };
}
