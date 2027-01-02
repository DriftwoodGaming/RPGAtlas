/* RPGAtlas — src/engine/screen-cover.ts
   What event commands lay over the whole picture: the darkness of Fade-Out
   Screen, the black stripes of Cinema Bars, the words of Show Banner, and the
   small arrow of Wait for OK. They are plain elements between the map's picture
   and the windows, so they cover the map, its pictures and the on-screen display
   alike, and a message can still be read on a black screen. What the fade and
   the bars are at is world state (scenes/presentation-runtime.ts).
   GPL-3.0-or-later (see LICENSE). */

/* eslint-disable @typescript-eslint/no-explicit-any */

import { el } from "./util.js";
import { ctx } from "./state/engine-context.js";
import { G } from "./state/game-state.js";
import { defaultWorld } from "./state/default-world.js";
import { motionReduced } from "./state/player-options.js";
import { pushUI, removeUI } from "./ui-stack.js";

let fade: any = null, bars: any = null, banner: any = null;
let fadeMark = "", barsMark = "";
/** The banner on the screen: since which game tick, for how long, in which run of the game. */
let shown: { from: number; ticks: number; run: number } | null = null;

const BANNER_IN = 24, BANNER_OUT = 30;

function onStage(node: any, cls: string): any {
  if (node && node.isConnected) return node;
  const made = node || el("div", cls);
  ctx.stage.insertBefore(made, ctx.fader);
  return made;
}

/** Every drawn frame, whatever is on (render-glue.ts). Costs nothing while
 *  nothing covers the screen. */
export function updateScreenCover(): void {
  const map = ctx.scene === "map" || ctx.scene === "gameover";
  const dark = map ? defaultWorld.fade.level : 0;
  const mark = dark > 0 ? defaultWorld.fade.color + dark.toFixed(3) : "";
  if (mark !== fadeMark) {
    fadeMark = mark;
    if (mark) {
      fade = onStage(fade, "screen-fade");
      fade.style.background = defaultWorld.fade.color;
      fade.style.opacity = String(dark);
    } else if (fade) fade.remove();
  }
  const size = map ? defaultWorld.bars : 0;
  const next = size > 0 ? size.toFixed(3) : "";
  if (next !== barsMark) {
    barsMark = next;
    if (next) {
      if (!bars) { bars = el("div", "cinema-bars"); bars.append(el("div"), el("div")); }
      bars = onStage(bars, "");
      bars.style.setProperty("--in", next);
    } else if (bars) bars.remove();
  }
  if (shown) {
    const age = ctx.globalT - shown.from;
    if (age >= shown.ticks || shown.run !== (ctx.runEpoch || 0)) clearBanner();
    else {
      const calm = motionReduced();
      const t = Math.max(0, Math.min(1, age / BANNER_IN, (shown.ticks - age) / BANNER_OUT));
      banner.style.opacity = String(t);
      banner.style.setProperty("--spread", String(calm ? 1 : Math.min(1, age / BANNER_IN)));
      banner.style.display = ctx.scene === "map" ? "" : "none";
    }
  }
}

/** How much of the on-screen display is to be seen: 0 while an event hides it,
 *  and it makes way for the cinema bars. */
export function hudShare(): number {
  return G.hudHidden ? 0 : 1 - defaultWorld.bars;
}

/** Show Banner. Without a title it names the map. */
export function showBanner(o: { title?: string; sub?: string; at?: string; ticks: number }): void {
  if (typeof document === "undefined" || !ctx.stage) return;
  clearBanner();
  const title = String(o.title || "") || (ctx.map && ctx.map.name) || "";
  if (!title && !o.sub) return;
  banner = el("div", "place-banner at-" + (o.at === "top" || o.at === "bottom" ? o.at : "middle"));
  const words = el("div", "pb-words");
  if (title) words.appendChild(el("div", "pb-title", ctx.richText(title)));
  words.appendChild(el("div", "pb-line"));
  if (o.sub) words.appendChild(el("div", "pb-sub", ctx.richText(String(o.sub))));
  banner.appendChild(words);
  banner.style.opacity = "0";
  ctx.stage.insertBefore(banner, ctx.fader);
  shown = { from: ctx.globalT, ticks: Math.max(1, o.ticks), run: ctx.runEpoch || 0 };
}
export function clearBanner(): void {
  if (banner) banner.remove();
  banner = shown = null;
}

/** Wait for OK: until the player presses OK or Cancel, clicks or taps. */
export function waitForOk(): Promise<void> {
  return new Promise((resolve) => {
    if (typeof document === "undefined" || !ctx.uiLayer) return resolve();
    const win = el("div", "wait-ok", "<span>▼</span>");
    const ui: any = {
      el: win,
      onKey(k: string) { if (k === "ok" || k === "cancel") removeUI(ui); },
      onClose: resolve, // the key, a click, or the game going to the title screen
    };
    win.addEventListener("click", () => removeUI(ui));
    ctx.uiLayer.appendChild(win);
    pushUI(ui);
  });
}
