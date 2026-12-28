/* RPGAtlas — src/shared/float-lanes.ts
   Keeps the words and numbers that rise from one fighter apart: "DEFEATED" goes
   above the damage that did it, instead of on top of it. Page-free, so
   tests-unit/float-lanes.test.ts can check it. GPL-3.0-or-later (see LICENSE). */

/** How long a text stays, and how high it has risen at each share of that time. */
export const FLOAT_MS = 1150;
export const FLOAT_RISE: ReadonlyArray<readonly [at: number, up: number]> = [[0, 0], [0.09, 12], [0.62, 28], [1, 48]];

/** Pixels risen at `t` (0 to 1). */
export function riseAt(t: number): number {
  const k = Math.min(1, Math.max(0, t));
  for (let i = 1; i < FLOAT_RISE.length; i++) {
    const [a, from] = FLOAT_RISE[i - 1], [b, to] = FLOAT_RISE[i];
    if (k <= b) return from + ((to - from) * (k - a)) / (b - a);
  }
  return FLOAT_RISE[FLOAT_RISE.length - 1][1];
}

/** A text that is still showing: how far above its usual place it started, how
 *  tall it is, and how much of its time is over (0 to 1). */
export interface FloatText { lift: number; tall: number; age: number }

/** The distances between two texts for as long as both of them show. */
function gaps(old: FloatText, lift: number): number[] {
  const out: number[] = [], left = 1 - old.age;
  for (let i = 0; i <= 24; i++) {
    const t = (left * i) / 24;
    out.push(lift + riseAt(t) - (old.lift + riseAt(t + old.age)));
  }
  return out;
}

/** How far above the usual place a new text must start so that it never touches
 *  the ones still showing: as low as there is room. */
export function liftFor(showing: FloatText[], tall: number): number {
  const need = (o: FloatText) => (o.tall + tall) / 2;
  const free = (lift: number) => showing.every((o) => gaps(o, lift).every((g) => Math.abs(g) >= need(o) - 0.01));
  // Just above each of them, however fast it is still rising.
  const spots = showing.map((o) => need(o) - Math.min(...gaps(o, 0)));
  return [0, ...spots.sort((a, b) => a - b)].find((lift) => lift >= 0 && free(lift)) ?? 0;
}
