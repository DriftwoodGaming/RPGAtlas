/* RPGAtlas — src/engine/game-words.ts
   The language of a game: the one its maker chose in Database ▸ System ▸ General
   (`system.language`). A game without that choice is in English, as all were
   before it existed. The maker's own texts are never touched.
   Copyright (C) 2026 RPGAtlas contributors — GPL-3.0-or-later (see LICENSE). */

import { plainWords, speakWith } from "../shared/words.js";
import { GAME_TABLES } from "../words/game.js";
import { fill, languageOf, lookup, wordsIn } from "../words/table.js";
import { setPlayLanguage } from "./mp-i18n.js";

let now = "en";

/** Have the menus, battles and messages speak this game's language. */
export function speakLanguageOf(proj: { system?: { language?: string } } | null | undefined): void {
  const chosen = (proj && proj.system && proj.system.language) || "", language = languageOf(chosen);
  setPlayLanguage(chosen ? language : "");
  if (typeof document !== "undefined" && document.documentElement && chosen) document.documentElement.lang = language;
  if (language === now) return;
  now = language;
  if (language === "en") return speakWith(plainWords);
  const words = wordsIn(language, GAME_TABLES);
  speakWith((english, values) => fill(lookup(words, english), values));
}
