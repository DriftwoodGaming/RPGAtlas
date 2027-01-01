/* RPGAtlas — src/editor/database/shared.ts
   Shared helpers for the Database tabs: the generic list+form tab scaffold,
   name/icon field helpers, and the stat/trait constants the battler tabs use.
   Verbatim move from the editor monolith (Phase 1 Stage C, Package 3):
   logic unchanged, closure vars routed through editor-state.ts.
   Copyright (C) 2026 RPGAtlas contributors — GPL-3.0-or-later (see LICENSE). */
/* eslint-disable @typescript-eslint/no-explicit-any */

import { t as tr } from "../i18n";
import { Assets, RA, editorState as S } from "../editor-state";
import { h, tIn, sel, nIn, field, dbOpts, elementSelOpts } from "../dom";
import { traitLevel } from "../../shared/level-traits";
import { modal, confirmBox } from "../modals";
import { touch } from "../persistence";
import { flashStatus } from "../map-editor/status";
import { lazyPicture } from "../lazy-picture";
import { addProjectIcons } from "../icon-import";
import { iconGroups } from "../../shared/icon-names";
import { openEventSearcher, usedNote } from "../tools/event-searcher";
import { REF_LISTS, type RefKind } from "../../shared/project-refs";
import {
  sharedNumericFields, applyBulk, cloneEntries, writeDbClip, readDbClip, type BulkOp,
} from "./bulk";
import { entryExtras } from "./values-tab";

export const STAT_KEYS = ["mhp", "mmp", "atk", "def", "mat", "mdf", "agi", "luk"];
export const TRAIT_SKILL_TYPES = [
  { v: "phys", l: tr("Physical skills") },
  { v: "magic", l: tr("Magical skills") },
  { v: "heal", l: tr("Healing skills") },
];

export function skillTypeTraitOpts() {
  const st = RA.typeList(S.proj, "skillTypes");
  const o: any = TRAIT_SKILL_TYPES.map((d) => {
    const f = st.find((s: any) => s.key === d.v);
    return { v: d.v, l: f ? tr("{name} skills", { name: f.name }) : d.l };
  });
  o.stringValues = true;
  return o;
}

export function traitDefault(type: any) {
  if (type === "element") return { type, key: (RA.typeList(S.proj, "elements")[0] || { key: "physical" }).key, value: 100 };
  if (type === "state") return { type, key: String(S.proj.states[0] ? S.proj.states[0].id : 1), value: 100 };
  if (type === "skill") return { type, key: "phys", value: 100 };
  if (type === "equip") return { type, key: "weapon", value: S.proj.weapons[0] ? S.proj.weapons[0].id : 0 };
  if (type === "special") return { type, key: "critChance", value: 5 };
  return { type: "param", key: "atk", value: 100 };
}

// ---------------------------------------------------------------------------
// The shared traits editor (Project Compass M3·B): one builder for Classes,
// Enemies, and States. Extends the classic key dropdowns with the M3·B
// prefixed keys — attack elements, on-attack/resist states, skill grant/seal,
// equip lock/seal, and debuff chances — in plain language.
// ---------------------------------------------------------------------------

/** `gear`: the traits are a weapon's or armor's. `about` comes first in the note on
 *  top. `levels`: whoever has them gains levels, so each can start at one. */
export interface TraitsOptions { gear?: boolean; about?: string; levels?: boolean }

/** "From level" for one trait. A trait that always counts has no level in the file. */
function traitLevelField(t: any): any {
  const now = {
    get level() { return traitLevel(t); },
    set level(v: number) {
      const level = Math.min(99, traitLevel({ level: v }));
      if (level > 1) t.level = level; else delete t.level;
      fld.classList.toggle("later", level > 1);
    },
  };
  const fld = field("From level", nIn(now, "level", 1, 99));
  fld.classList.add("trait-level");
  fld.classList.toggle("later", now.level > 1);
  fld.title = tr("The level at which this trait starts to count. 1 = from the beginning.");
  return fld;
}

