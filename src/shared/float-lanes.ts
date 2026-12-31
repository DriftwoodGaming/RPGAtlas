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

// ---- lines over people on the map ----
/** How far, in tiles, a line on the map rises while it shows. */
export const LINE_RISE = 0.55;
/** A line over somebody on the map. Places and sizes in tiles, times in ticks: `x` its
 *  middle, `y` the height it starts at (more = higher), `from` when it appears, `rise`
 *  how far it rises if not LINE_RISE. */
export interface MapLine { x: number; y: number; wide: number; tall: number; from: number; life: number; rise?: number }
/** How tall a row of ground and a tile straight up look, in tiles, to a camera that looks
 *  down on a map at `tilt` degrees. A map drawn flat shows both in full, and so does a
 *  picture that faces the screen. */
export function slant(tilt: number | null, faces = false): { row: number; up: number } {
  if (tilt == null) return { row: 1, up: 1 };
  const pitch = (tilt * Math.PI) / 180;
  return { row: Math.sin(pitch), up: faces ? 1 : Math.cos(pitch) };
}

const heightAt = (l: MapLine, tick: number): number => l.y + ((l.rise ?? LINE_RISE) * (tick - l.from)) / l.life;
/** The smallest and the largest distance of `a` above `b` while both show, or null. */
function between(a: MapLine, b: MapLine): [number, number] | null {
  const from = Math.max(a.from, b.from), to = Math.min(a.from + a.life, b.from + b.life);
  if (from >= to || Math.abs(a.x - b.x) >= (a.wide + b.wide) / 2) return null;
  const one = heightAt(a, from) - heightAt(b, from), two = heightAt(a, to) - heightAt(b, to);
  return [Math.min(one, two), Math.max(one, two)];
}
/** How much higher `line` must start so that it never covers one of the others, also when
 *  they belong to somebody else who stands near. Too crowded (more than `most`): 0. */
export function lineLift(others: MapLine[], line: MapLine, most = 3): number {
  const need = (o: MapLine) => (o.tall + line.tall) / 2;
  const free = (lift: number) => others.every((o) => {
    const gap = between({ ...line, y: line.y + lift }, o);
    return !gap || gap[0] >= need(o) - 0.001 || gap[1] <= 0.001 - need(o);
  });
  const spots = others.map((o) => { const gap = between(line, o); return gap ? need(o) - gap[0] : 0; });
  return [0, ...spots.filter((s) => s > 0 && s <= most).sort((a, b) => a - b)].find(free) || 0;
}
