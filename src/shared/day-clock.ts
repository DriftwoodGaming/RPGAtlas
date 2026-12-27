/* RPGAtlas — src/shared/day-clock.ts
   The game's clock. An author chooses how many real minutes a full day lasts
   (Database ▸ System ▸ Map systems); 0 keeps the classic clock, which stands
   still until a map, a command or a script moves it. A map with its own hour
   ("In the game: 20:00") keeps that hour while the party is there.
   GPL-3.0-or-later (see LICENSE). */

/* eslint-disable @typescript-eslint/no-explicit-any */

const TICKS_PER_MINUTE = 60 * 60;

/** Any number as an hour from 0 up to (not including) 24. */
export function hourOf(value: unknown): number {
  return (((Number(value) || 0) % 24) + 24) % 24;
}

/** The hour a new game starts at (noon unless the author chose another). */
export function startHour(system: any): number {
  const hour = system ? system.startHour : null;
  return hour == null || hour === "" || !Number.isFinite(Number(hour)) ? 12 : hourOf(hour);
}

/** Does this map keep an hour of its own? */
export function hasOwnHour(map: any): boolean {
  const hour = map && map.hd2d ? map.hd2d.timeOfDay : null;
  return hour != null && hour !== "";
}

/** How many hours one game tick adds on this map; 0 while time stands still. */
export function clockStep(system: any, map: any): number {
  const minutes = Number(system && system.dayLength) || 0;
  return minutes > 0 && !hasOwnHour(map) ? 24 / (minutes * TICKS_PER_MINUTE) : 0;
}
