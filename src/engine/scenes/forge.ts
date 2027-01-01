/* RPGAtlas — src/engine/scenes/forge.ts
   The blacksmith (event command Open Blacksmith): the player pays to have the prefix
   or the suffix of a weapon or armor made anew, or to give one to a plain piece.
   Gear that is worn can be worked on too, and stays on.
   GPL-3.0-or-later (see LICENSE). */

/* eslint-disable @typescript-eslint/no-explicit-any */

import { say } from "../../shared/words.js";
import { RA } from "../../shared/deps.js";
import { gearId, setGear, type GearKind } from "../../shared/equip-slots.js";
import {
  partById, partRules, partsFor, pickPart, rollPart, type PartPlace, type RolledPart,
} from "../../shared/gear-parts.js";
import { clamp, el, esc, rndf, sysSe } from "../util.js";
import { showList } from "../ui-stack.js";
import { ctx } from "../state/engine-context.js";
import { G, addCurrency, addInv, currencyBalance, currencyName, dbFor, param, slotsOf } from "../state/game-state.js";
import { baseIdOf, madeOf, makePiece, partyLevel } from "../state/made-gear.js";
import { iconEntryHtml, pieceLine } from "./menu-frame.js";

interface Piece { kind: GearKind; id: number; a?: any; key?: string }
export interface ForgeOffer { before?: boolean; after?: boolean; add?: boolean; price?: number; rate?: number; currencyId?: number }

const entry = (p: { kind: GearKind; id: number }): any => RA.byId(dbFor(p.kind), p.id);
const partsOn = (p: Piece): RolledPart[] => { const m = madeOf(p.id); return m ? m.p : []; };
const partAt = (p: Piece, place: PartPlace) => partsOn(p).find((r) => (partById(partRules(ctx.proj), r[0]) || {} as any).place === place);

/** What can be done to this piece, one entry for each button. */
export function forgeJobs(p: Piece, offer: ForgeOffer): PartPlace[][] {
  const rules = partRules(ctx.proj), base = RA.byId(dbFor(p.kind), baseIdOf(p.id));
  if (!rules || !base) return [];
  const can = (["before", "after"] as PartPlace[]).filter((place) =>
    offer[place] !== false && (partAt(p, place) || offer.add) && partsFor(rules, p.kind, base, place, partyLevel()).length);
  return [...can.map((x) => [x]), ...(can.length > 1 ? [can] : [])];
}
/** The price: a fixed part, and a share of what the plain piece costs, for each part. */
export function forgePrice(p: Piece, offer: ForgeOffer, job: PartPlace[]): number {
  const base = RA.byId(dbFor(p.kind), baseIdOf(p.id)) || {};
  return Math.max(0, Math.round(((Number(offer.price) || 0) + ((Number(base.price) || 0) * (Number(offer.rate) || 0)) / 100) * job.length));
}
/** The piece after the work. It never comes back exactly as it was if it can help it. */
export function forgePiece(p: Piece, job: PartPlace[]): number {
  const rules = partRules(ctx.proj)!, baseId = baseIdOf(p.id), base = RA.byId(dbFor(p.kind), baseId);
  let id = p.id;
  for (let tries = 0; tries < 8 && id === p.id; tries++) {
    const parts = (["before", "after"] as PartPlace[]).flatMap((place) => {
      const old = partAt(p, place);
      if (!job.includes(place)) return old ? [old] : [];
      const next = pickPart(partsFor(rules, p.kind, base, place, partyLevel()), rndf);
      return next ? [rollPart(next, rndf)] : old ? [old] : [];
    });
    id = makePiece(p.kind, baseId, parts);
  }
  return id;
}
/** Swap the old piece for the new one, on the hero or in the bag. */
export function swapPiece(p: Piece, id: number): void {
  if (p.a && p.key) {
    setGear(p.a, p.key, id);
    p.a.hp = Math.min(p.a.hp, param(p.a, "mhp"));
    p.a.mp = Math.min(p.a.mp, param(p.a, "mmp"));
  } else {
    addInv(p.kind, p.id, -1);
    addInv(p.kind, id, 1);
  }
  p.id = id;
}
/** Everything the party has that this blacksmith can work on: worn gear first. */
export function forgePieces(offer: ForgeOffer): Piece[] {
  const worn = G.party.flatMap((a: any) => slotsOf(a).map((s): Piece => ({ kind: s.kind, id: gearId(a, s.key), a, key: s.key })));
  const bag = (["weapon", "armor"] as GearKind[]).flatMap((kind) => dbFor(kind).filter((e: any) => G.inv[kind][e.id] > 0).map((e: any): Piece => ({ kind, id: e.id })));
  return [...worn, ...bag].filter((p) => p.id && entry(p) && forgeJobs(p, offer).length);
}

