/* RPGAtlas — src/editor/studio/piece-props.ts
   The Properties window of 3D pieces: everything about the selected ones in one
   place. It works on a copy, and OK writes only what was changed, to every
   selected piece that can have it, as one undo step.
   Copyright (C) 2026 RPGAtlas contributors — GPL-3.0-or-later (see LICENSE). */
/* eslint-disable @typescript-eslint/no-explicit-any */

import { TILE, curMap, editorState as S, t } from "../editor-state";
import { chk, field, group, h, hint, nIn, row, sel, tick, ticks, tIn } from "../dom";
import { modal } from "../modals";
import { followGame, tileArt, wayPicker } from "../billboard-choice";
import { propBillboard } from "../../shared/billboard";
import { isRampKind, isSolidKind } from "../../shared/blocks";
import { boundsOf, MAX_SIDE, MAX_TALL, nudge, trimPaint } from "../../shared/build-edit";
import { faceTile, type Face } from "../../shared/build-mesh";
import { chooseTile } from "./choose-tile";
import { editPieces, selected } from "./pieces";

const TITLE: Record<string, string> = {
  block: t("Block"), slope: t("Slope"), stairs: t("Stairs"), roof: t("Roof"), column: t("Pillar"), fence: t("Fence"), ladder: t("Ladder"), prop: t("Prop"), light: t("Lamp"),
};
/** Settings that are simply not there when they are off or empty. */
const OPTIONAL = ["name", "stretch", "billboard", "when", "glow", "walk", "locked"] as const;
const KEYS = [...OPTIONAL, "w", "d", "h", "top", "front", "side", "light"] as const;