function traitKeyOptions(t: any, gear = false) {
  if (t.type === "param") {
    const opts: any = STAT_KEYS.map((k) => ({ v: k, l: k.toUpperCase() }));
    for (const k of STAT_KEYS) opts.push({ v: "debuff:" + k, l: tr("Debuff chance: {toUpperCase}", { toUpperCase: k.toUpperCase() }) });
    opts.stringValues = true;
    return opts;
  }
  if (t.type === "element") {
    const opts: any = elementSelOpts();
    const base = opts.slice();
    for (const e of base) opts.push({ v: "attack:" + e.v, l: tr("Attack element: {l}", { l: e.l }) });
    for (const e of base) opts.push({ v: "absorb:" + e.v, l: tr("Healed by: {l}", { l: e.l }) });
    opts.stringValues = true;
    return opts;
  }
  if (t.type === "state") {
    const base = dbOpts(S.proj.states);
    const opts: any = base.map((s: any) => ({ ...s, group: tr("Chance to catch it") }));
    for (const s of base) opts.push({ v: "resist:" + s.v, l: tr("Resist: {l}", { l: s.l }), group: tr("Never catches it") });
    for (const s of base) opts.push({ v: "attack:" + s.v, l: tr("Inflict on attack: {l}", { l: s.l }), group: tr("Its attacks can cause it") });
    for (const s of base) opts.push({ v: "touch:" + s.v, l: tr("Hitting it can cause: {l}", { l: s.l }), group: tr("Hitting it up close can cause it") });
    for (const s of base) opts.push({ v: "start:" + s.v, l: tr("Starts battles with: {l}", { l: s.l }), group: tr("Has it in every battle") });
    opts.stringValues = true;
    return opts;
  }
  if (t.type === "skill") {
    const opts: any = skillTypeTraitOpts();
    for (const st of RA.typeList(S.proj, "skillTypes")) {
      opts.push({ v: "addType:" + st.key, l: tr("Grant type: {name}", { name: st.name }) });
      opts.push({ v: "sealType:" + st.key, l: tr("Seal type: {name}", { name: st.name }) });
    }
    for (const s of S.proj.skills) {
      opts.push({ v: "add:" + s.id, l: tr("Grant skill: {name}", { name: s.name }) });
      opts.push({ v: "seal:" + s.id, l: tr("Seal skill: {name}", { name: s.name }) });
    }
    opts.stringValues = true;
    return opts;
  }
  if (t.type === "equip") {
    const slots = RA.typeList(S.proj, "equipTypes");
    const opts: any = gear ? [] : [
      { v: "weapon", l: tr("Weapon"), group: tr("Can only use these") }, { v: "armor", l: tr("Armor"), group: tr("Can only use these") },
      { v: "lock:weapon", l: tr("Lock every weapon slot"), group: tr("Can't change what is worn") },
      { v: "lock:armor", l: tr("Lock every armor slot"), group: tr("Can't change what is worn") },
    ];
    for (const s of slots) opts.push({ v: "lock:slot:" + s.id, l: (gear ? tr("Can't be changed: {name}", { name: s.name }) : tr("Lock slot: {name}", { name: s.name })), group: tr("Can't change what is worn") });
    const empty = gear ? tr("Needs a slot empty") : tr("Can't use the slot at all");
    for (const s of slots) opts.push({ v: "seal:slot:" + s.id, l: (gear ? tr("Keeps empty: {name}", { name: s.name }) : tr("Seal slot: {name}", { name: s.name })), group: empty });
    opts.push({ v: "seal:weapon", l: gear ? tr("Keeps empty: every weapon slot") : tr("Seal every weapon slot"), group: empty },
      { v: "seal:armor", l: gear ? tr("Keeps empty: every armor slot") : tr("Seal every armor slot"), group: empty });
    opts.stringValues = true;
    return opts;
  }
  // A piece of gear can't open the second hand it would be held in.
  const opts: any = RA.TRAIT_SPECIALS.filter((s: any) => !gear || s.v !== "dualWield");
  opts.stringValues = true;
  return opts;
}

function traitValueLabel(t: any) {
  const key = String(t.key || "");
  if (t.type === "equip") return tr("(always on)");
  if (t.type === "param") return key.startsWith("debuff:") ? tr("Debuff chance %") : tr("Stat rate %");
  if (t.type === "element") return key.startsWith("attack:") ? tr("(always on)") : key.startsWith("absorb:") ? tr("% of the damage heals") : tr("Damage taken %");
  if (t.type === "state") {
    if (key.startsWith("resist:")) return tr("(immune)");
    if (key.startsWith("start:")) return tr("(always on)");
    if (key.startsWith("touch:")) return tr("Chance %");
    if (key.startsWith("attack:")) return tr("Inflict chance %");
    return tr("Infliction chance %");
  }
  if (t.type === "skill") {
    if (/^(add|seal|addType|sealType):/.test(key)) return tr("(always on)");
    return tr("Power rate %");
  }
  return tr("Value %");
}

