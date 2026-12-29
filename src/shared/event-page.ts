/* RPGAtlas — src/shared/event-page.ts
   Small questions about an event's current page, asked by the solo runtime, the
   online zone runtime and the editor. GPL-3.0-or-later (see LICENSE). */

/* eslint-disable @typescript-eslint/no-explicit-any */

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
 *  still hiding doesn't. */
export function blocksWay(rt: any): boolean {
  const page = rt && rt.page;
  if (rt && rt.combat && (rt.combat.dead || rt.combat.hidden)) return false;
  return !!page && page.priority === "same" && !page.through && !pageGone(rt.ev, page);
}

/** The picture (0, 1 or 2) a page holds while it stands still; null = the usual:
 *  people stand, objects such as flames keep moving. */
export function poseOf(page: any): number | null {
  const pose = page ? page.pose : null;
  return pose === 0 || pose === 1 || pose === 2 ? pose : null;
}
