/* RPGAtlas — src/engine/scenes/menu-items.ts
   The Items menu: the bag in tabs, with the party beside it. For an item the
   party panel shows what it would do for each hero; for a weapon or armor, who
   can wear it and whether it beats what they have on.
   GPL-3.0-or-later (see LICENSE). */

/* eslint-disable @typescript-eslint/no-explicit-any */

import { Assets, RA } from "../../shared/deps.js";
import { el, esc, sysSe } from "../util.js";
import { ctx } from "../state/engine-context.js";
import { G, actorClass, canActorEquip, dbFor, invCount } from "../state/game-state.js";
import { change as diffMark, classLine, faceHtml, fillTabs, hpMp, openFrame, pickList, statLine, type Row } from "./menu-frame.js";
import {
  allStats, gearSlots, itemEffect, statsOf, statsWith, vitalsAfter, wasteReason,
} from "./party-info.js";
import { stateName, statName } from "./trait-text.js";

interface Tab { key: "item" | "weapon" | "armor" | "keyItem"; label: string; icon: number }
const TABS: Tab[] = [
  { key: "item", label: "Items", icon: 24 },
  { key: "weapon", label: "Weapons", icon: 48 },
  { key: "armor", label: "Armor", icon: 56 },
  { key: "keyItem", label: "Key Items", icon: 16 },
];

function effectText(it: any): string {
  const out: string[] = [];
  if (it.revive) out.push("Brings a fallen hero back");
  if (it.hp || it.hpPct) out.push("Restores " + [it.hp ? it.hp : "", it.hpPct ? it.hpPct + "%" : ""].filter(Boolean).join(" + ") + " HP");
  if (it.mp || it.mpPct) out.push("Restores " + [it.mp ? it.mp : "", it.mpPct ? it.mpPct + "%" : ""].filter(Boolean).join(" + ") + " MP");
  if (it.stateId) out.push((it.stateOp === "remove" ? "Cures " : "Gives ") + stateName(it.stateId));
  for (const g of it.grow || []) out.push(statName(g.stat) + " +" + g.amount + " for good");
  for (const id of it.learn || []) {
    const s = RA.byId(ctx.proj.skills, Number(id));
    if (s) out.push("Teaches " + s.name);
  }
  return out.join(". ") + (out.length ? "." : "");
}

/** `use` applies one item to one hero and says whether it did anything. */
export async function itemsScene(use: (it: any, target: any) => unknown): Promise<void> {
  const frame = openFrame("Items", 24, "itemscene");
  // Item categories (System tab): each tab can be hidden, and key items leave
  // the Items tab. Without them everything carried is in Items.
  const cats: any = ctx.proj.system.itemCategories;
  let tabs = TABS.filter((t) => (cats ? cats[t.key] !== false : t.key !== "keyItem"));
  if (!tabs.length) tabs = TABS.slice(0, 1);
  let tab = 0, focus: "bag" | "party" = "bag", bag: any[] = [];

  const left = el("div", "mn-panel");
  const list = pickList("mn-bag", {
    hover: () => focus === "bag",
    point() { toBag(); },
    pick() { toBag(); choose(); },
  });
  const empty = el("div", "mn-empty", "Nothing here yet.");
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
    const name = (extra = "") => "<b>" + esc(a.name) + ' <span class="lv">' + classLine(a) + "</span>" + extra + "</b>";
    if (kind() === "item") {
      const e = itemEffect(it, a);
      const waste = usable() ? wasteReason(e, a) : "";
      return {
        html: faceHtml(a) + '<span class="mn-main">' + name() + hpMp(a, usable() && !waste ? vitalsAfter(e, a) : undefined) + "</span>",
        dim: !!waste,
      };
    }
    const fits = canActorEquip(a, kind(), it.id);
    // Two weapon slots: measure against the one this piece would help more.
    const slots = gearSlots(a).filter((s) => s.kind === kind());
    const on = slots.some((s) => a[s.key] === it.id);
    const now = statsOf(a);
    const gain = (st: any) => allStats().reduce((sum, s) => sum + st[s] - now[s], 0);
    const next = slots.map((s) => statsWith(a, { [s.key]: it.id })).sort((x, y) => gain(y) - gain(x))[0];
    const bits = fits && next ? allStats().filter((s) => next[s] !== now[s])
      .map((s) => '<span class="mn-bit">' + statName(s) + " " + diffMark(next[s] - now[s]) + "</span>").join(" ") : "";
    return {
      html: faceHtml(a) + '<span class="mn-main">' + name(on ? ' <span class="mn-tag">On</span>' : "") + "<span>" +
        (!fits ? "Doesn't suit a " + esc(actorClass(a).name) : on ? "Wearing one already" : bits || "No change") + "</span></span>",
      dim: !fits,
    };
  }
  const whatItDoes = (it: any): string => (kind() === "item" ? effectText(it) : statLine(it));
  function drawSide(at = 0): void {
    const it = picked();
    side.style.visibility = it ? "" : "hidden";
    if (!it) return;
    const what = whatItDoes(it);
    intro.innerHTML = '<div class="mn-name">' + Assets.iconHtml(it.icon, "mn-bigicon") + "<b>" + esc(it.name) + '</b><span class="cnt">×' + invCount(kind(), it.id) + "</span></div>" +
      (it.desc ? "<p>" + esc(it.desc) + "</p>" : "") + (what && what !== it.desc ? '<p class="mn-small">' + esc(what) + "</p>" : "");
    heading.textContent = kind() !== "item" ? "Who can wear it" : usable() ? (focus === "party" ? "Use it on…" : "What it would do") : "An important item. It can't be used up.";
    people.fill(G.party.map(partyRow), at);
  }
  function setFocus(next: typeof focus): void {
    focus = next;
    list.focus(focus === "bag");
    people.focus(focus === "party");
    frame.setHints(focus === "party" ? [{ keys: ["ok"], label: "Use" }, { keys: ["cancel"], label: "Back" }] : [
      ...(usable() && bag.length ? [{ keys: ["ok"], label: "Use" }] : []),
      ...(tabs.length > 1 ? [{ keys: ["pagePrev", "pageNext"], label: "Change tab" }] : []),
      { keys: ["cancel"], label: "Back" },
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
      html: Assets.iconHtml(e.icon, "menu-icon") + '<span class="mn-main"><b>' + esc(e.name) + "</b><span>" + esc(e.desc || whatItDoes(e)) + '</span></span><span class="cnt">×' + invCount(kind(), e.id) + "</span>",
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
      frame.say(kind() === "item" ? "This is important. Keep it safe." : "Put it on from the Equip menu.");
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
    frame.say(target.name + " used the " + it.name + "." + (more ? "" : " That was the last one."));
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