export async function forgeScene(offer: ForgeOffer): Promise<void> {
  const cid = Number(offer.currencyId) || 1, unit = currencyName(cid);
  const title = (what: string) => (cid > 1 ? what + " — " + unit + ": " + currencyBalance(cid) : say("{what} — Gold: {gold} {unit}", { what, gold: G.gold, unit }));
  let at = 0;
  while (true) {
    const pieces = forgePieces(offer);
    if (!pieces.length) {
      await ctx.showMessage("", say("You have nothing the blacksmith can work on."));
      return;
    }
    const about = el("div", "mn-panel shop-info");
    const show = (p: Piece | undefined, more = "") => {
      about.style.visibility = p ? "" : "hidden";
      if (p) about.innerHTML = '<div class="mn-intro"><div class="mn-name">' + iconEntryHtml(entry(p)) + "</div><p>" + esc(pieceLine(entry(p), p.kind)) + "</p>" + more + "</div>";
    };
    at = clamp(at, 0, pieces.length - 1);
    const i = await showList(pieces.map((p) => ({
      html: iconEntryHtml(entry(p)) + ' <span class="cnt">' + (p.a ? esc(p.a.name) : "×" + G.inv[p.kind][p.id]) + "</span>",
    })), { title: title(say("Blacksmith")), className: "shopwin shopgoods", start: at, side: about, onSelect: (n: number) => show(pieces[n]) });
    if (i < 0) return;
    at = i;
    const p = pieces[i];
    let line = 0, was = "";
    while (true) { // stay with this piece, so it can be tried again
      const jobs = forgeJobs(p, offer), side = el("div", "mn-panel shop-info");
      const j = await showList(jobs.map((job) => {
        const cost = forgePrice(p, offer, job), fresh = job.every((x) => !partAt(p, x));
        return {
          html: (job.length > 1 ? say(fresh ? "Add a prefix and a suffix" : "New prefix and suffix")
            : job[0] === "before" ? say(fresh ? "Add a prefix" : "New prefix") : say(fresh ? "Add a suffix" : "New suffix")) + ' <span class="cnt">' + cost + " " + esc(unit) + "</span>",
          disabled: currencyBalance(cid) < cost,
        };
      }), {
        title: title(entry(p).name), className: "shopwin shopgoods", start: line, side,
        onSelect() {
          side.innerHTML = '<div class="mn-intro"><div class="mn-name">' + iconEntryHtml(entry(p)) + "</div><p>" + esc(pieceLine(entry(p), p.kind)) + "</p>" + (was ? '<p class="mn-small">' + say("Before: {name}", { name: esc(was) }) + "</p>" : "") + '<p class="mn-small">' + say("The new one is a surprise, and the old one is gone.") + "</p></div>";
        },
      });
      if (j < 0) break;
      line = j;
      addCurrency(cid, -forgePrice(p, offer, jobs[j]));
      was = entry(p).name + " (" + pieceLine(entry(p), p.kind) + ")";
      const inBag = !p.a;
      swapPiece(p, forgePiece(p, jobs[j]));
      if (inBag) at = 0;
      sysSe("equip");
    }
  }
}
