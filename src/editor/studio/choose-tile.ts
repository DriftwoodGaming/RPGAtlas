/* RPGAtlas — src/editor/studio/choose-tile.ts
   A small "pick a picture" dialog over every tile (piece tops, walls, sides).
   Copyright (C) 2026 RPGAtlas contributors — GPL-3.0-or-later (see LICENSE). */

import { Assets, t } from "../editor-state";
import { h } from "../dom";
import { modal } from "../modals";
import { filterTileIds } from "../../shared/tile-categories";
import { pictureGrid } from "./picture-grid";

export function chooseTile(current: number, done: (id: number) => void): void {
  const body = h("div", { class: "lib-body choose-tile", "data-scroll": "" });
  const ids: number[] = [];
  for (let id = 1; id < Assets.tiles.length; id++) if (Assets.tiles[id]) ids.push(id);
  let redraw = () => {};
  const list = (query: string) => {
    body.innerHTML = "";
    body.scrollTop = 0;
    const cells = filterTileIds(ids, (id) => Assets.tiles[id], "all", query).map((id) => ({ id, name: Assets.tiles[id].name }));
    if (!cells.length) { body.appendChild(h("p", { class: "lib-empty dim" }, t("No tiles match your search."))); redraw = () => {}; return; }
    redraw = pictureGrid(body, t("Tiles"), cells, (c) => c.id === current, (c) => { m.close(); done(c.id); });
  };
  const search = h("input", { type: "search", placeholder: t("Search tiles…"), style: "width:100%;margin-bottom:8px", spellcheck: "false",
    oninput(e: { target: HTMLInputElement }) { list(e.target.value); } }) as HTMLInputElement;
  body.addEventListener("scroll", () => redraw());
  const m = modal({ title: "Choose a Picture", content: h("div", null, search, body), buttons: [{ label: "Cancel" }], dialogKeys: true });
  list("");
  setTimeout(() => search.focus(), 0);
}
