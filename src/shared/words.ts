/* RPGAtlas — src/shared/words.ts
   How shared code says something to a person. The editor and the game both use
   these modules, each in a language of its own: the editor in the language chosen
   in Help, the game in the language its maker chose. Each tells speakWith() once
   how it translates; until then (tests, the play server) the English words stand.
   GPL-3.0-or-later (see LICENSE). */

export type Say = (english: string, values?: Record<string, unknown>) => string;

/** English, with {placeholders} filled in. */
export const plainWords: Say = (english, values) =>
  values ? english.replace(/\{(\w+)\}/g, (whole, name) => (name in values ? String(values[name]) : whole)) : english;

let speaker: Say = plainWords;
export function speakWith(fn: Say): void { speaker = fn; }

/** say("Takes {n}% less damage", { n: 20 }) in the language of whoever reads it. */
export const say: Say = (english, values) => speaker(english, values);
