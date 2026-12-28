/* RPGAtlas — src/engine/scenes/battle-bars.ts
   Health bars in battle: the small one over every enemy, the wide one of a boss
   and the ones in the target list. The loss shows twice: the bar drops at once
   and a pale part behind it follows, so a big hit looks big. How full a bar is
   and when it shows is free of page access (tests-unit/battle-bars.test.ts).
   GPL-3.0-or-later (see LICENSE). */

/* eslint-disable @typescript-eslint/no-explicit-any */

/** When enemies show their health: always, once they lost some, or never. */
export type BarMode = "always" | "hurt" | "never";
export const barMode = (setting: unknown): BarMode =>
  setting === "hurt" || setting === "never" ? setting : "always";

/** How full a bar is, in percent. Whoever still stands shows at least a sliver,
 *  and whoever lost anything is never quite full. */
export function barFill(hp: number, full: number): number {
  if (!(hp > 0)) return 0;
  if (hp >= full) return 100;
  return Math.min(99, Math.max(3, Math.round((hp / Math.max(1, full)) * 100)));
}

/** Plenty, half gone, or nearly down. */
export const barTone = (fill: number): "" | "mid" | "low" => (fill <= 25 ? "low" : fill <= 50 ? "mid" : "");

/** The HP bar of a hero in the party strip takes the same colors as an enemy's.
 *  (With Colorblind Assist it keeps its one color: the length says enough.) */
export function heroBarColor(hp: number, full: number, usual: string, assist: boolean): string {
  const tone = assist ? "" : barTone(barFill(hp, full));
  return tone === "low" ? "#e2523f" : tone === "mid" ? "#e6b93c" : usual;
}

/** The most health to measure an enemy's bar by: what they came with (or were
 *  healed up to), or less while something lowers their limit. */
export function barFull(en: any, limit: number): number {
  en.peak = Math.max(Number(en.peak) || 0, en.hp);
  return Math.max(1, Math.min(en.peak, Math.max(en.hp, limit)));
}

/** A bar for a line of text, such as the target list. */
export function barHtml(hp: number, full: number): string {
  const fill = barFill(hp, full);
  return '<span class="foe-hp ' + barTone(fill) + '" style="--hp:' + fill + '%"><i class="foe-lag"></i><i class="foe-fill"></i></span>';
}

/** Move a bar to a new value. Does nothing when it is already there. */
export function setBar(bar: any, hp: number, full: number): void {
  const fill = barFill(hp, full), tone = barTone(fill);
  if (bar._fill === fill) return;
  bar._fill = fill;
  bar.style.setProperty("--hp", fill + "%");
  bar.classList.toggle("mid", tone === "mid");
  bar.classList.toggle("low", tone === "low");
}