/** Build the trait-list editor for any record with a `traits` array (M3·B:
 *  shared by Classes, Enemies, and States). `emptyNote` is the friendly line
 *  shown when the list is empty. */
export function traitsEditor(e: any, emptyNote: string, more: TraitsOptions = {}) {
  e.traits = Array.isArray(e.traits) ? e.traits : [];
  const p = h("div");
  const traitBox = h("div", { class: "trait-list" });
  function redrawTraits() {
    traitBox.innerHTML = "";
    e.traits.forEach((t: any, i: any) => {
      const typeOpts: any = RA.TRAIT_TYPES.slice();
      typeOpts.stringValues = true;
      const typeSelect = sel(t, "type", typeOpts, (type: any) => {
        Object.assign(t, traitDefault(type)); // its level stays
        if (more.gear && type === "equip") Object.assign(t, { key: "seal:slot:" + (RA.typeList(S.proj, "equipTypes")[1] || { id: 1 }).id, value: 100 });
        redrawTraits();
      });
      const keySelect = sel(t, "key", traitKeyOptions(t, more.gear), () => {
        if (t.type === "equip") {
          const db = t.key === "armor" ? S.proj.armors : S.proj.weapons;
          if (!String(t.key).includes(":") && !db.some((item: any) => item.id === Number(t.value))) {
            t.value = db[0] ? db[0].id : 0;
          }
          redrawTraits();
        } else {
          // 5% of the usual chance would be an odd start for these.
          if (/^unleash/.test(t.key)) t.value = 150;
          redrawTraits();
        } // value label/control can change with the key
      });
      let valueControl;
      const key = String(t.key || "");
      if (t.type === "equip" && !key.includes(":")) {
        const db = t.key === "armor" ? S.proj.armors : S.proj.weapons;
        valueControl = field("Allowed item", sel(t, "value", dbOpts(db, "(none)")));
      } else if (t.type === "special" && (t.key === "attackSkill" || t.key === "fallSkill")) {
        // The value of these is a skill id, not a percent.
        valueControl = field("Skill", sel(t, "value", dbOpts(S.proj.skills)));
      } else if (traitValueLabel(t).startsWith("(")) {
        // Presence-only rows (grants, seals, locks, resists): keep value 100.
        t.value = 100;
        valueControl = field("Effect", h("span", { class: "dim" }, traitValueLabel(t)));
      } else {
        const max = t.type === "special" && t.key === "critChance" ? 100 : 999;
        valueControl = field(traitValueLabel(t), nIn(t, "value", -999, max));
      }
      const controls = h("div", { class: "trait-actions" },
        h("button", {
          class: "mini", title: tr("Move trait up"), "aria-label": tr("Move trait up"),
          ...(i === 0 ? { disabled: "" } : {}),
          onclick() {
            if (i <= 0) return;
            const [moved] = e.traits.splice(i, 1); e.traits.splice(i - 1, 0, moved);
            touch(); redrawTraits();
          },
        }, "↑"),
        h("button", {
          class: "mini", title: tr("Move trait down"), "aria-label": tr("Move trait down"),
          ...(i === e.traits.length - 1 ? { disabled: "" } : {}),
          onclick() {
            if (i >= e.traits.length - 1) return;
            const [moved] = e.traits.splice(i, 1); e.traits.splice(i + 1, 0, moved);
            touch(); redrawTraits();
          },
        }, "↓"),
        h("button", {
          class: "mini danger", title: tr("Delete trait"), "aria-label": tr("Delete trait"),
          onclick() { e.traits.splice(i, 1); touch(); redrawTraits(); },
        }, tr("Delete")),
      );
      traitBox.appendChild(h("div", { class: "trait-row" + (more.levels ? " with-level" : "") },
        more.levels ? traitLevelField(t) : null,
        field("Trait type", typeSelect), field("Target", keySelect), valueControl, controls));
    });
    if (!e.traits.length) {
      traitBox.appendChild(h("div", { class: "dim trait-empty" }, emptyNote));
    }
    traitBox.appendChild(h("div", { class: "trait-add" },
      h("button", {
        class: "mini",
        onclick() { e.traits.push(traitDefault("param")); touch(); redrawTraits(); },
      }, tr("+ Add trait")),
      more.levels && e.traits.some((t: any) => traitLevel(t) > 1) ? h("button", {
        class: "mini", title: tr("Put the traits in the order they are gained"),
        onclick() { e.traits.sort((a: any, b: any) => traitLevel(a) - traitLevel(b)); touch(); redrawTraits(); },
      }, tr("Sort by level")) : null));
  }
  redrawTraits();
  p.appendChild(h("div", { class: "dim" },
    [
      more.about ? tr(more.about) : "",
      tr("Rates use 100% as normal, 50% as half, and 0% as immunity. Multiple matching rates multiply."),
      more.levels ? tr("“From level” is when a trait starts to count: at 10, a hero has it from level 10 on, and not at level 9.") : "",
      more.gear ? "" : tr("Naming a weapon or armor they can use leaves out all the others."),
    ].filter(Boolean).join(" ")));
  p.appendChild(traitBox);
  return p;
}

