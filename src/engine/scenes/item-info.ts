/* RPGAtlas — src/engine/scenes/item-info.ts
   What an item, weapon or armor does, in words, and what a piece of gear would
   change for one hero. The Items menu and the shop both show it.
   GPL-3.0-or-later (see LICENSE). */

/* eslint-disable @typescript-eslint/no-explicit-any */

import { say } from "../../shared/words.js";
import { RA } from "../../shared/deps.js";
import { gearId, typeOfPiece, type GearKind } from "../../shared/equip-slots.js";
import { esc } from "../util.js";
import { ctx } from "../state/engine-context.js";
import { actorClass, canActorEquip } from "../state/game-state.js";
import { change as diffMark, classLine, faceHtml, pieceLine } from "./menu-frame.js";
import { allStats, changeFor, gearSlots, statsOf, statsWith } from "./party-info.js";
import { stateEffectText, statName } from "./trait-text.js";

export function effectText(it: any): string {
  const out: string[] = [];
  if (it.revive) out.push(say("Brings a fallen hero back"));
  if (it.hp || it.hpPct) out.push(say("Restores {list} HP", { list: [it.hp ? it.hp : "", it.hpPct ? it.hpPct + "%" : ""].filter(Boolean).join(" + ") }));
  if (it.mp || it.mpPct) out.push(say("Restores {list} MP", { list: [it.mp ? it.mp : "", it.mpPct ? it.mpPct + "%" : ""].filter(Boolean).join(" + ") }));
  const state = stateEffectText(it);
  if (state) out.push(state.join(" "));
  for (const g of it.grow || []) out.push(say("{statName} +{amount} for good", { statName: statName(g.stat), amount: g.amount }));
  for (const id of it.learn || []) {
    const s = RA.byId(ctx.proj.skills, Number(id));
    if (s) out.push(say("Teaches {name}", { name: s.name }));
  }
  return out.join(". ") + (out.length ? "." : "");
}
/** What it does: an item's effects, or a piece's stats and traits. */
export const whatItDoes = (kind: string, it: any): string => (kind === "item" ? effectText(it) : pieceLine(it, kind as GearKind));

/** One hero beside a piece of gear: can they wear it, and is it any better? */
export function gearRow(a: any, kind: GearKind, piece: any): { html: string; dim: boolean } {
  const fits = canActorEquip(a, kind, piece.id);
  // Two hands or two rings: measure against the one this piece would help more.
  const type = typeOfPiece(ctx.proj, kind, piece);
  const slots = gearSlots(a).filter((s) => s.kind === kind && s.typeId === type);
  const on = slots.some((s) => gearId(a, s.key) === piece.id);
  const now = statsOf(a);
  const gain = (st: any) => allStats().reduce((sum, s) => sum + st[s] - now[s], 0);
  const next = slots.map((s) => statsWith(a, changeFor(s, piece.id))).sort((x, y) => gain(y) - gain(x))[0];
  const wears = fits && !!next;
  const bits = wears ? allStats().filter((s) => next[s] !== now[s])
    .map((s) => '<span class="mn-bit">' + statName(s) + " " + diffMark(next[s] - now[s]) + "</span>").join(" ") : "";
  return {
    html: faceHtml(a) + '<span class="mn-main"><b>' + esc(a.name) + ' <span class="lv">' + classLine(a) + "</span>" + (on ? ' <span class="mn-tag">' + say("Equipped") + "</span>" : "") + "</b><span>" +
      (!wears ? say("Doesn't suit {name} ({class})", { name: esc(a.name), class: esc(actorClass(a).name) }) : on ? say("Wearing one already") : bits || say("No change")) + "</span></span>",
    dim: !wears,
  };
}
