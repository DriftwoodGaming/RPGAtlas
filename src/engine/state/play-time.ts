/* RPGAtlas — src/engine/state/play-time.ts
   How long this game has been played, in seconds. The loop adds the time that
   really passed on screen (a minimized game does not count), New Game starts
   from zero, and saves carry it. GPL-3.0-or-later (see LICENSE). */

let seconds = 0;

export function setPlayTime(value: unknown): void {
  seconds = Math.max(0, Number(value) || 0);
}
export function addPlayTime(ms: number): void {
  if (ms > 0) seconds += ms / 1000;
}
export function playTime(): number {
  return Math.floor(seconds);
}
/** "0:07" for seven minutes, "12:40" for twelve hours and forty. */
export function playTimeText(value: unknown): string {
  const minutes = Math.floor(Math.max(0, Number(value) || 0) / 60);
  return Math.floor(minutes / 60) + ":" + String(minutes % 60).padStart(2, "0");
}
