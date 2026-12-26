/* RPGAtlas — src/shared/show-text.ts
   What a brand-new Show Text command looks like, in one place: the command
   list, the quick events and the map generators all start from it. New messages
   shrink to fit their words; a command without the two options (every message
   made before they existed) keeps the classic full-size window.
   GPL-3.0-or-later (see LICENSE). */

export const NEW_TEXT = { t: "text", shrinkWidth: true, shrinkHeight: true } as const;
