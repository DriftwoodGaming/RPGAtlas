/* RPGAtlas — src/engine/scenes/victory-sums.ts
   What the victory screen counts, without a page: how full the EXP bar is on
   the way from the old total to the new one, and how long the count takes.
   GPL-3.0-or-later (see LICENSE). */

/** The EXP a level starts at. */
export type Floor = (level: number) => number;

/** A level and how far into it, as one number: 3.25 = level 3, a quarter full.
 *  Counting in these keeps the bar at one speed through short and long levels. */
export function levelPoint(level: number, exp: number, floor: Floor): number {
  const from = floor(level), need = floor(level + 1) - from;
  return level + (need > 0 ? Math.min(0.9999, Math.max(0, (exp - from) / need)) : 0);
}

/** The bar at one moment. */
export interface BarAt { level: number; full: number; left: number }
export function barAt(point: number, floor: Floor): BarAt {
  const level = Math.floor(point), full = point - level;
  const need = floor(level + 1) - floor(level);
  return { level, full, left: Math.max(1, Math.round(need * (1 - full))) };
}

/** Longer for more levels, but never a wait. */
export function countMs(from: number, to: number): number {
  return to > from ? Math.min(2600, 800 + (to - from) * 700) : 0;
}

/** Fast at first, then settling on the number. */
export const settle = (k: number): number => 1 - Math.pow(1 - Math.min(1, Math.max(0, k)), 2.4);

/** The same thing found twice is one line. */
export function tally<T extends { kind: string; id: number }>(loot: T[]): { kind: string; id: number; count: number }[] {
  const lines: { kind: string; id: number; count: number }[] = [];
  for (const { kind, id } of loot) {
    const line = lines.find((l) => l.kind === kind && l.id === id);
    if (line) line.count++;
    else lines.push({ kind, id, count: 1 });
  }
  return lines;
}
