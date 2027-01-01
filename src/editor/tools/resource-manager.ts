/* RPGAtlas — src/editor/tools/resource-manager.ts
   The Resource Manager modal: the art you brought in, the art packs, and every
   built-in tile / character / enemy / icon, which can be saved as PNGs.
   Copyright (C) 2026 RPGAtlas contributors — GPL-3.0-or-later (see LICENSE). */
/* eslint-disable @typescript-eslint/no-explicit-any */

import { t as tr } from "../i18n";
import { Assets, RA, editorState as S } from "../editor-state";
import { h } from "../dom";
import { modal } from "../modals";
import { openOnSubTab, subTabs } from "../database/shared";
import { fitPicture } from "../picture-fit";
import { lazyPicture } from "../lazy-picture";
import { iconGroups } from "../../shared/icon-names";
import { buildArtPacks } from "./art-packs";
import { buildMyArt } from "./my-art";

function downloadCanvas(c: any, name: any) {
  const a = document.createElement("a");
  a.href = c.toDataURL("image/png");
  a.download = name + ".png";
  a.click();
}
function copyCanvas(src: any, scale?: any) {
  const c = document.createElement("canvas");
  c.width = Math.round(src.width * (scale || 1));
  c.height = Math.round(src.height * (scale || 1));
  const g = c.getContext("2d")!;
  g.imageSmoothingEnabled = false;
  g.drawImage(src, 0, 0, c.width, c.height);
  return c;
}
/** `start` = "mine" opens it on the art you brought in. */
export function openResourceManager(start?: "mine") {
  let win: any = null;
  function resCell(canvas: any, name: any, dlName: any, dlCanvas?: any) {
    return h("div", { class: "res-cell" },
      h("div", { class: "res-pic" }, canvas),
      h("span", { class: "res-name", title: name }, name),
      h("button", { type: "button", class: "mini", title: tr("Save this picture as a PNG file"), onclick() { downloadCanvas(dlCanvas || canvas, dlName); } }, tr("PNG")));
  }
  const tabs = [
    { label: tr("Your Art"), build: buildMyArt },
    { label: tr("Art Packs"), build: buildArtPacks },
    { label: tr("Tiles"), build() {
      const grid = h("div", { class: "res-grid" });
      Assets.tiles.forEach((t: any, i: any) => {
        if (i === 0 || !t) return;
        grid.appendChild(resCell(copyCanvas(Assets.tileCanvas(i), 2), t.name + (t.pass ? " ○" : " ✕"), `tile-${t.key}`, Assets.tileCanvas(i)));
      });
      return h("div", null,
        h("div", { class: "res-top" },
          h("button", { type: "button", onclick() { downloadCanvas(Assets.tilesetCanvas(), "rpgatlas-tileset"); } }, tr("Export full tileset PNG")),
          h("span", { class: "dim" }, tr("○ = passable, ✕ = blocked (override per map in Passability mode)"))),
        grid);
    } },
    { label: tr("Characters"), build() {
      const grid = h("div", { class: "res-grid" });
      Assets.charsets.forEach((cs: any, i: any) => {
        grid.appendChild(resCell(fitPicture(Assets.charFrameCanvas(i, 0, 1), 104, 104, { most: 2 }),
          cs.name + (cs.custom ? " ★" : ""), `char-${cs.key}`, Assets.charSheetCanvas(i)));
      });
      return h("div", null,
        h("div", { class: "dim", style: "margin-bottom:8px" }, tr("PNG exports the full walking sheet: 3 × 8 for generated eight-direction characters, otherwise 3 × 4. ★ = made in the Character Generator.")),
        grid);
    } },
    { label: tr("Enemies"), build() {
      const grid = h("div", { class: "res-grid" });
      for (const e of S.proj.enemies) {
        grid.appendChild(resCell(copyCanvas(Assets.enemyCanvas(e.sprite, e.color, 96)),
          e.name, `enemy-${e.name.toLowerCase().replace(/\W+/g, "-")}`, Assets.enemyCanvas(e.sprite, e.color, 264)));
      }
      return h("div", null,
        h("div", { class: "dim", style: "margin-bottom:8px" }, tr("Battlers from this project's Enemies database (edit them in the Database).")),
        grid);
    } },
    { label: tr("Icons"), build() {
      const grid = h("div", { class: "res-grid" });
      const groups = iconGroups(RA, Assets.iconIds(), Assets.BASE_ICON_COUNT);
      for (const g of groups) {
        grid.appendChild(h("div", { class: "res-head" }, g.label));
        for (const { id, name } of g.icons) {
          grid.appendChild(resCell(lazyPicture("res-lazy", () => copyCanvas(Assets.iconCanvas(id), 2)),
            name, `icon-${String(id).padStart(2, "0")}`, Assets.iconCanvas(id)));
        }
      }
      const added = Assets.ICON_COUNT - Assets.BASE_ICON_COUNT;
      return h("div", null,
        h("div", { class: "dim", style: "margin-bottom:8px" },
          (added ? tr("{n} built-in icons plus {added} added to this project. Assign them anywhere the Database shows Choose Icon.", { n: groups.reduce((n, g) => n + g.icons.length, 0) - added, added }) : tr("{n} built-in icons. Assign them anywhere the Database shows Choose Icon.", { n: groups.reduce((n, g) => n + g.icons.length, 0) - added }))),
        grid);
    } },
  ];
  if (start) openOnSubTab("resources", 0);
  win = modal({
    title: "Resource Manager",
    wide: true,
    class: "roomy resource-modal",
    content: subTabs("resources", tabs.map((t) => ({ label: t.label, build() {
      if (win) win.body.scrollTop = 0; // a new tab starts at its top
      return t.build();
    } }))),
  });
}