// Sub-tabs (post-1.0 UX): a horizontal tab strip that splits a big tab's
// content into digestible panels inside the main section. `key` remembers the
// active sub-tab for the whole session, so switching entries, leaving the tab,
// or an undo-refresh rebuild all land back on the same panel. Builders run
// fresh on every activation — the same contract as the main dbTabs show().
const subTabMemory = new Map<string, number>();

/** The next time these tabs are built, start on this one. */
export function openOnSubTab(key: string, index: number) { subTabMemory.set(key, index); }
export function subTabs(key: string, tabs: Array<{ label: string; build: () => any }>) {
  const bar = h("div", { class: "dbsubtabs" });
  const body = h("div", { class: "dbsubbody" });
  function show(i: number) {
    subTabMemory.set(key, i);
    bar.querySelectorAll("button").forEach((b: any, bi: any) => b.classList.toggle("sel", bi === i));
    body.innerHTML = "";
    body.appendChild(tabs[i].build());
  }
  tabs.forEach((t, i) => bar.appendChild(h("button", { type: "button", onclick: () => show(i) }, t.label)));
  show(Math.min(subTabMemory.get(key) || 0, tabs.length - 1));
  return h("div", { class: "dbsubwrap" }, bar, body);
}

/** The next list tab built starts on this entry (openDatabase's entryId). */
let openOnEntry: number | null = null;
export function selectEntryOnOpen(id: number) { openOnEntry = id; }

/** listFormTab kinds whose entries other things point at. */
const REF_KIND_OF = Object.fromEntries(
  Object.entries(REF_LISTS).map(([kind, meta]) => [meta.list, kind])) as Record<string, RefKind | undefined>;

