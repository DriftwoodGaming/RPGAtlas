/* RPGAtlas — src/editor/database/parts-tab.ts
   Database ▸ Prefixes & Suffixes: "Jagged" + "Iron Sword" + "of the Bear". Off until
   the author ticks it; until then this page is all there is to see of it. The rules
   themselves are in shared/gear-parts.ts.
   Copyright (C) 2026 RPGAtlas contributors — GPL-3.0-or-later (see LICENSE). */
/* eslint-disable @typescript-eslint/no-explicit-any */

import { t as tr } from "../i18n";
import { RA, editorState as S } from "../editor-state";
import { rarityColor } from "../../shared/rarity";
import { traitWords } from "../../shared/trait-words";
import {
  buildPiece, OFTEN, partFits, rollPart, rollParts, rowWords, takesParts, type GearPart, type PartKind, type RolledPart,
} from "../../shared/gear-parts";
import { customValues, valueOf } from "../../shared/custom-values";
import { chk, field, group, h, hint, nIn, row, sel, tick, ticks, typeSelOpts } from "../dom";
import { gearStats } from "../gear-library";
import { flashStatus } from "../map-editor/status";
import { modal } from "../modals";
import { addBuiltInParts, builtInParts, hasPart, portPart, rulesOf } from "../part-library";
import { touch } from "../persistence";
import { listFormTab, nameRefresher, subTabs, traitsEditor } from "./shared";

const LISTS: Record<PartKind, any> = { weapon: "weapons", armor: "armors", item: "items" };
const STATS = [["atk", tr("Attack")], ["def", tr("Defense")], ["mat", tr("Magic")], ["mdf", tr("Magic Def")], ["agi", tr("Agility")], ["luk", tr("Luck")], ["mhp", tr("Max HP")], ["mmp", tr("Max MP")]];
const entries = (kind: PartKind): any[] => (S.proj as any)[LISTS[kind]] || [];
const oneOf = (list: any[]): any => list[Math.floor(Math.random() * list.length)];

/** A finished piece in a line: its name in its color, and what it does. */
function pieceWords(piece: any, kind: PartKind): any {
  const does = kind === "item"
    ? [piece.hp || piece.hpPct ? "HP " + [piece.hp || "", piece.hpPct ? piece.hpPct + "%" : ""].filter(Boolean).join(" + ") : "", piece.mp || piece.mpPct ? "MP " + (piece.mp || piece.mpPct + "%") : ""].filter(Boolean).join(", ")
    : [gearStats(piece), ...(piece.traits || []).map((t: any) => traitWords(S.proj, t))].filter(Boolean).join(" · ");
  const mine = customValues(S.proj).filter((v) => valueOf(piece, v)).map((v) => v.name + (v.type === "yesno" ? "" : " " + valueOf(piece, v)));
  const color = rarityColor(S.proj, piece);
  return h("div", { class: "part-example" }, h("strong", { style: color ? "color:" + color : null }, piece.name), h("span", { class: "dim" }, [does, ...mine, tr("costs {price}", { price: piece.price })].filter(Boolean).join(" · ")));
}

// ---------------------------------------------------------------- one of them

function fitsEditor(p: GearPart, changed: () => void): any {
  const box = h("div");
  function one(kind: "weapon" | "armor", label: string, types: any[]) {
    const all = h("input", { type: "checkbox", onchange() { if (all.checked) p.fits[kind] = true; else delete p.fits[kind]; touch(); redraw(); changed(); } });
    all.checked = !!p.fits[kind];
    const some = { v: Array.isArray(p.fits[kind]) ? 1 : 0 };
    const which = sel(some, "v", [{ v: 0, l: tr("Every type") }, { v: 1, l: tr("Only some types…") }], () => { p.fits[kind] = some.v ? types.map((t) => t.id) : true; redraw(); changed(); });
    const list = p.fits[kind];
    return h("div", { class: "part-fit" }, tick(label, all), all.checked ? which : null, Array.isArray(list) ? h("div", { class: "part-types" }, ...types.map((t) => {
      const on = h("input", { type: "checkbox", onchange() { p.fits[kind] = types.filter((x) => (x === t ? on.checked : (p.fits[kind] as number[]).includes(x.id))).map((x) => x.id); touch(); changed(); } });
      on.checked = list.includes(t.id);
      return tick(t.name, on);
    })) : null);
  }
  function redraw() {
    const item = h("input", { type: "checkbox", onchange() { if (item.checked) p.fits.item = true; else delete p.fits.item; touch(); changed(); } });
    item.checked = !!p.fits.item;
    box.replaceChildren(one("weapon", tr("Weapons"), RA.typeList(S.proj, "weaponTypes")), one("armor", tr("Armor"), RA.typeList(S.proj, "armorTypes")),
      h("div", { class: "part-fit" }, tick("Items that restore HP or MP", item)));
  }
  redraw();
  return box;
}

