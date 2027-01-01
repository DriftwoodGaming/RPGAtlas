/* RPGAtlas — src/editor/database/monster-words.ts
   What an enemy is like in plain words, and pictures of enemies and troops, for the
   Database, the galleries and the ready-made Monster event.
   Copyright (C) 2026 RPGAtlas contributors — GPL-3.0-or-later (see LICENSE). */
/* eslint-disable @typescript-eslint/no-explicit-any */

import { t as tr } from "../i18n";
import { Assets, RA } from "../editor-state";
import { fitPicture } from "../picture-fit";
import { stateName, traitWords } from "../../shared/trait-words";

const nameOf = (list: any[], id: any, none: string): string => { const x = RA.byId(list || [], Number(id)); return x ? x.name : none; };

export function actionName(proj: any, a: any): string {
  if (a.act === "guard") return tr("Guards");
  if (a.act === "wait") return tr("Waits");
  if (a.act === "flee") return tr("Runs away");
  if (a.act === "call") return tr("Calls {nameOf} for help", { nameOf: nameOf(proj.enemies, a.enemyId, "nobody") });
  return a.skillId ? nameOf(proj.skills, a.skillId, tr("Skill {skillId}", { skillId: a.skillId })) : tr("Strikes a hero");
}
/** When a row can be used, or "" for always. */
export function whenWords(proj: any, c: any): string {
  if (!c || c.kind === "always") return "";
  const pct = (Number(c.pct) || 0) + "%";
  switch (c.kind) {
    case "turn": return Number(c.b) ? tr("on turn {n} and every {b} turns", { n: Number(c.a) || 0, b: c.b }) : tr("on turn {n}", { n: Number(c.a) || 0 });
    case "hpBelow": return tr("with {pct} HP or less", { pct });
    case "hpAbove": return tr("with {pct} HP or more", { pct });
    case "mpBelow": return tr("with {pct} MP or less", { pct });
    case "random": return tr("{pct} of the time", { pct });
    case "stateSelf": return tr("while it has {stateName}", { stateName: stateName(proj, c.stateId) });
    case "partyLevel": return tr("from party level {n}", { n: Number(c.a) || 1 });
    case "switch": return tr("while switch {switchId} is ON", { switchId: c.switchId });
    case "friendHurt": return tr("when a friend has {pct} HP or less", { pct });
    case "heroHurt": return tr("when a hero has {pct} HP or less", { pct });
    case "alone": return tr("when it is alone");
    case "notAlone": return tr("while it has company");
  }
  return "";
}
const AIM: Record<string, string> = { weak: tr("at the weakest hero"), strong: tr("at the healthiest hero"), magic: tr("at the best magic user"), fresh: tr("at someone it hasn't worked on yet") };
/** One row of its actions: "Bite with 30% HP or less, at most twice". */
function rowWords(proj: any, a: any): string {
  const when = whenWords(proj, a.cond), times = Number(a.times) || 0;
  const name = actionName(proj, a), plain = a.act || !a.skillId;
  return [[plain ? name.charAt(0).toLowerCase() + name.slice(1) : name, a.aim && AIM[a.aim], when].filter(Boolean).join(" "),
    a.ready ? tr("after getting ready") : "",
    times === 1 ? tr("at most once") : times === 2 ? tr("at most twice") : times ? tr("at most {n} times", { n: times }) : "",
  ].filter(Boolean).join(", ");
}
/** Its actions, most frequent first, and its traits: a sentence each. */
export function enemyFacts(proj: any, e: any): string[] {
  const rows = (e.actions || []).slice().sort((a: any, b: any) => (Number(b.weight) || 1) - (Number(a.weight) || 1));
  return (rows.length ? [tr("In battle: {list}.", { list: rows.map((a: any) => rowWords(proj, a)).join("; ") })] : [])
    .concat((e.traits || []).map((t: any) => traitWords(proj, t)).filter(Boolean));
}

/** Where a monster of the Enemies list walks on the map: its walking picture. */
export const walkerOf = (e: any): string => {
  const key = (window as any).AtlasArt.battlers.WALKS[e && e.sprite];
  return key && Assets.charsetIndex(key) >= 0 ? key : "";
};
export const enemyThumb = (e: any, w: number, h = w): HTMLCanvasElement =>
  fitPicture(Assets.enemyCanvas(e.sprite, e.color, 96), w, h, { pad: true, loose: true });

/** Who is in a troop, side by side on their feet, as big as they are to each other. */
export function troopPicture(members: any[], w: number, h: number): HTMLCanvasElement {
  const c = document.createElement("canvas"), g = c.getContext("2d")!;
  c.width = w; c.height = h;
  const list = members.filter(Boolean);
  if (!list.length) return c;
  const base = 96, sizes = list.map((e) => Assets.enemySize(e.sprite, base));
  const step = (i: number) => sizes[i] * 0.86, wide = sizes.reduce((s, _v, i) => s + step(i), 0);
  const k = Math.min((w - 8) / wide, (h - 6) / Math.max(...sizes), 1.6);
  g.imageSmoothingEnabled = k < 1; g.imageSmoothingQuality = "high";
  let x = (w - wide * k) / 2;
  list.forEach((e, i) => {
    const size = sizes[i];
    g.drawImage(Assets.enemyCanvas(e.sprite, e.color, size), x - size * k * 0.07, h - 4 - size * k, size * k, size * k);
    x += step(i) * k;
  });
  return c;
}
export const membersOf = (proj: any, troop: any): any[] => ((troop && troop.enemies) || []).map((id: any) => RA.byId(proj.enemies, id)).filter(Boolean);
