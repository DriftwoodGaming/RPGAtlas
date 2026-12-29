/* RPGAtlas — src/shared/stage-style.ts
   The System tab's screen settings, put on a #stage element: its size, the UI
   area, the fonts and the window colours that css/play.css reads. The game uses
   it at boot and the editor's Show Text preview uses it on a small stage of its
   own, so both show the same windows. GPL-3.0-or-later (see LICENSE). */
/* eslint-disable @typescript-eslint/no-explicit-any */

import { RA } from "./deps.js";
import { resolvePlaybackSheet } from "./asset-library.js";
import { setBarArt } from "./bar-art.js";
import { setUiColors } from "./ui-colors.js";

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

/** Size a stage and centre its UI area. `width` is for a game shown wider than
 *  its own size (shared/screen-fit.ts "wide"). */
export function sizeStage(stage: HTMLElement, uiLayer: HTMLElement, s: any, width?: number): { width: number; height: number } {
  width = width || clamp(Math.floor(Number(s.screenWidth) || 816), 384, 3840);
  const height = clamp(Math.floor(Number(s.screenHeight) || 624), 288, 2160);
  stage.style.width = width + "px";
  stage.style.height = height + "px";
  const uw = clamp(Math.floor(Number(s.uiWidth) || 0), 0, width);
  const uh = clamp(Math.floor(Number(s.uiHeight) || 0), 0, height);
  if (uw > 0 || uh > 0) {
    const w = uw || width, h = uh || height;
    uiLayer.style.inset = "auto";
    uiLayer.style.left = Math.floor((width - w) / 2) + "px";
    uiLayer.style.top = Math.floor((height - h) / 2) + "px";
    uiLayer.style.width = w + "px";
    uiLayer.style.height = h + "px";
  }
  return { width, height };
}

export function styleStage(stage: HTMLElement, uiLayer: HTMLElement, s: any): { width: number; height: number } {
  const { width, height } = sizeStage(stage, uiLayer, s);
  const set = (name: string, value: any) => stage.style.setProperty(name, String(value));
  set("--font-text", s.fontText || '"Segoe UI", system-ui, sans-serif');
  set("--font-menu", s.fontMenu || s.fontText || '"Segoe UI", system-ui, sans-serif');
  set("--font-size", clamp(Number(s.fontSize) || 15, 8, 48) + "px");
  set("--win-op", clamp(s.windowOpacity == null ? 93 : Number(s.windowOpacity), 0, 100) / 100);
  const windowPalette = RA.windowColorPalette(s.windowColor);
  set("--win-top-rgb", windowPalette.top);
  set("--win-bottom-rgb", windowPalette.bottom);
  set("--win-name-top-rgb", windowPalette.nameTop);
  set("--win-name-bottom-rgb", windowPalette.nameBottom);
  const { theme } = RA.normalizeHudDesign(s.hudDesign);
  set("--ui-border", theme.border);
  set("--ui-text", theme.text);
  set("--ui-accent", theme.accent);
  set("--ui-muted", theme.muted);
  setUiColors(stage, s.uiColors);
  styleBars(stage, s);
  return { width, height };
}

/** The pictures on the bars. The author's own one may only be there once the
 *  imported art is loaded, so the game calls this again then. */
export function styleBars(stage: HTMLElement, s: any): void {
  setBarArt(stage, s.barStyle, s.barPicture ? resolvePlaybackSheet(String(s.barPicture)) : null);
}