function rowsEditor(p: GearPart, changed: () => void): any {
  const box = h("div", { class: "minilist part-rows" });
  const opts: any = [...STATS.map(([v, l]) => ({ v, l })), { v: "hp", l: tr("HP restored"), group: tr("Items") }, { v: "mp", l: tr("MP restored"), group: tr("Items") },
    ...customValues(S.proj).filter((v) => v.type === "number").map((v) => ({ v: "value:" + v.id, l: v.name, group: tr("Custom Values") }))];
  opts.stringValues = true;
  box.addEventListener("input", changed);
  function redraw() {
    box.replaceChildren(...p.rows.map((r, i) => {
      const how = { v: r.pct ? 1 : 0 };
      return h("div", { class: "minirow" }, sel(r, "stat", opts, changed), h("span", null, tr("from")), nIn(r, "from", -9999, 9999), h("span", null, tr("to")), nIn(r, "to", -9999, 9999),
        String(r.stat).startsWith("value:") ? null : sel(how, "v", [{ v: 0, l: tr("points") }, { v: 1, l: tr("% of its own") }], () => { if (how.v) r.pct = true; else delete r.pct; changed(); }),
        h("button", { type: "button", class: "mini", title: tr("Remove this line"), "aria-label": tr("Remove this line"), onclick() { p.rows.splice(i, 1); touch(); redraw(); changed(); } }, "✕"));
    }), h("button", { type: "button", class: "mini", onclick() { p.rows.push({ stat: p.fits.item && !p.fits.weapon && !p.fits.armor ? "hp" : "atk", from: 1, to: 4 }); touch(); redraw(); changed(); } }, tr("+ Add a stat")));
  }
  redraw();
  return box;
}

function form(p: GearPart, box: any, redrawList: any): void {
  p.fits = p.fits || {}; p.rows = p.rows || [];
  if (p.often == null) p.often = 12;
  if (p.level == null) p.level = 1;
  if (p.price == null) p.price = 0;
  if (p.rarityId == null) p.rarityId = 0;
  const example = h("div", { class: "part-examples" });
  let base: any = null, kind: PartKind = "weapon";
  /** What it looks like on something from this game. */
  function show(other = false) {
    const fit = (["weapon", "armor", "item"] as PartKind[]).flatMap((k) => entries(k).filter((e) => takesParts(e) && partFits(k, e, p)).map((e) => [k, e] as [PartKind, any]));
    if (!fit.length) { example.replaceChildren(h("div", { class: "dim" }, tr("It goes on nothing yet: tick where it can appear, and add a stat or a trait."))); return; }
    if (other || !fit.some(([, e]) => e === base)) [kind, base] = oneOf(fit);
    const piece = buildPiece(S.proj, { ...rulesOf(S.proj), list: [p] }, kind, base, [rollPart(p, Math.random)], 0);
    example.replaceChildren(pieceWords(piece, kind), h("div", { class: "minirow" },
      h("button", { type: "button", class: "mini", onclick: () => show(true) }, tr("Show another")),
      h("span", { class: "dim" }, (fit.length > 1 ? tr("Fits {n} entries of this game.", { n: fit.length }) : tr("Fits {n} entry of this game.", { n: fit.length })))));
  }
  const places: any = [{ v: "before", l: tr("Before the name (prefix)") }, { v: "after", l: tr("After the name (suffix)") }];
  places.stringValues = true;
  const name = nameRefresher(p, () => { redrawList(); show(); });
  box.append(
    row(field("Name", name), field("Where it goes", sel(p, "place", places, () => { redrawList(); show(); })),
      field("How often", sel(p, "often", OFTEN)), field("From party level", nIn(p, "level", 1, 99))),
    example,
    group("What it adds", h("div", { class: "dim" }, tr("Each find rolls its own number between the two. Use a number below 0 to take something away.")), rowsEditor(p, () => show())),
    group("Where it can appear", fitsEditor(p, () => show())),
    row(field("Changes the price by %", nIn(p, "price", -100, 1000)), field("Raises the rarity to", sel(p, "rarityId", typeSelOpts("itemRarities", tr("(no change)")), () => show()))),
    group("Traits (optional)", traitsEditor(p, tr("No traits. It only adds the stats above."), { gear: true, about: tr("What the hero also gets while wearing it. Items don't use these.") })),
  );
  box.addEventListener("change", (e: any) => { if (e.target.closest(".trait-row")) show(); });
  show();
}

