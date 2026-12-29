/* RPGAtlas — src/shared/bar-art.ts
   Pictures for the game's bars (health, magic, EXP, battle gauges). Each style
   is a small see-through drawing of light and shade that repeats along the
   bar, so one drawing works on every color. They are vector pictures, which
   stay sharp at any size. The author picks a style, or a picture of their own,
   in Database ▸ System ▸ Windows & fonts. No page access, so
   tests-unit/bar-art.test.ts can check it. GPL-3.0-or-later (see LICENSE). */

export interface BarStyle { key: string; name: string; fill: string; w?: number }

const W = 'fill="#fff"', K = 'fill="#000"';
const shade = (id: string, stops: [number, string, number][]) =>
  `<linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1">` +
  stops.map(([at, color, a]) => `<stop offset="${at}" stop-color="${color}" stop-opacity="${a}"/>`).join("") + "</linearGradient>";
/** Light from above, on every style. */
const ROUND = "<defs>" + shade("r", [[0, "#fff", 0.42], [0.3, "#fff", 0.1], [0.55, "#000", 0.02], [1, "#000", 0.42]]) + "</defs>";
const round = (w: number) => `<rect width="${w}" height="16" fill="url(#r)"/>`;

/** Drawn 16 high; `w` wide before it repeats (64 unless it says so). */
export const BAR_STYLES: BarStyle[] = [
  {
    key: "glass", name: "Polished glass",
    fill: "<defs>" + shade("g", [[0, "#fff", 0.62], [0.46, "#fff", 0.16], [0.47, "#000", 0], [0.75, "#000", 0.14], [1, "#000", 0.42]]) + "</defs>" +
      `<path d="M6 0h9L3 16h-9zM19 0h4L11 16H7zM70 0h9L67 16h-9z" ${W} opacity=".2"/><path d="M38 0h14L40 16H26z" ${W} opacity=".1"/>` +
      `<rect width="64" height="16" fill="url(#g)"/><rect y="1" width="64" height="1.4" ${W} opacity=".5"/><rect y="13.6" width="64" height="1" ${W} opacity=".2"/>`,
  },
  {
    key: "crystal", name: "Cut crystal",
    fill: ROUND + round(64) +
      `<path d="M0 0h12L6 9zM24 0h14l-6 7zM52 0h12L58 10z" ${W} opacity=".42"/><path d="M12 0h12l8 7-14 4L6 9zM38 0h14l6 10-13-2-13-1z" ${W} opacity=".16"/>` +
      `<path d="M6 9l12 2-4 5H0V6zM32 7l13 1-3 8H28zM58 10l6-4v10H54z" ${K} opacity=".3"/><path d="M18 11l14-4-4 9H14zM45 8l13 2-4 6H42z" ${K} opacity=".12"/>` +
      `<path d="M0 6l6 3 12 2 14-4 13 1 13 2 6-4M6 9l6-9M18 11L14 16M32 7l-8-7M32 7l6-7M45 8l-3 8M58 10l-6-10M32 7l-4 9M58 10l-4 6" fill="none" stroke="#fff" stroke-width=".7" opacity=".55"/>`,
  },
  {
    key: "potion", name: "Bubbling potion",
    fill: ROUND + `<path d="M0 5c8-4 14 3 24 0s14-4 22-1 12 3 18 1v11H0z" ${K} opacity=".16"/>` + round(64) +
      `<path d="M0 3c8-3 14 3 24 0s14-3 22 0 12 2 18 0" fill="none" stroke="#fff" stroke-width="1.6" opacity=".6"/>` +
      `<g ${W}><circle cx="9" cy="10" r="2.6" opacity=".3"/><circle cx="8.3" cy="9.2" r=".9" opacity=".9"/><circle cx="25" cy="12" r="1.5" opacity=".45"/><circle cx="35" cy="8.4" r="3.1" opacity=".26"/>` +
      `<circle cx="34" cy="7.4" r="1" opacity=".9"/><circle cx="48" cy="12.2" r="2" opacity=".34"/><circle cx="47.4" cy="11.6" r=".7" opacity=".9"/><circle cx="58" cy="8.6" r="1.3" opacity=".5"/></g>`,
  },
  {
    key: "scales", name: "Dragon scales", w: 24,
    fill: ROUND + round(24) +
      `<g fill="none" stroke="#000" stroke-width="1.1" opacity=".5"><path d="M0 1a6 6 0 0 0 12 0 6 6 0 0 0 12 0M-6 7a6 6 0 0 0 12 0 6 6 0 0 0 12 0 6 6 0 0 0 12 0M0 13a6 6 0 0 0 12 0 6 6 0 0 0 12 0"/></g>` +
      `<g fill="none" stroke="#fff" stroke-width="1" opacity=".5"><path d="M2 3a5 5 0 0 0 4 3M14 3a5 5 0 0 0 4 3M-4 9a5 5 0 0 0 4 3M8 9a5 5 0 0 0 4 3M20 9a5 5 0 0 0 4 3"/></g>`,
  },
  {
    key: "stones", name: "Row of gems", w: 16,
    fill: "<defs>" + shade("s", [[0, "#fff", 0.6], [0.45, "#fff", 0.08], [0.6, "#000", 0.06], [1, "#000", 0.45]]) + "</defs>" +
      `<rect width="16" height="16" fill="url(#s)"/><path d="M0 0h16v16H0zM2.6 1.6L1.2 3v10l1.4 1.4h10.8l1.4-1.4V3l-1.4-1.4z" fill-rule="evenodd" ${K} opacity=".5"/>` +
      `<path d="M3.4 3h9.2l-2 2.6H5.4z" ${W} opacity=".55"/><path d="M3 12.8l2.2-2.4h5.6l2.2 2.4z" ${K} opacity=".22"/>`,
  },
  {
    key: "ribbon", name: "Twisted ribbon", w: 16,
    fill: ROUND + `<path d="M8 0h8L8 16H0z" ${W} opacity=".3"/><path d="M8 0h1.4l-8 16H0zM16 0h1.4l-8 16H8z" ${K} opacity=".28"/>` + round(16),
  },
  { key: "plain", name: "Plain color", fill: "" },
];
export const DEFAULT_BAR_STYLE = "glass";