export function listFormTab(spec: any) {
  // spec: {list(), blank(), form(e, box), kind?, reorderable?, allowEmpty?,
  //        groupOf?(e): its heading, for a "show only" list; extra?(show, current): more buttons;
  //        removed?(): entries were deleted;
  //        pictureOf?(e): {key, paint()}, a small picture painted when its row is seen}
  // Stage E upgrades: a search box filters the list; per-row checkboxes drive
  // multi-select bulk actions (Bulk Edit / Duplicate / Copy / Delete); Copy/
  // Paste use a cross-project clipboard keyed by `spec.kind`.
  const kind = spec.kind || "misc";
  const refKind = REF_KIND_OF[kind];
  const wrap = h("div", { class: "dbtab" });
  const listEl = h("ul", { class: "dblist" });
  const formEl = h("div", { class: "dbform" });
  const bulkBar = h("div", { class: "dbbulk", style: "display:none" });
  let cur: any = null;
  let filter = "", group = "";
  const checked = new Set<any>();

  function matches(e: any) {
    if (group && spec.groupOf(e) !== group) return false;
    if (!filter) return true;
    const q = filter.toLowerCase();
    return String(e.id).includes(q) || String(e.name || "").toLowerCase().includes(q);
  }
  function checkedList() { return spec.list().filter((e: any) => checked.has(e)); }

  // Runs on every key typed in a name box, so rows are kept and only what
  // changed is written: rebuilding hundreds of rows per key is felt.
  const rowOf = new Map<any, any>();
  let current: any[] = [];
  function rowFor(e: any) {
    let r = rowOf.get(e);
    if (!r) {
      const box = h("input", { type: "checkbox", class: "db-entry-check",
        title: tr("Select for bulk actions"),
        onclick(ev: any) {
          ev.stopPropagation();
          if (ev.target.checked) checked.add(e); else checked.delete(e);
          redrawBulk();
        } });
      const id = h("span", { class: "db-entry-id" }), name = h("span");
      const li = h("li", { onclick() { cur = e; redrawList(); redrawForm(); } }, box, id, name);
      r = { li, box, id, name, icon: null, iconAt: null };
      rowOf.set(e, r);
    }
    const put = (el: any, text: string) => { if (el.textContent !== text) el.textContent = text; };
    put(r.id, e.id + ":");
    put(r.name, String(e.name || "—"));
    r.li.className = e === cur ? "sel" : "";
    r.box.checked = checked.has(e);
    const pic = spec.pictureOf ? spec.pictureOf(e) : null;
    const iconAt = pic ? pic.key : e.icon == null ? null : e.icon + "/" + Assets.ICON_COUNT;
    if (iconAt !== r.iconAt) {
      if (r.icon) r.icon.remove();
      r.icon = pic ? lazyPicture("db-entry-pic", pic.paint) : e.icon == null ? null : Assets.iconSpan(e.icon, "db-entry-icon");
      if (r.icon) r.li.insertBefore(r.icon, r.name);
      r.iconAt = iconAt;
    }
    return r.li;
  }
  function redrawList() {
    // drop stale checkbox refs (deleted entries)
    for (const e of [...checked]) if (!spec.list().includes(e)) checked.delete(e);
    const shown = spec.list().filter(matches);
    const rows = shown.map(rowFor);
    if (!shown.length) {
      rows.push(h("li", { class: "db-empty dim" },
        filter ? tr("No entries match “{filter}”.", { filter }) : group ? tr("Nothing under this heading.") : tr("No entries yet.")));
    }
    if (rows.length !== current.length || rows.some((li: any, i: number) => li !== current[i])) {
      listEl.replaceChildren(...rows);
      current = rows;
    }
    redrawGroups();
    redrawBulk();
  }
  // The headings in use, as a "show only" list above the entries.
  const groupBox = spec.groupOf ? h("select", { class: "db-group", title: tr("Show only one kind"), "aria-label": tr("Show only one kind"),
    onchange(e: any) { group = e.target.value; redrawList(); } }) : null;
  let groupsShown = "";
  function redrawGroups() {
    if (!groupBox) return;
    const counts = new Map<string, number>();
    for (const e of spec.list()) { const g = spec.groupOf(e); counts.set(g, (counts.get(g) || 0) + 1); }
    const names = spec.groupOrder([...counts.keys()]), id = JSON.stringify(names.map((g: string) => [g, counts.get(g)]));
    if (id === groupsShown) return;
    groupsShown = id;
    if (group && !counts.has(group)) { group = ""; queueMicrotask(redrawList); }
    groupBox.replaceChildren(h("option", { value: "" }, tr("All ({n})", { n: spec.list().length })), ...names.map((g: string) => h("option", { value: g }, tr(g) + " (" + counts.get(g) + ")")));
    groupBox.value = group;
  }
  function redrawForm() {
    formEl.innerHTML = "";
    if (!cur) return;
    spec.form(cur, formEl, () => { redrawList(); });
    entryExtras(kind, cur, formEl);
  }

  function redrawBulk() {
    const sel = checkedList();
    const n = sel.length;
    bulkBar.innerHTML = "";
    bulkBar.style.display = n ? "" : "none";
    if (!n) return;
    bulkBar.appendChild(h("span", { class: "dbbulk-count" }, tr("{n} selected", { n })));
    bulkBar.appendChild(h("button", { class: "mini", title: tr("Adjust a shared numeric field on all selected"),
      onclick: () => openBulkEdit(sel) }, tr("Bulk Edit…")));
    bulkBar.appendChild(h("button", { class: "mini", title: tr("Duplicate the selected entries"),
      onclick: () => duplicate(sel) }, tr("Duplicate")));
    bulkBar.appendChild(h("button", { class: "mini", title: tr("Copy to the cross-project clipboard"),
      onclick: () => { writeDbClip(kind, sel); flashStatus(tr("Copied {n} {kind} to clipboard", { n, kind })); } }, tr("Copy")));
    bulkBar.appendChild(h("button", { class: "mini danger", title: tr("Delete the selected entries"),
      onclick: () => bulkDelete(sel) }, tr("Delete")));
    bulkBar.appendChild(h("button", { class: "mini", title: tr("Clear selection"),
      onclick: () => { checked.clear(); redrawList(); } }, tr("Clear")));
  }

  function duplicate(sel: any[]) {
    if (!sel.length) return;
    const clones = cloneEntries(sel, spec.list());
    spec.list().push(...clones);
    checked.clear(); cur = clones[0]; touch(); redrawList(); redrawForm();
    flashStatus((clones.length > 1 ? tr("Duplicated {n} entries", { n: clones.length }) : tr("Duplicated {n} entry", { n: clones.length })));
  }
  function bulkDelete(sel: any[]) {
    if (!sel.length) return;
    const arr = spec.list();
    if (spec.allowEmpty !== true && arr.length - sel.length < 1) { alert(tr("Keep at least one entry.")); return; }
    confirmBox((sel.length > 1 ? tr("Delete {n} selected entries?", { n: sel.length }) : tr("Delete {n} selected entry?", { n: sel.length })), () => {
      spec.list().splice(0, arr.length, ...arr.filter((e: any) => !checked.has(e)));
      checked.clear();
      if (!spec.list().includes(cur)) cur = spec.list()[0] || null;
      if (spec.removed) spec.removed();
      touch(); redrawList(); redrawForm();
    });
  }
  function pasteClip() {
    const clip = readDbClip();
    if (!clip) { flashStatus(tr("Clipboard is empty — Copy some entries first")); return; }
    if (clip.kind !== kind) { flashStatus(tr("Clipboard holds {kind}, not {kind2}", { kind: clip.kind, kind2: kind })); return; }
    const clones = cloneEntries(clip.entries, spec.list());
    spec.list().push(...clones);
    cur = clones[0]; touch(); redrawList(); redrawForm();
    flashStatus(tr("Pasted {n} {kind}", { n: clones.length, kind }));
  }

  function openBulkEdit(sel: any[]) {
    const fields = sharedNumericFields(sel);
    if (!fields.length) { alert(tr("The selected entries share no numeric fields to edit.")); return; }
    const work: any = { field: fields[0], op: "set", value: 0 };
    const content = h("div", null,
      h("p", { class: "dim", style: "margin:0 0 8px" }, (sel.length > 1 ? tr("Apply to {n} selected entries.", { n: sel.length }) : tr("Apply to {n} selected entry.", { n: sel.length }))),
      field("Field", sel2(work, "field", fields.map((f) => ({ v: f, l: f })))),
      row(field("Operation", sel2(work, "op", [
        { v: "set", l: tr("Set to") }, { v: "add", l: tr("Add") }, { v: "mul", l: tr("Multiply by") }])),
        field("Value", nIn(work, "value", -99999, 99999, 0.1))));
    modal({
      title: "Bulk Edit", content, dialogKeys: true,
      buttons: [
        { label: "Apply", primary: true, onClick(c: any) {
          const n = applyBulk(sel, work.field, work.op as BulkOp, Number(work.value) || 0);
          touch(); redrawList(); redrawForm(); c();
          flashStatus((n > 1 ? tr("Updated {field} on {n} entries", { field: work.field, n }) : tr("Updated {field} on {n} entry", { field: work.field, n })));
        } },
        { label: "Cancel" },
      ],
    });
  }

  const search = h("input", { type: "search", class: "dbsearch", placeholder: tr("Search…"), spellcheck: "false",
    oninput(e: any) { filter = e.target.value; redrawList(); },
    // Keyboard navigation (Stage F): ↑/↓ from the search box walk the filtered
    // list without leaving the field, so search → arrow → edit needs no mouse.
    onkeydown(e: any) {
      if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
      e.preventDefault();
      const shown = spec.list().filter(matches);
      if (!shown.length) return;
      const i = shown.indexOf(cur);
      const next = i < 0 ? 0 : Math.max(0, Math.min(shown.length - 1, i + (e.key === "ArrowDown" ? 1 : -1)));
      cur = shown[next];
      redrawList(); redrawForm();
      const selRow = listEl.querySelector("li.sel");
      if (selRow) selRow.scrollIntoView({ block: "nearest" });
    } });

  const btns = h("div", { class: "dbbtns" },
    h("button", { onclick() {
      const e = spec.blank();
      e.id = RA.nextId(spec.list());
      if (group) { group = ""; groupBox.value = ""; }
      spec.list().push(e);
      cur = e; touch(); redrawList(); redrawForm();
      listEl.querySelector("li.sel")?.scrollIntoView({ block: "nearest" }); // new ones land at the far end
    } }, tr("+ New")),
    h("button", { class: "mini", title: tr("Paste entries from the cross-project clipboard"), onclick: pasteClip }, tr("Paste")),
    h("button", { title: tr("Delete the selected entry"), onclick() {
      if (!cur) return;
      if (spec.allowEmpty !== true && spec.list().length <= 1) { alert(tr("Keep at least one entry.")); return; }
      confirmBox(tr("Delete \"{name}\"?{usedNote}", { name: cur.name, usedNote: usedNote(refKind, cur.id) }), () => {
        const arr = spec.list();
        arr.splice(arr.indexOf(cur), 1);
        cur = arr[0] || null;
        if (spec.removed) spec.removed();
        touch(); redrawList(); redrawForm();
      });
    } }, tr("Delete")),
    ...(spec.extra ? spec.extra((e: any) => { if (e) { cur = e; group = ""; if (groupBox) groupBox.value = ""; } redrawList(); redrawForm(); const li = listEl.querySelector("li.sel"); if (li) li.scrollIntoView({ block: "nearest" }); }, () => cur) : []),
    ...(refKind ? [h("button", { class: "mini db-uses", title: tr("See everywhere the selected entry is used"),
      onclick() { if (cur) openEventSearcher(refKind, cur.id); } }, tr("Where used?"))] : []),
    // Reorder buttons go last so on narrow toolbars they wrap onto their own
    // row as a pair instead of splitting the New/Paste/Delete group.
    ...(spec.reorderable ? [
      h("button", { class: "mini dbmove", title: tr("Move earlier"), onclick() {
        if (!cur) return;
        const arr = spec.list();
        const i = arr.indexOf(cur);
        if (i <= 0) return;
        const [moved] = arr.splice(i, 1);
        arr.splice(i - 1, 0, moved);
        touch(); redrawList(); redrawForm();
      } }, tr("↑ Move up")),
      h("button", { class: "mini dbmove", title: tr("Move later"), onclick() {
        if (!cur) return;
        const arr = spec.list();
        const i = arr.indexOf(cur);
        if (i < 0 || i >= arr.length - 1) return;
        const [moved] = arr.splice(i, 1);
        arr.splice(i + 1, 0, moved);
        touch(); redrawList(); redrawForm();
      } }, tr("↓ Move down")),
    ] : []),
  );
  cur = spec.list().find((e: any) => e.id === openOnEntry) || spec.list()[0] || null;
  openOnEntry = null;
  redrawList(); redrawForm();
  requestAnimationFrame(() => { const li = listEl.querySelector("li.sel"); if (li) li.scrollIntoView({ block: "nearest" }); });
  wrap.appendChild(h("div", { class: "dbside" }, search, groupBox, btns, bulkBar, listEl));
  wrap.appendChild(formEl);
  return wrap;
}