// ------------------------------------------------------------ the ready-made ones

function openPartGallery(onAdd: (id: number) => void): void {
  const all = builtInParts().map((p) => {
    const here = portPart(S.proj, p, false), traits = (here.traits || []).map((t) => traitWords(S.proj, t));
    const fits = p.fits.item ? tr("Items") : [p.fits.weapon ? tr("Weapons") : "", p.fits.armor ? tr("Armor") : ""].filter(Boolean).join(" + ");
    return { p, facts: [...here.rows.map((r) => rowWords(S.proj, r)), ...traits], fits, color: rarityColor(S.proj, here) };
  });
  const grid = h("div", { class: "anim-cards state-cards" });
  const add = (some: any[]) => {
    const n = some.filter((p) => !hasPart(S.proj, p)).length, id = addBuiltInParts(S.proj, some);
    if (!id) return;
    touch(); onAdd(id); redraw();
    flashStatus((n > 1 ? tr("Added {n} prefixes and suffixes", { n }) : tr("Added {n}", { n })));
  };
  function redraw() {
    const cards = (place: string, title: string) => [h("div", { class: "anim-cards-head" }, title), ...all.filter((x) => x.p.place === place).map((x) => {
      const has = hasPart(S.proj, x.p);
      return h("button", { type: "button", class: "anim-card state-card part-card", title: has ? tr("It is in this game") : tr("Add it to this game"), onclick: () => add([x.p]) },
        h("span", { class: "anim-card-name", style: x.color ? "color:" + x.color : null }, x.p.name), h("span", { class: "state-card-fact" }, x.facts.join(", ")),
        h("span", { class: "state-card-fact" }, (x.p.level > 1 ? tr("{fits} · from level {level}", { fits: x.fits, level: x.p.level }) : x.fits)), h("span", { class: "anim-card-mark" }, has ? tr("✓ in this game") : ""));
    })];
    grid.replaceChildren(...cards("before", tr("Prefixes")), ...cards("after", tr("Suffixes")));
  }
  redraw();
  modal({
    title: "Built-in prefixes and suffixes", class: "anim-gallery", dialogKeys: true,
    content: h("div", null, h("div", { class: "dim", style: "margin-bottom:10px" }, tr("Click one to add it, or add them all. You can change every one of them afterwards.")), grid),
    buttons: [{ label: "Add them all", primary: true, onClick(close: any) { add(builtInParts()); close(); } }, { label: "Close" }],
  });
}

// -------------------------------------------------------------------- the page

