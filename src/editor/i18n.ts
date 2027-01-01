/* RPGAtlas — src/editor/i18n.ts
   The editor's one translator. Every text a person reads in the editor goes
   through t(): t("Save"), or t("Added {n} icons", { n }) when something is filled
   in. The English words are the key; the other languages are in src/words.

   A module of its own (not editor-state.ts) so that code which runs without a
   window, in the unit tests, can use it too.
   Copyright (C) 2026 RPGAtlas contributors — GPL-3.0-or-later (see LICENSE). */

import { createEditorI18n } from "../../js/editor/i18n.js";
import { speakWith } from "../shared/words";

const inPage = typeof window !== "undefined" && typeof document !== "undefined";

export const editorI18n = createEditorI18n(inPage
  ? { storage: window.localStorage, document, browserLocale: navigator.language }
  : {});

/** The words for `key` in the editor's language, with {placeholders} filled in. */
export const t: (key: unknown, values?: Record<string, unknown>) => string = editorI18n.t;

// Shared code (trait sentences, the project check) speaks the editor's language here.
speakWith((english, values) => t(english, values));

// What is printed on the keyboards of a country, where it is not the English word.
const CAPS: Record<string, Record<string, string>> = {
  es: { Shift: "Mayús", Del: "Supr", Delete: "Supr", PgUp: "RePág", PgDn: "AvPág", Home: "Inicio", Enter: "Intro" },
  fr: { Shift: "Maj", Del: "Suppr", Delete: "Suppr", PgUp: "Pg préc", PgDn: "Pg suiv", Home: "Origine", Enter: "Entrée" },
  de: { Ctrl: "Strg", Shift: "Umschalt", Del: "Entf", Delete: "Entf", PgUp: "Bild↑", PgDn: "Bild↓", Home: "Pos1", Enter: "Eingabe" },
  it: { Shift: "Maiusc", Del: "Canc", Delete: "Canc", PgUp: "Pag↑", PgDn: "Pag↓", Home: "Inizio", Enter: "Invio" },
};

/** "Ctrl+Shift+G" → "Strg+Umschalt+G": a key the way the keyboard names it. */
export const keyCaps = (keys: string): string => {
  const caps = CAPS[editorI18n.locale];
  return caps ? keys.replace(/[A-Za-z]+/g, (k) => (Object.hasOwn(caps, k) ? caps[k] : k)) : keys;
};
