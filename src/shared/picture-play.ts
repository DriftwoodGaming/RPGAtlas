/* RPGAtlas — src/shared/picture-play.ts
   Pictures of events that play ONCE: a lever is pulled, a door or a gate opens and stays
   open, thorns wither and are gone. A page says so with `play` (it happens when the event
   turns to that page while somebody watches; on arriving at a map everything already stands
   as it was left), or the command Open or Close Picture does it at any moment. Used by the
   game, by the online zone and by the editor. GPL-3.0-or-later (see LICENSE). */

/* eslint-disable @typescript-eslint/no-explicit-any */

export type PlayWay = "open" | "openGone" | "close" | "fade";
export const PLAY_WAYS: readonly { id: PlayWay; label: string }[] = [
  { id: "open", label: "Open once, then stay open" },
  { id: "openGone", label: "Open once, then disappear" },
  { id: "close", label: "Close once, then stay shut" },
  { id: "fade", label: "Fade away" },
];
export const PLAY_SPEEDS: readonly { v: number; l: string }[] = [
  { v: 20, l: "Quick" }, { v: 45, l: "Normal" }, { v: 90, l: "Slow" }, { v: 150, l: "Very slow" },
];
export const PLAY_TICKS = 45;

export interface Playing { way: PlayWay; t: number; ticks: number }

const wayOf = (way: unknown): PlayWay | null => (PLAY_WAYS.some((w) => w.id === way) ? (way as PlayWay) : null);
export const playTicks = (ticks: unknown): number => Math.max(1, Math.min(600, Math.round(Number(ticks) || PLAY_TICKS)));
export const playDone = (p: Playing): boolean => p.t >= p.ticks;

/** What a page plays. `watched` = the event turned to it just now; otherwise it already has. */
export function playOfPage(page: any, watched: boolean): Playing | null {
  const way = wayOf(page && page.play);
  if (!way) return null;
  const ticks = playTicks(page.playTicks);
  return { way, t: watched ? 0 : ticks, ticks };
}
/** What the command plays. */
export const playOf = (way: unknown, ticks: unknown): Playing => ({ way: wayOf(way) || "open", t: 0, ticks: playTicks(ticks) });

export function tickPlay(rt: any): void {
  const p: Playing | null = rt.play;
  if (p && p.t < p.ticks) p.t++;
}

/** Is there nothing left to see of it? */
export const playedAway = (rt: any): boolean => !!rt.play && playDone(rt.play) && (rt.play.way === "openGone" || rt.play.way === "fade");

/** Does it stand in the way because of what it plays? null = as its page says. */
export function playBlocks(rt: any): boolean | null {
  const p: Playing | null = rt.play;
  if (!p || p.way === "close") return null;
  return playDone(p) ? (p.way === "open" ? null : false) : true;
}

/** Pictures 0 to 2. Built-in doors, levers and gates are painted at every step in between
 *  (`smooth`); a sheet has just its three pictures. `still` is the picture it rests on. */
export function playedPicture(p: Playing, look: { still?: number; smooth?: boolean } | null | undefined): number | null {
  if (p.way === "fade") return null;
  const done = Math.min(1, p.t / p.ticks), k = p.way === "close" ? 1 - done : done;
  const rest = (look && look.still) || 0;
  if (look && look.smooth) {
    // Slow to start and slow to end, like something heavy.
    const eased = k * k * (3 - 2 * k);
    return rest + Math.round(eased * (2 - rest) * 8) / 8;
  }
  return Math.min(2, Math.floor(k * 3));
}
/** How much of it is still to be seen, 0 to 1. */
export function playAlpha(rt: any): number {
  const p: Playing | null = rt.play;
  if (!p) return 1;
  const k = Math.min(1, p.t / p.ticks);
  if (p.way === "fade") return 1 - k;
  return p.way === "openGone" ? Math.min(1, (1 - k) * 6) : 1; // the last bit melts away
}
