/* RPGAtlas — src/engine/hud-layout.ts
   Where the quest log goes, as plain numbers and CSS values: its spot on the
   map and its spot while the main menu is open. No page access, so
   tests-unit/hud-layout.test.ts can check it. GPL-3.0-or-later (see LICENSE). */

export interface Box { x: number; y: number; w: number; h: number }

/** Space kept between the quest log and the screen edge or a window. */
const EDGE = 14;
const GAP = 10;

export function boxesOverlap(a: Box, b: Box): boolean {
  return a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
}

/** CSS for the quest log on the map. `widget` is its designed rectangle and
 *  `others` the rectangles of the other visible widgets, all in percent. The
 *  box shrinks to its text and keeps hold of the corner it was designed in. It
 *  may grow past its designed height, up to the next widget or the edge. */
export function trackerBox(widget: Box, others: Box[]): Record<string, string> {
  const right = widget.x + widget.w / 2 > 50;
  const bottom = widget.y + widget.h / 2 > 50;
  const beside = others.filter((o) => o.x < widget.x + widget.w && widget.x < o.x + o.w);
  const room = bottom
    ? widget.y + widget.h - Math.max(2, ...beside.filter((o) => o.y + o.h <= widget.y).map((o) => o.y + o.h + 2))
    : Math.min(98, ...beside.filter((o) => o.y >= widget.y + widget.h).map((o) => o.y - 2)) - widget.y;
  return {
    left: right ? "auto" : widget.x + "%",
    right: right ? Math.max(0, 100 - widget.x - widget.w) + "%" : "auto",
    top: bottom ? "auto" : widget.y + "%",
    bottom: bottom ? Math.max(0, 100 - widget.y - widget.h) + "%" : "auto",
    width: "auto",
    height: "auto",
    maxWidth: widget.w + "%",
    maxHeight: Math.max(widget.h, room) + "%",
  };
}

/** CSS for the quest log while the main menu is open: the bottom right corner,
 *  under the menu. A list too tall for that space goes beside the menu. All
 *  sizes are stage pixels; `area` is the part of the stage windows may use. */
export function dockTracker(
  area: Box,
  stage: { w: number; h: number },
  menu: Box | null,
  wanted: number,
): Record<string, string> {
  const below = menu ? area.y + area.h - EDGE - (menu.y + menu.h + GAP) : area.h - EDGE * 2;
  const fits = wanted <= below;
  const right = stage.w - (area.x + area.w) + EDGE;
  return {
    left: "auto",
    top: "auto",
    right: (fits || !menu ? right : stage.w - menu.x + GAP) + "px",
    bottom: stage.h - (area.y + area.h) + EDGE + "px",
    maxHeight: (fits ? below : area.h - EDGE * 2) + "px",
  };
}

/** CSS for a quest log no wider than the main menu, in the space under it. */
export function underMenu(area: Box, stage: { w: number; h: number }, menu: Box): Record<string, string> {
  return {
    left: "auto",
    top: "auto",
    right: stage.w - (menu.x + menu.w) + "px",
    bottom: stage.h - (area.y + area.h) + EDGE + "px",
    maxWidth: menu.w + "px",
    maxHeight: Math.max(0, area.y + area.h - EDGE - (menu.y + menu.h + GAP)) + "px",
  };
}
