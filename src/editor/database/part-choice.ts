/* RPGAtlas — src/editor/database/part-choice.ts
   The small "Prefix or suffix" question beside a chest, a drop, a reward or a line of
   a shop: the usual chance, always plain, always special, or exactly these. It is
   there only in a game that uses prefixes and suffixes.
   Copyright (C) 2026 RPGAtlas contributors — GPL-3.0-or-later (see LICENSE). */
/* eslint-disable @typescript-eslint/no-explicit-any */

import { t } from "../i18n";
import { RA, editorState as S } from "../editor-state";
import { h, sel } from "../dom";
import { partFits, partRules, takesParts, type PartKind, type PartPlace } from "../../shared/gear-parts";

const LISTS: Record<string, string> = { item: "items", weapon: "weapons", armor: "armors" };

/** `now` tells the kind and id chosen beside it; `at.parts` is what is stored.
 *  Returns the element and a `redraw` for when another entry is chosen. */
export function partChoice(at: any, now: () => { kind: string; id: any }, usual = t("The usual chance")): { el: any; redraw: () => void } {
  const el = h("span", { class: "part-choice" });
  function redraw() {
    el.replaceChildren();
    const rules = partRules(S.proj), { kind, id } = now(), base = LISTS[kind] && RA.byId((S.proj as any)[LISTS[kind]], Number(id));
    const fit = (place: PartPlace) => (rules && base ? rules.list.filter((p) => p.place === place && partFits(kind as PartKind, base, p)) : []);
    const before = fit("before"), after = fit("after");
    el.hidden = !(takesParts(base) && (before.length || after.length));
    if (el.hidden) { if (rules) delete at.parts; return; } // switched off, the answer is kept
    const own = at.parts && typeof at.parts === "object" ? at.parts : null;
    const w = { mode: own ? "own" : at.parts || "", before: (own && own.before) || 0, after: (own && own.after) || 0 };
    const store = () => {
      if (w.mode === "own") at.parts = { ...(w.before ? { before: w.before } : {}), ...(w.after ? { after: w.after } : {}) };
      else if (w.mode) at.parts = w.mode;
      else delete at.parts;
    };
    const modes: any = [{ v: "", l: usual }, ...(usual === t("Plain") ? [] : [{ v: "plain", l: t("Always plain") }]), { v: "always", l: t("Always special") }, { v: "own", l: t("Exactly this one…") }];
    modes.stringValues = true;
    const pick = (place: "before" | "after", list: any[], none: string) =>
      sel(w, place, [{ v: 0, l: none }, ...list.map((p) => ({ v: p.id, l: p.name }))], store);
    const mode = sel(w, "mode", modes, () => { store(); redraw(); });
    mode.title = t("Can this one have a prefix or a suffix?");
    mode.setAttribute("aria-label", t("Prefix or suffix"));
    el.append(mode, ...(w.mode === "own" ? [pick("before", before, t("(no prefix)")), h("span", { class: "dim" }, base.name), pick("after", after, t("(no suffix)"))] : []));
  }
  redraw();
  return { el, redraw };
}
