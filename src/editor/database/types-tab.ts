/* RPGAtlas — src/editor/database/types-tab.ts
   The Database "Types" tab (element / skill / weapon / armor / equipment /
   currency / enemy-category / item-rarity columns) plus the generic
   name-list tabs used for Switches and Variables.
   Verbatim move from the editor monolith (Phase 1 Stage C, Package 3):
   logic unchanged, closure vars routed through editor-state.ts.
   Copyright (C) 2026 RPGAtlas contributors — GPL-3.0-or-later (see LICENSE). */
/* eslint-disable @typescript-eslint/no-explicit-any */

import { t as tr } from "../i18n";
import { RA, editorState as S } from "../editor-state";
import { countOfType, kindOfType, MAX_PER_TYPE } from "../../shared/equip-slots";
import { rarityTint } from "../../shared/rarity";
import { h, field, sel, tick } from "../dom";
import { touch } from "../persistence";
import { openEventSearcher } from "../tools/event-searcher";

// A unique string key for a new element / skill type, kept stable so that
// renaming or reordering never breaks references stored on skills & traits.
function uniqueTypeKey(prefix: any, list: any) {
  let n = list.length + 1, key: any;
  do { key = prefix + n; n++; } while (list.some((e: any) => e.key === key));
  return key;
}

function typeColumn(list: any, label: any, blank: any, lockedNote?: any, more?: (entry: any) => any) {
  const col = h("div", { class: "types-col" });
  col.appendChild(h("div", { class: "types-col-head" }, label));
  const rows = h("div", { class: "types-rows" });
  function redraw() {
    rows.innerHTML = "";
    list.forEach((entry: any, i: any) => {
      const num = h("span", { class: "types-num" }, String(i + 1).padStart(2, "0"));
      const input = h("input", { type: "text", value: entry.name || "",
        oninput(ev: any) { entry.name = ev.target.value; touch(); } });
      const del = h("button", {
        class: "mini danger", title: tr("Delete"), "aria-label": tr("Delete {n}", { n: entry.name || "entry" }),
        onclick() {
          if (list.length <= 1) { alert(tr("Keep at least one entry.")); return; }
          list.splice(i, 1); touch(); redraw();
        },
      }, "✕");
      rows.appendChild(h("div", { class: "types-row" }, num, input, del));
      if (more) rows.appendChild(more(entry));
    });
  }
  redraw();
  col.appendChild(rows);
  col.appendChild(h("button", { class: "mini types-add",
    onclick() { list.push(blank()); touch(); redraw(); } }, tr("+ Add")));
  if (lockedNote) col.appendChild(h("div", { class: "dim" }, lockedNote));
  return col;
}

/** What an equipment type holds, and how many of it a hero can wear. */
function slotSettings(entry: any) {
  const holds = { v: kindOfType(entry) }, count = { v: countOfType(entry) };
  const kinds: any = [{ v: "weapon", l: tr("Holds a weapon") }, { v: "armor", l: tr("Holds armor") }];
  kinds.stringValues = true;
  const counts = Array.from({ length: MAX_PER_TYPE }, (_, i) => ({ v: i + 1, l: i ? tr("Wear {n}", { n: i + 1 }) : tr("Wear one") }));
  return h("div", { class: "types-row types-more" },
    sel(holds, "v", kinds, () => { entry.holds = holds.v; }),
    sel(count, "v", counts, () => { if (count.v > 1) entry.count = count.v; else delete entry.count; }));
}

/** The color of the names of such items, or none. */
function rarityLook(entry: any) {
  const color = h("input", { type: "color", title: tr("The color of these items' names in the game"), "aria-label": tr("Color of {name}", { name: entry.name }),
    oninput(ev: any) { entry.color = ev.target.value; on.checked = true; touch(); } });
  const on = h("input", { type: "checkbox", onchange() { entry.color = on.checked ? color.value : ""; touch(); } });
  const tint = rarityTint(S.proj, entry);
  color.value = tint || "#ffffff";
  on.checked = !!tint;
  return h("div", { class: "types-row types-more" }, tick("Colored name", on), color);
}

