/* RPGAtlas — src/engine/scenes/menu-items.ts
   The Items menu: the bag in tabs, with the party beside it. For an item the
   party panel shows what it would do for each hero; for a weapon or armor, who
   can wear it and whether it beats what they have on.
   GPL-3.0-or-later (see LICENSE). */

/* eslint-disable @typescript-eslint/no-explicit-any */

import { say as phrase } from "../../shared/words.js";
import { Assets } from "../../shared/deps.js";
import { el, esc, sysSe } from "../util.js";
import { ctx } from "../state/engine-context.js";
import { G, dbFor, invCount } from "../state/game-state.js";
import { classLine, faceHtml, fillTabs, hpMp, nameHtml, openFrame, pickList, type Row } from "./menu-frame.js";
import { itemEffect, vitalsAfter, wasteReason } from "./party-info.js";
import { gearRow, whatItDoes } from "./item-info.js";
import type { GearKind } from "../../shared/equip-slots.js";

interface Tab { key: "item" | "weapon" | "armor" | "keyItem"; label: string; icon: number }
const allTabs = (): Tab[] => [
  { key: "item", label: phrase("Items"), icon: 24 },
  { key: "weapon", label: phrase("Weapons"), icon: 48 },
  { key: "armor", label: phrase("Armor"), icon: 56 },
  { key: "keyItem", label: phrase("Key Items"), icon: 16 },
];

