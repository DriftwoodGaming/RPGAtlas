/* RPGAtlas — src/editor/database/gear-tab.ts
   The Equipment page of Database ▸ Actors and ▸ Classes: what a hero starts
   with in every slot, and which slots and kinds of gear they can use. The
   slots themselves are the Equipment Types on the Types tab.
   Copyright (C) 2026 RPGAtlas contributors — GPL-3.0-or-later (see LICENSE). */
/* eslint-disable @typescript-eslint/no-explicit-any */

import { t as tr } from "../i18n";
import {
  gearId, pieceAllowed, setGear, slotBlocked, slotDefs, tidyGear, typeOfPiece, type GearLimits, type SlotDef,
} from "../../shared/equip-slots";
import { RA, editorState as S } from "../editor-state";
import { h, field, group, hint, row, sel, tick, ticks } from "../dom";
import { stockLimits } from "../gear-library";
import { monsterStock } from "../monster-library";
import { touch } from "../persistence";

const hasDual = (e: any): boolean =>
  ((e && e.traits) || []).some((t: any) => t && t.type === "special" && t.key === "dualWield");

/** One tick per type: on means allowed. `also` is what the class rules out. */
function allowed(e: any, list: keyof GearLimits, types: any[], also: GearLimits | undefined, changed: () => void) {
  return ticks(...types.map((t) => {
    const byClass = !!(also && also[list] && also[list]!.includes(t.id));
    const box = h("input", {
      type: "checkbox",
      ...(!byClass && !((e.cannotWear && e.cannotWear[list]) || []).includes(t.id) ? { checked: "" } : {}),
      ...(byClass ? { disabled: "" } : {}),
      onchange(ev: any) {
        const limits: GearLimits = { ...(e.cannotWear || {}) };
        const no = (limits[list] || []).filter((id) => id !== t.id);
        if (!ev.target.checked) no.push(t.id);
        if (no.length) limits[list] = no; else delete limits[list];
        if (Object.keys(limits).length) e.cannotWear = limits; else delete e.cannotWear;
        touch();
        changed();
      },
    });
    return tick(t.name, box, byClass ? "Their class can't" : "");
  }));
}

export function gearEditor(e: any, who: "actor" | "class") {
  const p = h("div");
  const draw = () => p.replaceChildren(...gearSections(e, who, draw));
  draw();
  return p;
}
/** Set the ticks the way one of the ready-made classes has them. */
function likeReadyMade(e: any, redraw: () => void) {
  const stock = monsterStock(), box = h("select", { "aria-label": tr("Same as a ready-made class"),
    onchange() {
      const theirs = stock.classes.find((c: any) => c.id === Number(box.value));
      if (!theirs) return;
      const { slots } = e.cannotWear || {}, limits: GearLimits = { ...stockLimits(S.proj, stock, theirs), ...(slots ? { slots } : {}) };
      if (Object.keys(limits).length) e.cannotWear = limits; else delete e.cannotWear;
      touch();
      redraw();
    } },
    h("option", { value: "" }, tr("Choose a class…")), ...stock.classes.map((c: any) => h("option", { value: c.id }, c.name)));
  return row(field("Tick what a ready-made class can use", box));
}
function gearSections(e: any, who: "actor" | "class", redraw: () => void): any[] {
  const cls: any = who === "actor" ? RA.byId(S.proj.classes, e.classId) : null;
  const start = h("div");

  /** The pieces for one slot. What the hero already has stays listed. */
  function picker(slot: SlotDef) {
    const limits = [e.cannotWear, cls && cls.cannotWear];
    const pieces: any[] = (slot.kind === "weapon" ? S.proj.weapons : S.proj.armors) as any[];
    const holder = { id: gearId(e, slot.key) };
    const suits = (piece: any) => typeOfPiece(S.proj, slot.kind, piece) === slot.typeId && pieceAllowed(S.proj, limits, slot.kind, piece);
    const options: any[] = [{ v: 0, l: tr("(nothing)") }];
    for (const piece of pieces) {
      if (suits(piece)) options.push({ v: piece.id, l: piece.id + ": " + piece.name });
      else if (piece.id === holder.id) options.push({ v: piece.id, l: tr("{name} (can't be worn here)", { name: piece.name }) });
    }
    return field(slot.label, sel(holder, "id", options, () => setGear(e, slot.key, Number(holder.id) || 0)));
  }
  function drawStart() {
    start.innerHTML = "";
    if (who !== "actor") return;
    const slots = slotDefs(S.proj, hasDual(e) || hasDual(cls)).filter((s) => !slotBlocked([e.cannotWear, cls && cls.cannotWear], s.typeId));
    start.appendChild(group("Starting gear",
      row(...slots.map(picker)),
      hint("One box for each slot. Add slots, or let one be worn twice, in Types ▸ Equipment Types.")));
  }
  // Games made before 2.11 kept a shield in the one armor slot.
  if (who === "actor") tidyGear(S.proj, e, slotDefs(S.proj, true), () => true);
  drawStart();
  const types = (kind: string) => RA.typeList(S.proj, kind);
  const also = cls && cls.cannotWear;
  return [
    start,
    ...(who === "class" ? [likeReadyMade(e, redraw)] : []),
    group(who === "actor" ? "Slots this hero has" : "Slots this class has", allowed(e, "slots", types("equipTypes"), also, drawStart)),
    group("Weapons they can use", allowed(e, "weaponTypes", types("weaponTypes"), also, drawStart)),
    group("Armor they can wear", allowed(e, "armorTypes", types("armorTypes"), also, drawStart)),
    hint(who === "actor" ? "A hero can use what both they and their class allow." : "Anything you add on the Types tab later is allowed until you untick it here."),
  ];
}
