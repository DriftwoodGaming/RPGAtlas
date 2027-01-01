/* RPGAtlas — src/editor/studio/piece-swap.ts
   "Replace with…": choose a prop or a block from the Library's shelves to take
   the place of the selected pieces.
   Copyright (C) 2026 RPGAtlas contributors — GPL-3.0-or-later (see LICENSE). */

import { Assets, t } from "../editor-state";
import { h } from "../dom";
import { modal } from "../modals";
import { filterTileIds } from "../../shared/tile-categories";
import { propFromTile, standsUp } from "../../shared/piece-library";
import type { MapPiece } from "../../shared/schema";
import { shelf } from "./library";
import { pictureGrid } from "./picture-grid";
import { selected } from "./pieces";
import { pieceThumb } from "./thumb";

export function chooseReplacement(done: (by: MapPiece) => void): void {
  const now = selected()[0];
  let tab: "props" | "blocks" = now && now.kind !== "prop" ? "blocks" : "props", query = "";
  const body = h("div", { class: "lib-body choose-tile", "data-scroll": "" });
  const tabs = h("div", { class: "lib-tabs" });
  let redraw = () => {};
  const take = (by: MapPiece) => { m.close(); done(by); };
  const list = () => {
    tabs.replaceChildren(...([["props", t("Props")], ["blocks", t("Blocks")]] as const).map(([id, label]) => h("button", {
      class: "lib-tab" + (tab === id ? " sel" : ""), onclick() { tab = id; list(); } }, t(label))));
    body.innerHTML = "";
    body.scrollTop = 0;
    redraw = () => {};
    if (tab === "props") {
      const ids: number[] = [];
      for (let id = 1; id < Assets.tiles.length; id++) if (Assets.tiles[id] && standsUp(Assets.tiles[id])) ids.push(id);
      const cells = filterTileIds(ids, (id) => Assets.tiles[id], "all", query).map((id) => ({ id, name: Assets.tiles[id].name }));
      if (cells.length) redraw = pictureGrid(body, t("Props"), cells, (c) => !!now && now.kind === "prop" && c.id === now.front, (c) => take(propFromTile(c.id, Assets.tiles[c.id].key, c.name, Assets.tiles[c.id].prop)));
    } else {
      const words = query.trim().toLowerCase().split(/\s+/);
      const found = shelf().filter((i) => i.pieces.length === 1 && i.pieces[0].kind !== "light" && words.every((w) => (i.name + " " + t(i.name)).toLowerCase().includes(w)));
      const box = h("div", { class: "lib-cards" });
      for (const i of found) box.appendChild(h("button", { class: "lib-card", title: t(i.name), "data-item": `shelf:${i.id}`, onclick: () => take(i.pieces[0]) }, pieceThumb(i.pieces, 72), h("span", null, t(i.name))));
      if (found.length) body.appendChild(box);
    }
    if (!body.children.length) body.appendChild(h("p", { class: "lib-empty dim" }, t("Nothing matches your search.")));
  };
  const search = h("input", { type: "search", placeholder: t("Search…"), style: "width:100%;margin:8px 0", spellcheck: "false",
    oninput(e: { target: HTMLInputElement }) { query = e.target.value; list(); } }) as HTMLInputElement;
  body.addEventListener("scroll", () => redraw());
  const m = modal({ title: "Replace With", content: h("div", null, tabs, search, body), buttons: [{ label: "Cancel" }], dialogKeys: true, wide: true });
  list();
  setTimeout(() => search.focus(), 0);
}