/** `use` applies one item to one hero and says whether it did anything. */
export async function itemsScene(use: (it: any, target: any) => unknown): Promise<void> {
  const frame = openFrame(phrase("Items"), 24, "itemscene");
  // Item categories (System tab): each tab can be hidden, and key items leave
  // the Items tab. Without them everything carried is in Items.
  const cats: any = ctx.proj.system.itemCategories;
  const TABS = allTabs();
  let tabs = TABS.filter((t) => (cats ? cats[t.key] !== false : t.key !== "keyItem"));
  if (!tabs.length) tabs = TABS.slice(0, 1);
  let tab = 0, focus: "bag" | "party" = "bag", bag: any[] = [];

  const left = el("div", "mn-panel");
  const list = pickList("mn-bag", {
    hover: () => focus === "bag",
    point() { toBag(); },
    pick() { toBag(); choose(); },
  });
  const empty = el("div", "mn-empty", phrase("Nothing here yet."));
  left.append(list.el, empty);
  const side = el("div", "mn-panel mn-side");
  const intro = el("div", "mn-intro");
  const heading = el("div", "mn-heading");
  const people = pickList("mn-people", {
    hover: () => focus === "party",
    point() { frame.say(""); },
    pick() { if (usable()) { if (focus === "bag") setFocus("party"); apply(); } else choose(); },
  });
  side.append(intro, heading, people.el);
  frame.body.append(left, side);

  const kind = (): string => (tabs[tab].key === "keyItem" ? "item" : tabs[tab].key);
  const usable = (): boolean => tabs[tab].key === "item";
  const picked = (): any => bag[list.at];

  function partyRow(a: any): Row {
    const it = picked();
    if (kind() === "item") {
      const e = itemEffect(it, a);
      const waste = usable() ? wasteReason(e, a) : "";
      return {
        html: faceHtml(a) + '<span class="mn-main"><b>' + esc(a.name) + ' <span class="lv">' + classLine(a) + "</span></b>" + hpMp(a, usable() && !waste ? vitalsAfter(e, a) : undefined) + "</span>",
        dim: !!waste,
      };
    }
    return gearRow(a, kind() as GearKind, it);
  }
  function drawSide(at = 0): void {
    const it = picked();
    side.style.visibility = it ? "" : "hidden";
    if (!it) return;
    const what = whatItDoes(kind(), it);
    intro.innerHTML = '<div class="mn-name">' + Assets.iconHtml(it.icon, "mn-bigicon") + "<b>" + nameHtml(it) + '</b><span class="cnt">×' + invCount(kind(), it.id) + "</span></div>" +
      (it.desc ? "<p>" + esc(it.desc) + "</p>" : "") + (what && what !== it.desc ? '<p class="mn-small">' + esc(what) + "</p>" : "");
    heading.textContent = kind() !== "item" ? phrase("Who can wear it") : usable() ? (focus === "party" ? phrase("Use it on…") : phrase("What it would do")) : phrase("An important item. It can't be used up.");
    people.fill(G.party.map(partyRow), at);
  }
  function setFocus(next: typeof focus): void {
    focus = next;
    list.focus(focus === "bag");
    people.focus(focus === "party");
    frame.setHints(focus === "party" ? [{ keys: ["ok"], label: phrase("Use") }, { keys: ["cancel"], label: phrase("Back") }] : [
      ...(usable() && bag.length ? [{ keys: ["ok"], label: phrase("Use") }] : []),
      ...(tabs.length > 1 ? [{ keys: ["pagePrev", "pageNext"], label: phrase("Change tab") }] : []),
      { keys: ["cancel"], label: phrase("Back") },
    ]);
  }
  function toBag(): void {
    frame.say("");
    setFocus("bag");
    drawSide();
  }
  function fillBag(at: number): void {
    bag = dbFor(kind()).filter((e: any) => invCount(kind(), e.id) > 0 &&
      (kind() !== "item" || !cats || !!e.keyItem === (tabs[tab].key === "keyItem")));
    list.fill(bag.map((e) => ({
      html: Assets.iconHtml(e.icon, "menu-icon") + '<span class="mn-main"><b>' + nameHtml(e) + "</b><span>" + esc(e.desc || whatItDoes(kind(), e)) + '</span></span><span class="cnt">×' + invCount(kind(), e.id) + "</span>",
    })), at);
    empty.style.display = bag.length ? "none" : "";
  }
  function showTab(i: number): void {
    tab = i;
    fillTabs(frame, tabs.map((t) => Assets.iconHtml(t.icon, "menu-icon") + '<span class="mn-tabtext"><b>' + t.label + "</b></span>"), tab, showTab);
    fillBag(0);
    toBag();
  }
  function choose(): void {
    if (!picked()) return;
    if (!usable()) {
      sysSe("buzzer");
      frame.say(kind() === "item" ? phrase("This is important. Keep it safe.") : phrase("Put it on from the Equip menu."));
      return;
    }
    sysSe("ok");
    setFocus("party");
    const helped = G.party.findIndex((a: any) => !wasteReason(itemEffect(picked(), a), a));
    drawSide(Math.max(0, helped));
  }
  function apply(): void {
    const it = picked(), at = people.at, target = G.party[at];
    const reason = wasteReason(itemEffect(it, target), target);
    if (reason) {
      sysSe("buzzer");
      frame.say(reason);
      return;
    }
    if (!use(it, target)) return;
    const more = invCount("item", it.id) > 0;
    fillBag(list.at);
    if (more) drawSide(at);
    else toBag();
    frame.say((more ? phrase("{name} used the {name2}.", { name: target.name, name2: it.name }) : phrase("{name} used the {name2}. That was the last one.", { name: target.name, name2: it.name })));
  }

  frame.onKey = (k, repeat) => {
    if (k === "up" || k === "down") (focus === "bag" ? list : people).move(k === "up" ? -1 : 1);
    else if (repeat) return;
    else if (k === "pagePrev" || k === "pageNext") {
      if (focus !== "bag" || tabs.length < 2) return;
      sysSe("cursor");
      showTab((tab + (k === "pageNext" ? 1 : tabs.length - 1)) % tabs.length);
    } else if (k === "ok" || (k === "right" && focus === "bag" && usable())) {
      if (focus === "bag") choose();
      else apply();
    } else if (k === "cancel" || (k === "left" && focus === "party")) {
      sysSe("cancel");
      if (focus === "party") toBag();
      else frame.close();
    }
  };
  showTab(0);
  await frame.done;
}
