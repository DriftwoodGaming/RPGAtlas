/* RPGAtlas — src/shared/level-traits.ts
   A trait of a hero or a class can start at a level: `level: 10` counts from level
   10 on, and one without a level always counts. Everything that asks "which traits
   does this hero have right now" goes through traitsAt. Free of page access, so the
   server and tests-unit/level-traits.test.ts can use it.
   GPL-3.0-or-later (see LICENSE). */

/* eslint-disable @typescript-eslint/no-explicit-any */

/** The level a trait starts at; 1 = from the beginning. */
export function traitLevel(t: any): number {
  return Math.max(1, Math.floor(Number(t && t.level) || 1));
}

/** The traits that count at `level`. The very same list when that is all of them,
 *  because stats are worked out many times a second. */
export function traitsAt(rows: any[] | undefined, level: any): any[] {
  if (!rows || !rows.length) return [];
  const lv = Math.max(1, Number(level) || 1);
  return rows.every((t) => traitLevel(t) <= lv) ? rows : rows.filter((t) => traitLevel(t) <= lv);
}

/** The traits that start after level `from`, up to and including `to`, lowest first. */
export function traitsBetween(rows: any[] | undefined, from: number, to = Infinity): any[] {
  return (rows || [])
    .filter((t) => t && traitLevel(t) > from && traitLevel(t) <= to)
    .sort((a, b) => traitLevel(a) - traitLevel(b));
}
