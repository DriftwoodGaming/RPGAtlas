/* RPGAtlas — src/words/editor.js
   All the words the editor can show: its own, by the part of the editor they
   are in, and those it shares with the games. How a line is written: table.js.
   Copyright (C) 2026 RPGAtlas contributors — GPL-3.0-or-later (see LICENSE). */

import { MENU_WORDS } from "./editor-menus.js";
import { MAP_WORDS } from "./editor-map.js";
import { DATABASE_WORDS } from "./editor-database.js";
import { EVENT_WORDS } from "./editor-events.js";
import { TOOL_WORDS } from "./editor-tools.js";
import { LIST_WORDS } from "./editor-lists.js";
import { SHARED_WORDS } from "./shared.js";

export const EDITOR_TABLES = [MENU_WORDS, MAP_WORDS, DATABASE_WORDS, EVENT_WORDS, TOOL_WORDS, LIST_WORDS, SHARED_WORDS];