export const barStyle = (key: unknown): BarStyle =>
  BAR_STYLES.find((s) => s.key === key) || BAR_STYLES.find((s) => s.key === DEFAULT_BAR_STYLE)!;

const picture = (w: number, body: string): string =>
  `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="${w * 4}" height="64" viewBox="0 0 ${w} 16">${body}</svg>`)}")`;

/** What lies over the bar's color, as a CSS image. */
export function barFill(key: unknown): string {
  const s = barStyle(key);
  return s.fill ? picture(s.w || 64, s.fill) : "none";
}

/** The empty part: dark, scratched, deeper at the top. */
const TRACK = picture(48, "<defs>" + shade("t", [[0, "#000", 0.6], [0.35, "#000", 0.12], [1, "#fff", 0.12]]) + "</defs>" +
  `<rect width="48" height="16" fill="url(#t)"/><path d="M4 16L16 0M12 16L24 0M20 16L32 0M28 16L40 0M36 16L48 0M44 16L56 0M-4 16L8 0" stroke="#fff" stroke-width=".8" opacity=".07"/>`);

/** Put a game's bar pictures on a stage for css/play.css. `own` is the address
 *  of the author's own picture, which takes the place of the style. */
export function setBarArt(stage: HTMLElement, key: unknown, own?: string | null): void {
  const plain = !own && barStyle(key).key === "plain";
  stage.style.setProperty("--bar-fill", own ? `url("${own.replace(/["\\\n]/g, encodeURIComponent)}")` : barFill(key));
  stage.style.setProperty("--bar-track", plain ? "none" : TRACK);
  stage.classList.toggle("own-bars", !!own);
  stage.classList.toggle("plain-bars", plain);
}
