/* RPGAtlas — src/editor/picture-fit.ts
   A copy of a picture that fits in a box: blown up evenly, or shrunk smoothly.
   Copyright (C) 2026 RPGAtlas contributors — GPL-3.0-or-later (see LICENSE). */

/** `pad` centres it in a canvas of exactly w by h. Enlarging goes in whole steps
 *  up to `most`, so pixels stay even; `loose` fills the box instead. */
export function fitPicture(src: HTMLCanvasElement, w: number, h: number, opts: { pad?: boolean; loose?: boolean; most?: number } = {}): HTMLCanvasElement {
  let k = Math.min(w / src.width, h / src.height);
  if (k > 1 && !opts.loose) k = Math.min(opts.most || 99, Math.floor(k));
  const dw = Math.max(1, Math.round(src.width * k)), dh = Math.max(1, Math.round(src.height * k));
  const c = document.createElement("canvas");
  c.width = opts.pad ? w : dw;
  c.height = opts.pad ? h : dh;
  const g = c.getContext("2d")!;
  g.imageSmoothingEnabled = k < 1;
  g.imageSmoothingQuality = "high";
  g.drawImage(src, Math.round((c.width - dw) / 2), Math.round((c.height - dh) / 2), dw, dh);
  if (k < 1) c.style.imageRendering = "auto";
  return c;
}