const listTab = () => listFormTab({
  kind: "gearParts",
  list: () => rulesOf(S.proj).list,
  allowEmpty: true,
  blank: () => ({ id: 0, name: "Shiny", place: "before", fits: { weapon: true, armor: true }, rows: [{ stat: "atk", from: 1, to: 4 }], often: 12, level: 1, price: 20, rarityId: 0, traits: [] }),
  groupOf: (p: any) => (p.place === "after" ? "Suffixes" : "Prefixes"),
  groupOrder: (names: string[]) => names.sort(),
  extra: (show: any) => [h("button", { class: "mini", title: tr("See the ready-made prefixes and suffixes and add some to this game"),
    onclick: () => openPartGallery((id) => show(rulesOf(S.proj).list.find((p) => p.id === id))) }, tr("Built-in…"))],
  form,
});

function oftenTab(): any {
  const r = rulesOf(S.proj), out = h("div", { class: "part-examples" }), look = { level: 10 };
  /** Ten finds, rolled by the same rules as the game's. */
  function roll() {
    const rows: any[] = [];
    let special = 0;
    for (let i = 0; i < 10; i++) {
      const kind = (["weapon", "armor", "armor", "weapon", "item"] as PartKind[])[i % 5], base = oneOf(entries(kind).filter(takesParts));
      if (!base) continue;
      const parts: RolledPart[] = rollParts(r, kind, base, undefined, look.level, Math.random);
      const piece = parts.length ? buildPiece(S.proj, r, kind, base, parts, 0) : null;
      if (piece) special++;
      rows.push(piece ? pieceWords(piece, kind) : h("div", { class: "part-example dim" }, base.name));
    }
    out.replaceChildren(h("div", { class: "dim" }, tr("{special} of these {n} are special.", { special, n: rows.length })), ...rows);
  }
  const line = (kind: PartKind, label: string) => row(field(tr("{label} with a prefix, %", { label }), nIn(r.chance[kind], "before", 0, 100)), field("… with a suffix, %", nIn(r.chance[kind], "after", 0, 100)));
  return h("div", { class: "dbform single" },
    hint("When a weapon, armor or item is found, won or given, the game rolls once for a prefix and once for a suffix. Heroes start with plain gear, and shops sell plain goods unless you say otherwise."),
    line("weapon", tr("Weapons")), line("armor", tr("Armor")), line("item", tr("Items")),
    hint("One chest, drop, reward or shop line can go its own way: look for “The usual chance” beside it (“Plain” in a shop). A weapon, armor or item can also be left out for good, at the bottom of its own page."),
    group("Try it", h("div", { "data-draft": "" }, row(field("Party level", nIn(look, "level", 1, 99)), h("button", { type: "button", class: "primary", onclick: roll }, tr("Find ten things")))), out));
}

export function partsTab(): any {
  const page = h("div", { class: "parts-page" });
  function redraw() {
    const now = { on: !!(S.proj as any).gearParts && (S.proj as any).gearParts.on };
    const on = chk(now, "on");
    on.addEventListener("change", () => { rulesOf(S.proj).on = now.on; touch(); redraw(); });
    page.replaceChildren(h("div", { class: "parts-switch" }, ticks(tick("Use prefixes and suffixes in this game", on,
      "Loot can turn up as “Jagged Iron Sword of the Bear”, with better stats. Your game needs none of this to work, and you can turn it off again at any time."))));
    if (!now.on) return;
    if (!rulesOf(S.proj).list.length) {
      page.append(h("div", { class: "parts-start" }, h("p", null, tr("There are none yet. Start with the ready-made ones, then change what you like.")),
        h("div", { class: "frow" }, h("button", { type: "button", class: "primary", onclick() { addBuiltInParts(S.proj, builtInParts()); touch(); redraw(); } }, tr("Add the ready-made ones ({n})", { n: builtInParts().length })),
          h("button", { type: "button", onclick() { rulesOf(S.proj).list.push({ id: 1, name: "Jagged", place: "before", fits: { weapon: true }, rows: [{ stat: "atk", from: 1, to: 4 }], often: 12, level: 1, price: 20, traits: [] }); touch(); redraw(); } }, tr("Start with one of my own")))));
      return;
    }
    page.append(subTabs("parts", [{ label: tr("Prefixes and suffixes"), build: listTab }, { label: tr("How often"), build: oftenTab }]));
  }
  redraw();
  return page;
}
