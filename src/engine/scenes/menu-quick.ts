/* RPGAtlas — src/engine/scenes/menu-quick.ts
   The Quick Slots menu: which skills and items are at hand in a fight on the map. Each
   hero has four slots. Until the player chooses, the game fills them by itself with the
   strongest skills, a cure and a healing item. GPL-3.0-or-later (see LICENSE). */

/* eslint-disable @typescript-eslint/no-explicit-any */

import { say as phrase } from "../../shared/words.js";
import { Assets, RA } from "../../shared/deps.js";
import { el, esc, sysSe } from "../util.js";
import { inputPromptGlyph } from "../input.js";
import { ctx } from "../state/engine-context.js";
import { G, dbFor, invCount, learnedSkills, skillMpCost } from "../state/game-state.js";
import { fillTabs, heroTab, mpBar, openFrame, pickList, type Row } from "./menu-frame.js";
import { coolTicks, slotsOf, usableItem, type QuickSlot } from "./map-hero.js";

export async function quickScene(): Promise<void> {
  const frame = openFrame(phrase("Quick Slots"), 8, "quickscene");
  let who = 0, choosing = false, choices: (QuickSlot | null)[] = [];
  const mine = (): (QuickSlot | null)[] => slotsOf(G.party[who]);
  const entry = (s: QuickSlot | null): any => s && RA.byId(s.k === "item" ? dbFor("item") : ctx.proj.skills, s.id);

  const slots = pickList("mn-slots", {
    hover: () => !choosing,
    point() { say(); },
    pick() { open(); },
  });
  const list = pickList("mn-skills", {
    hover: () => choosing,
    point() { say(); },
    pick() { if (choosing) take(); else open(); },
  });
  const left = el("div", "mn-panel"), right = el("div", "mn-panel");
  left.append(slots.el, el("p", "mn-empty", phrase("These are ready at the press of a key while you fight on the map.")));
  right.append(list.el);
  frame.body.append(left, right);

  const about = (s: QuickSlot): string => s.k === "item" ? phrase("You have {invCount}", { invCount: invCount("item", s.id) })
    : phrase("{skillMpCost} MP · ready again after {n} s", { skillMpCost: skillMpCost(G.party[who], entry(s)), n: Math.round(coolTicks(entry(s)) / 6) / 10 });
  const row = (s: QuickSlot | null, before = ""): Row => {
    const e = entry(s);
    return e
      ? { html: before + Assets.iconHtml(e.icon, "menu-icon") + '<span class="mn-main"><b>' + esc(e.name) + "</b><span>" + about(s!) + "</span></span>" }
      : { html: before + '<span class="mn-main"><b class="mn-dim">' + phrase("Empty") + '</b><span>&nbsp;</span></span>' };
  };
  function say(): void {
    const s = choosing ? choices[list.at] : mine()[slots.at], e = entry(s);
    frame.say(e ? String(e.desc || "") : "");
  }
  function draw(): void {
    fillTabs(frame, G.party.map((a: any) => heroTab(a, mpBar(a))), who, show);
    slots.fill(mine().map((s, i) => row(s, '<span class="mn-slotkey">' + (inputPromptGlyph("quick" + i + 1) || i + 1) + "</span>")), slots.at);
    const a = G.party[who];
    choices = [
      ...learnedSkills(a).map((s: any) => ({ k: "skill" as const, id: s.id })),
      ...Object.keys(G.inv.item || {}).map(Number).filter((id) => invCount("item", id) > 0 && usableItem(RA.byId(ctx.proj.items, id))).map((id) => ({ k: "item" as const, id })),
      null,
    ];
    list.fill(choices.map((s) => row(s)), list.at);
    turn(false);
  }
  function show(i: number): void {
    who = i;
    draw();
  }
  function turn(on: boolean): void {
    choosing = on;
    slots.focus(!on);
    list.focus(on);
    frame.setHints(on ? [{ keys: ["ok"], label: phrase("Put it here") }, { keys: ["cancel"], label: phrase("Back") }]
      : [{ keys: ["ok"], label: phrase("Change") }, { keys: ["pagePrev", "pageNext"], label: phrase("Change hero") }, { keys: ["dash"], label: phrase("Fill by itself") }, { keys: ["cancel"], label: phrase("Back") }]);
    say();
  }
  function open(): void {
    sysSe("ok");
    const now = mine()[slots.at], at = choices.findIndex((c) => (c && now ? c.k === now.k && c.id === now.id : c === now));
    list.fill(choices.map((s) => row(s)), Math.max(0, at));
    turn(true);
  }
  function take(): void {
    const a = G.party[who], next = mine().slice(), pick = choices[list.at];
    // The same thing twice would waste a slot: they change places instead.
    const twin = pick ? next.findIndex((s) => s && s.k === pick.k && s.id === pick.id) : -1;
    if (twin >= 0) next[twin] = next[slots.at];
    next[slots.at] = pick;
    (G.quickSlots ||= {})[a.actorId] = next;
    sysSe("equip");
    draw();
  }

  frame.onKey = (k, repeat) => {
    if (k === "up" || k === "down") return (choosing ? list : slots).move(k === "up" ? -1 : 1);
    if (repeat) return;
    if (k === "pagePrev" || k === "pageNext") {
      if (choosing || G.party.length < 2) return;
      sysSe("cursor");
      show((who + (k === "pageNext" ? 1 : G.party.length - 1)) % G.party.length);
    } else if (k === "ok" || (k === "right" && !choosing)) {
      if (choosing) take(); else open();
    } else if (k === "dash" && !choosing) {
      if (G.quickSlots) delete G.quickSlots[G.party[who].actorId];
      sysSe("equip");
      draw();
    } else if (k === "cancel" || (k === "left" && choosing)) {
      sysSe("cancel");
      if (choosing) turn(false); else frame.close();
    }
  };
  draw();
  await frame.done;
}