export function openProperties() {
  const list = selected();
  if (!list.length) return;
  const p = list[0], one = list.length === 1;
  const kinds = new Set(list.map((q) => q.kind)), all = (f: (k: any) => boolean) => [...kinds].every(f);
  const box = boundsOf(list);
  // The copy the fields work on. `place` counts tiles from the map's corner.
  const c: any = JSON.parse(JSON.stringify(p));
  const place = { x: box.x, y: box.y, z: box.z };
  const lamp = { color: (c.light && c.light.color) || "#ffcc88", reach: Math.round((((c.light && c.light.radius) || 180) / TILE) * 2) / 2 };
  const was = JSON.stringify([c, place, lamp]);
  const before: any = JSON.parse(was)[0];

  const body = h("div", { class: "piece-props" }), rest = h("fieldset", { class: "plain" });
  const lockIt = chk(c, "locked");
  const lockable = () => { rest.disabled = !!c.locked; };
  lockIt.addEventListener("change", lockable);
  if (!one) body.appendChild(hint(t("{count} pieces are selected. Only what you change here changes, and it changes on all of them.", { count: list.length })));

  const flat = all((k) => k === "prop" || k === "ladder" || k === "fence"), alongX = p.kind === "fence" && (p.dir === 1 || p.dir === 2);
  rest.appendChild(group("Name and place",
    row(field("Name", tIn(c, "name"))),
    row(field("Across", nIn(place, "x", -99, 999)), field("Down", nIn(place, "y", -99, 999)), field("Lifted", nIn(place, "z", 0, MAX_TALL, 0.5)),
      ...(all((k) => k !== "light") ? [alongX ? null : field("Width", nIn(c, "w", 1, MAX_SIDE)), flat && !alongX ? null : field("Depth", nIn(c, "d", 1, MAX_SIDE)), field("Height", nIn(c, "h", 0.5, MAX_TALL, 0.5))] : []))));

  if (kinds.size === 1 && p.kind !== "light") {
    const swatches = h("div", { class: "swatches" });
    const faces: [Face, "top" | "front" | "side", string][] = isSolidKind(p.kind)
      ? [["t", "top", p.kind === "roof" ? t("Roof") : t("Top")], ["s", "front", t("Front")], ["e", "side", t("Sides")]] : [["s", "front", t("Picture")]];
    const show = () => swatches.replaceChildren(...faces.map(([face, key, label]) => {
      const id = faceTile(c, face);
      return h("button", { class: "swatch", title: t("Change the picture"), onclick: () => chooseTile(id, (tile) => { c[key] = tile; show(); if (way) way.refresh(); }) }, tileArt(id), h("span", null, t(label)));
    }));
    let way: ReturnType<typeof wayPicker> | null = null;
    show();
    if (p.kind === "prop") {
      way = wayPicker(c, "billboard", followGame(propBillboard(S.proj.system)), () => propBillboard(S.proj.system, c), () => tileArt(faceTile(c, "s")));
      rest.appendChild(group("How it is shown on 3D maps", h("div", { class: "way-card way-wide" }, way.pic, h("div", null, field("Picture", way.control), way.about)),
        hint("To change this for every prop at once, open Database, System, Screen.")));
    } else rest.appendChild(hint("Blocks, roofs and fences are solid, so they always stand in the world. Only props and characters can turn to the camera."));
    rest.appendChild(group("Pictures", swatches,
      p.kind === "prop" ? ticks(tick("One big picture", chk(c, "stretch"), "One picture stretched over the whole prop. Off: the picture repeats on every square.")) : null));
  }
  if (all((k) => k === "light") || list.every((q) => q.light)) {
    rest.appendChild(group("Lamplight", row(field("Color", h("input", { type: "color", value: lamp.color, oninput(e: any) { lamp.color = e.target.value; } })), field("Reach (tiles)", nIn(lamp, "reach", 1, 15, 0.5)))));
  }
  const strings = (o: [string, string][]) => { const r: any = o.map(([v, l]) => ({ v, l: t(l) })); r.stringValues = true; return r; };
  rest.appendChild(group("In the game",
    row(field("Shown", sel(c, "when", strings([["", t("Always")], ["day", t("Only by day")], ["night", t("Only at night")]]))),
      all((k) => k !== "light" && !isRampKind(k) && k !== "ladder") ? field("Heroes", sel(c, "walk", strings([["", t("Automatic")], ["over", t("Walk on top")], ["block", t("Are blocked")], ["through", t("Walk through")]]))) : null),
    all((k) => k !== "light") ? ticks(tick("Glows in the dark", chk(c, "glow"))) : null));
  body.append(ticks(tick("Locked", lockIt, "It cannot be moved or changed by accident.")), rest);
  lockable();

  modal({
    title: one ? t("Properties") + ": " + (p.name || t(TITLE[p.kind])) : t("Properties") + " (" + list.length + ")",
    content: body, draft: true, dialogKeys: true, class: "props-modal",
    buttons: [
      { label: "OK", primary: true, onClick(close: any) {
        close();
        if (JSON.stringify([c, place, lamp]) !== was) apply();
      } },
      { label: "Cancel" },
    ],
  });

  function apply() {
    const changed = KEYS.filter((k) => JSON.stringify(c[k]) !== JSON.stringify(before[k]) && !(!c[k] && !before[k]));
    const lit = JSON.stringify(lamp) !== JSON.stringify(JSON.parse(was)[2]);
    editPieces("Change properties", () => {
      // The lock first: an unlocked piece takes the other changes, too.
      const set = selected(), stuck = new Set(c.locked ? set.filter((q) => q.locked) : []);
      if (changed.includes("locked")) for (const q of set) if (c.locked) q.locked = true; else delete q.locked;
      const free = set.filter((q) => !stuck.has(q) && (!q.locked || changed.includes("locked")));
      for (const q of free) {
        for (const k of changed) {
          if (k === "locked" || (k === "billboard" && q.kind !== "prop")) continue;
          if (!c[k] && (OPTIONAL as readonly string[]).includes(k)) delete (q as any)[k];
          else (q as any)[k] = k === "name" ? String(c.name).trim() : typeof c[k] === "number" ? tidy(k, c[k]) : c[k];
          if (q.name === "") delete q.name;
        }
        trimPaint(q);
        if (lit && (q.light || q.kind === "light")) q.light = { color: lamp.color, radius: Math.round(Math.max(1, Math.min(15, lamp.reach)) * TILE) };
      }
      nudge(curMap(), free, Math.round(place.x) - box.x, Math.round(place.y) - box.y, place.z - box.z);
    });
  }
}
/** Numbers as the map can hold them: whole tiles, heights in halves. */
function tidy(k: string, v: number): number {
  if (k === "h") return Math.max(0.5, Math.min(MAX_TALL, Math.round(v * 2) / 2));
  return k === "w" || k === "d" ? Math.max(1, Math.min(MAX_SIDE, Math.round(v))) : v;
}
