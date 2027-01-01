/* RPGAtlas — src/editor/built-in-lists.ts
   The ready-made lists the editor offers (weapon styles, screen effects, moods,
   the characters of map enemies and so on) live in shared code, in English. This
   puts their names and hints into the editor's language, once, before any window
   is built from them: main.ts imports it first. Only the page of the editor does
   this; a game has its own copy of the lists.

   Left alone on purpose: whatever a game stores. The headings of states and
   animations are written into the game, so they stay English in the data and are
   translated where they are shown.
   Copyright (C) 2026 RPGAtlas contributors — GPL-3.0-or-later (see LICENSE). */
/* eslint-disable @typescript-eslint/no-explicit-any */

import { RA } from "../shared/deps";
import { BAR_STYLES } from "../shared/bar-art";
import { MADE_OF, EFFECTS, EFFECT_GROUPS, MOTIONS } from "../shared/battle-effects";
import { CUT_EFFECTS } from "../shared/battle-transitions";
import { VALUE_LISTS } from "../shared/custom-values";
import { EDITOR_THEMES } from "../shared/editor-themes";
import { OFTEN } from "../shared/gear-parts";
import { FIGHT, FOE_ATTACKS, FOE_KINDS, IDLE, PACES, SPEEDS } from "../shared/map-foe";
import { MOODS } from "../shared/moods";
import { PLAY_SPEEDS, PLAY_WAYS } from "../shared/picture-play";
import { PROP_THEMES, SHELF_GROUPS } from "../shared/piece-library";
import { REF_LISTS } from "../shared/project-refs";
import { TEMPLATES } from "../shared/project-templates";
import { STATE_GROUPS, STATE_LOOKS } from "../shared/state-rules";
import { VITALS } from "../shared/ui-colors";
import { ARMOR_MOMENTS, WEAPON_MOMENTS } from "../shared/unleash";
import { WEAPON_AIMS } from "../shared/weapon-aim";
import { WEAPON_STYLES } from "../shared/weapon-moves";
import { GENERATOR_DEFINITIONS } from "./tools/name-generator-data";
import { editorI18n, t } from "./i18n";

/** What a person reads of an entry. `group` is not here: it is compared and stored. */
const WORDS = ["name", "label", "l", "hint", "about", "tip", "description", "chargedName", "typeLabel", "shortName"];

/** Every list, with each text replaced by what `word` makes of it. */
export function wordLists(word: (english: string) => string): void {
  const entries = (list: Iterable<any>): void => {
    for (const e of list) for (const k of WORDS) if (typeof e[k] === "string" && e[k]) e[k] = word(e[k]);
  };
  const pairs = (list: [string, string][]): void => { for (const p of list) p[1] = word(p[1]); };
  for (const list of [
    BAR_STYLES, CUT_EFFECTS, VALUE_LISTS, EDITOR_THEMES, OFTEN, FIGHT, FOE_ATTACKS, FOE_KINDS, IDLE, PACES, SPEEDS, MOODS,
    PLAY_SPEEDS, PLAY_WAYS, PROP_THEMES, SHELF_GROUPS, TEMPLATES, STATE_LOOKS, VITALS, ARMOR_MOMENTS, WEAPON_MOMENTS,
    WEAPON_AIMS, WEAPON_STYLES, GENERATOR_DEFINITIONS,
    RA.TRAIT_TYPES, RA.TRAIT_SPECIALS, RA.SYSTEM_SOUNDS, RA.INPUT_ACTIONS, RA.FONTS,
  ] as Iterable<any>[]) entries(list || []);
  entries(Object.values(REF_LISTS));
  entries(Object.values(EFFECTS));
  for (const d of GENERATOR_DEFINITIONS) entries(d.types);
  pairs(MADE_OF);
  pairs(MOTIONS);
}

/** The headings that stay English in a game's data and are translated on show. */
export const STORED_HEADINGS: string[] = [
  ...EFFECT_GROUPS, ...STATE_GROUPS, ...new Set(CUT_EFFECTS.map((e) => e.group)),
  ...new Set(GENERATOR_DEFINITIONS.map((d) => d.category as string)),
  "Your own", "Monsters", "Bosses", "Boss fights", "Groups", "Other",
];

if (editorI18n.locale !== "en") wordLists((english) => t(english));