// Local aliases so the bulk-edit dialog can build bound selects/rows without
// colliding with the `sel` set names above.
function sel2(obj: any, key: any, options: any) { return sel(obj, key, options); }
function row(...kids: any[]) { return h("div", { class: "frow" }, ...kids); }

export function nameRefresher(e: any, redrawList: any) {
  const inp = tIn(e, "name");
  inp.addEventListener("input", redrawList);
  return inp;
}

export function iconPickerField(entry: any, redrawList: any) {
  if (entry.icon == null) entry.icon = 0;
  const preview = h("span", { class: "icon-preview-wrap" }, Assets.iconSpan(entry.icon, "icon-preview"));
  const use = (index: number) => {
    entry.icon = index;
    touch();
    redrawList();
    preview.innerHTML = "";
    preview.appendChild(Assets.iconSpan(index, "icon-preview"));
  };
  const button = h("button", { class: "icon-pick-button", onclick(ev: any) {
    ev.preventDefault();
    openIconPicker(entry.icon, use, use);
  } }, preview, h("span", null, tr("Choose Icon")));
  return h("div", { class: "fld icon-field" }, h("span", null, tr("Icon")), button);
}

/** A small button showing icon `current`; it opens the wall of icons. */
export const iconPickerFor = (current: number, onPick: (index: number) => void) =>
  h("button", { type: "button", class: "icon-pick-button", title: tr("Choose Icon"), onclick(ev: any) { ev.preventDefault(); openIconPicker(current, onPick); } }, Assets.iconSpan(current, "icon-preview"));

