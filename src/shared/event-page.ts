/* RPGAtlas — src/shared/event-page.ts
   Small questions about an event's current page, asked by the solo runtime, the
   online zone runtime and the editor. GPL-3.0-or-later (see LICENSE). */

/* eslint-disable @typescript-eslint/no-explicit-any */

import { playBlocks } from "./picture-play.js";

/** Has the event gone? A later page with no picture, no commands and no fight is
 *  how authors make a caught chicken or a used-up treasure disappear. (An event
 *  whose only page is empty is an invisible wall, and stays one.) */
export function pageGone(ev: any, page: any): boolean {
  return !!(ev && page && Array.isArray(ev.pages) && ev.pages.indexOf(page) > 0 &&
    !page.charset && !(page.commands && page.commands.length) && !(page.combat && page.combat.enabled));
}

/** Does this page have commands that this trigger starts? The commands of an enemy on
 *  the map may be meant for the moment it is beaten: then talking to it or bumping into
 *  it starts nothing. */
export const startsBy = (page: any, trigger: string): boolean =>
  !!page && page.trigger === trigger && !!(page.commands && page.commands.length) && !(page.combat && page.combat.enabled && page.combat.runs);

/** Does this running event ({ ev, page }) stand in the way? An enemy that is falling or
 *  still hiding doesn't. A gate does until it has opened. */
export function blocksWay(rt: any): boolean {
  const page = rt && rt.page;
  if (rt && rt.combat && (rt.combat.dead || rt.combat.hidden)) return false;
  const plays = page && page.priority === "same" && !pageGone(rt.ev, page) ? playBlocks(rt) : null;
  if (plays !== null) return plays;
  return !!page && page.priority === "same" && !page.through && !pageGone(rt.ev, page);
}

/** The picture (0, 1 or 2) a page holds while it stands still; null = none, it keeps
 *  moving, or stands if it is a person. `look` is its picture (Assets.charsets): doors,
 *  levers and gates rest on a picture of their own (`still`) unless the page says "move". */
export function poseOf(page: any, look?: { still?: number } | null): number | null {
  const pose = page ? page.pose : null;
  if (pose === 0 || pose === 1 || pose === 2) return pose;
  return pose !== "move" && look && look.still != null ? look.still : null;
}
/** The picture the editor shows for a page: as the game does when the map opens. */
export function shownPose(page: any, look?: { still?: number } | null): number {
  if (page && page.play === "open" && (page.pose == null || page.pose === "")) return 2;
  return poseOf(page, look) ?? 1;
}