export function typesTab() {
  const t = S.proj.system.types;
  const box = h("div", { class: "dbform single" });
  box.appendChild(h("div", { class: "dim", style: "margin-bottom:10px" },
    tr("Define the categories your game uses. Elements drive resistances (set them on Classes ▸ Traits and pick one per skill). Skill types label the three combat classes — only Physical, Magical and Heal affect the damage formula. Weapon and armor types decide who can use what (Actors and Classes ▸ Equipment). Equipment types are the slots of the Equip menu: add one and every hero can wear something there. Currency types and enemy categories are planning labels for your game's money and monster families. Item rarities color the names of your loot. Renaming or reordering is always safe.")));
  const cols = h("div", { class: "types-cols" });
  cols.appendChild(typeColumn(t.elements, tr("Elements"),
    () => ({ key: uniqueTypeKey("elem", t.elements), name: "New Element" })));
  cols.appendChild(typeColumn(t.skillTypes, tr("Skill Types"),
    () => ({ key: uniqueTypeKey("stype", t.skillTypes), name: "New Type" }),
    tr("Extra skill types beyond the first three are labels only.")));
  cols.appendChild(typeColumn(t.weaponTypes, tr("Weapon Types"),
    () => ({ id: RA.nextId(t.weaponTypes), name: "New Weapon Type" })));
  cols.appendChild(typeColumn(t.armorTypes, tr("Armor Types"),
    () => ({ id: RA.nextId(t.armorTypes), name: "New Armor Type" })));
  cols.appendChild(typeColumn(t.equipTypes, tr("Equipment Types"),
    () => ({ id: RA.nextId(t.equipTypes), name: "New Slot" }),
    tr("To take a slot away from some heroes, untick it in Classes or Actors ▸ Equipment."), slotSettings));
  cols.appendChild(typeColumn(t.currencyTypes, tr("Currency Types"),
    () => ({ id: RA.nextId(t.currencyTypes), name: "New Currency" })));
  cols.appendChild(typeColumn(t.enemyCategories, tr("Enemy Categories"),
    () => ({ id: RA.nextId(t.enemyCategories), name: "New Category" })));
  cols.appendChild(typeColumn(t.itemRarities, tr("Item Rarities"),
    () => ({ id: RA.nextId(t.itemRarities), name: "New Rarity" }), undefined, rarityLook));
  box.appendChild(cols);
  return box;
}

export function nameListTab(key: any, prefix: any, maxEntries: any) {
  // key is a runtime string ("switches" | "variables"); dynamic index of the
  // typed SystemData — kept `any` (tracked in the Stage D any-debt list).
  const names = (S.proj.system as any)[key];
  const box = h("div", { class: "dbform single namegrid" });
  const addBtn = h("button", { class: "namegrid-add" });

  function appendEntry(i: any) {
    const input = h("input", {
      type: "text",
      value: names[i],
      oninput(e: any) { names[i] = e.target.value; touch(); },
    });
    const uses = h("button", { class: "mini", title: tr("See everywhere this is used"), onclick(e: any) {
      e.preventDefault(); // it sits in the field's label
      openEventSearcher(key === "switches" ? "switch" : "var", i + 1);
    } }, "🔍");
    box.insertBefore(field(prefix + String(i + 1).padStart(3, "0"), h("div", { class: "namegrid-row" }, input, uses)), addBtn);
    return input;
  }

  function updateAddButton() {
    const atLimit = names.length >= maxEntries;
    addBtn.disabled = atLimit;
    addBtn.textContent = atLimit ? tr("Maximum {maxEntries} reached", { maxEntries }) : tr("Add New");
  }

  box.appendChild(addBtn);
  names.forEach((_: any, i: any) => appendEntry(i));
  addBtn.addEventListener("click", () => {
    if (names.length >= maxEntries) return;
    names.push("");
    const input = appendEntry(names.length - 1);
    updateAddButton();
    touch();
    requestAnimationFrame(() => {
      input.scrollIntoView({ block: "nearest" });
      input.focus();
    });
  });
  updateAddButton();
  return box;
}