/** The wall of icons under their headings, with a search box and a button to add your
 *  own. `onAdded` hears about the first of the new ones; the wall stays open so it can
 *  be picked. */
export function openIconPicker(current: number, onPick: (index: number) => void, onAdded?: (index: number) => void) {
  const grid = h("div", { class: "icon-picker-grid" });
  const jumps = h("div", { class: "icon-picker-jumps" });
  const search = h("input", { type: "text", class: "icon-picker-search", placeholder: tr("Search icons: sword, fire, potion, key…"), "aria-label": tr("Search icons"), oninput: () => filter() });
  const none = h("p", { class: "dim", hidden: "" }, tr("No icon is called that. Try a shorter word."));
  const note = h("span", { class: "dim icon-picker-note" }, tr("Add 32×32 images or sheets arranged in 32×32 cells."));
  const input = h("input", {
    type: "file", accept: "image/png,image/webp,image/jpeg", multiple: "", hidden: "",
    async onchange(ev: any) {
      const files = Array.from(ev.target.files || []) as File[];
      ev.target.value = "";
      if (!files.length) return;
      try {
        const result = await addProjectIcons(S.proj, files, Assets);
        current = result.firstIndex;
        touch();
        if (onAdded) onAdded(current);
        search.value = "";
        renderGrid();
        toCurrent();
        note.textContent = (result.added === 1 ? tr("Added {added} icon and selected Icon {firstIndex}.", { added: result.added, firstIndex: result.firstIndex }) : tr("Added {added} icons and selected Icon {firstIndex}.", { added: result.added, firstIndex: result.firstIndex }));
        flashStatus((result.added === 1 ? tr("Added {added} custom icon", { added: result.added }) : tr("Added {added} custom icons", { added: result.added })));
      } catch (error: any) {
        alert(tr("Icons could not be added: {message}", { message: error.message }));
      }
    },
  });
  let groups: { head: HTMLElement; jump: HTMLElement; label: string; icons: { el: HTMLElement; name: string }[] }[] = [];
  function renderGrid() {
    grid.innerHTML = "";
    jumps.innerHTML = "";
    groups = iconGroups(RA, Assets.iconIds(), Assets.BASE_ICON_COUNT).map((g) => {
      const head = h("div", { class: "icon-picker-head" }, g.label);
      const jump = h("button", { type: "button", class: "small", onclick: () => head.scrollIntoView({ block: "start" }) }, g.label);
      jumps.appendChild(jump);
      grid.appendChild(head);
      return { head, jump, label: g.label.toLowerCase(), icons: g.icons.map(({ id, name }) => {
        const el = h("button", {
          class: "icon-choice" + (id === current ? " sel" : ""),
          title: name, "aria-label": name,
          onclick() { onPick(id); picker.close(); },
        }, Assets.iconSpan(id));
        el.firstChild.title = "";
        grid.appendChild(el);
        return { el, name: name.toLowerCase() };
      }) };
    });
    filter();
  }
  /** Show the icons with every word of the search in their name or heading. */
  function filter() {
    const words = search.value.toLowerCase().split(/\s+/).filter(Boolean);
    let shown = 0;
    for (const g of groups) {
      let any = false;
      for (const i of g.icons) {
        const fits = words.every((w: string) => i.name.includes(w) || g.label.includes(w));
        i.el.hidden = !fits;
        if (fits) { any = true; shown++; }
      }
      g.head.hidden = g.jump.hidden = !any;
    }
    none.hidden = shown > 0;
  }
  renderGrid();
  const toCurrent = () => grid.querySelector(".icon-choice.sel")?.scrollIntoView({ block: "center" });
  const picker = modal({
    title: "Choose Icon",
    content: h("div", { class: "icon-picker" },
      h("div", { class: "icon-picker-tools" }, search,
        h("button", { class: "primary", onclick() { input.click(); } }, tr("Add Icons…")), note, input),
      jumps, none, grid),
    wide: true,
    buttons: [{ label: "Cancel" }],
  });
  search.focus();
  toCurrent();
}
