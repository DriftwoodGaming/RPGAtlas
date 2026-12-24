/* RPGAtlas — src/editor/studio/height-image.ts
   "Hills from a Picture": read a picture as a height map — light is high, dark is
   low — with a live preview before anything changes.
   Copyright (C) 2026 RPGAtlas contributors — GPL-3.0-or-later (see LICENSE). */
/* eslint-disable @typescript-eslint/no-explicit-any */

import { curMap, t } from "../editor-state";
import { h } from "../dom";
import { modal } from "../modals";
import { touch } from "../persistence";
import { pushUndo } from "../map-editor/history";
import { renderMap } from "../map-editor/map-render";
import { flashStatus } from "../map-editor/status";
import { invalidateBuild } from "../../shared/blocks";
import { heightsFromPicture, type GrayPicture } from "../../shared/build-edit";
import { ensurePieces } from "./pieces";
import { studioChanged } from "./studio-state";

/** Decode an image file to grey levels, scaled down to at most 400 pixels. */
async function readPicture(file: Blob): Promise<GrayPicture> {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const k = Math.min(1, 400 / Math.max(img.naturalWidth, img.naturalHeight));
    const c = document.createElement("canvas");
    c.width = Math.max(1, Math.round(img.naturalWidth * k));
    c.height = Math.max(1, Math.round(img.naturalHeight * k));
    const g = c.getContext("2d")!;
    g.fillStyle = "#000"; // see-through counts as low ground
    g.fillRect(0, 0, c.width, c.height);
    g.drawImage(img, 0, 0, c.width, c.height);
    const px = g.getImageData(0, 0, c.width, c.height).data;
    const data = new Uint8Array(c.width * c.height);
    for (let i = 0; i < data.length; i++) data[i] = Math.round(px[i * 4] * 0.299 + px[i * 4 + 1] * 0.587 + px[i * 4 + 2] * 0.114);
    return { width: c.width, height: c.height, data };
  } finally { URL.revokeObjectURL(url); }
}

export function openHeightPicture(): void {
  const m = curMap();
  let pic: GrayPicture | null = null;
  const o = { peak: 4, step: 0.5, smooth: 1, invert: false };
  const preview = h("canvas", { class: "height-preview", width: "320", height: "200" }) as HTMLCanvasElement;
  const note = h("p", { class: "dim" }, t("Choose a picture. The light parts become hills, the dark parts stay low."));
  const made = () => heightsFromPicture(pic!, m.width, m.height, o);
  const show = () => {
    if (!pic) return;
    const hs = made(), top = Math.max(0.5, ...hs);
    const k = Math.min(320 / m.width, 200 / m.height);
    preview.width = Math.round(m.width * k); preview.height = Math.round(m.height * k);
    const g = preview.getContext("2d")!;
    for (let y = 0; y < m.height; y++) {
      for (let x = 0; x < m.width; x++) {
        const v = hs[y * m.width + x] / top, below = y + 1 < m.height ? hs[(y + 1) * m.width + x] : 0;
        const l = 26 + v * 52 - (hs[y * m.width + x] - below > 0.5 ? 14 : 0); // cliff edges read darker
        g.fillStyle = `hsl(${120 - v * 85} 32% ${l}%)`;
        g.fillRect(Math.floor(x * k), Math.floor(y * k), Math.ceil(k), Math.ceil(k));
      }
    }
    const walls = hs.some((v, i) => (i % m.width && Math.abs(v - hs[i - 1]) > 0.5) || (i >= m.width && Math.abs(v - hs[i - m.width]) > 0.5));
    note.textContent = walls ? t("The steep edges cannot be walked up. Smooth it more, make it lower, or add stairs.") : t("Every slope here can be walked up.");
  };
  const file = h("input", { type: "file", accept: "image/*", "aria-label": t("Choose a picture"), async onchange(e: any) {
    const f = e.target.files[0];
    if (!f) return;
    try { pic = await readPicture(f); show(); }
    catch { note.textContent = t("That file could not be read as a picture. Try a PNG or JPG."); }
  } });
  const slide = (key: "peak" | "smooth", label: string, min: number, max: number) => {
    const out = h("span", { class: "range-val" }, String(o[key]));
    return h("label", { class: "fld" }, h("span", null, t(label)), h("span", { class: "rangewrap" },
      h("input", { type: "range", min, max, value: o[key], oninput(e: any) { o[key] = Number(e.target.value); out.textContent = e.target.value; show(); } }), out));
  };
  modal({
    title: "Hills from a Picture",
    content: h("div", { class: "height-dialog" }, file, preview, note,
      h("div", { class: "frow" }, slide("peak", "Highest hill", 1, 9), slide("smooth", "Smooth", 0, 4)),
      h("div", { class: "frow" },
        h("label", { class: "fld" }, h("span", null, t("Steps")), h("select", { onchange(e: any) { o.step = Number(e.target.value); show(); } },
          h("option", { value: "0.5" }, t("Gentle (half steps)")), h("option", { value: "1" }, t("Blocky (full steps)")))),
        h("label", { class: "fld" }, h("span", null, t("Dark is high")), h("input", { type: "checkbox", onchange(e: any) { o.invert = e.target.checked; show(); } })))),
    buttons: [
      { label: "Make Hills", primary: true, onClick(close: any) {
        if (!pic) { note.textContent = t("Choose a picture first."); return; }
        pushUndo("Hills from a picture", true);
        ensurePieces(m); // turns 3D on, so the hills show and count for walking
        m.heights = made();
        invalidateBuild(m);
        touch(); renderMap(); studioChanged();
        flashStatus(t("Hills made. Undo brings the old ground back."));
        close();
      } },
      { label: "Cancel" },
    ],
  });
}
