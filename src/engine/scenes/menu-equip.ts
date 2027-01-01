/* RPGAtlas — src/engine/scenes/menu-equip.ts
   The Equip menu: what the hero wears, what in the bag fits them, and, for
   whichever piece is lit, how every stat would change, as a shape, as bars and
   as numbers. "Best gear" and "Take everything off" preview the same way.
   GPL-3.0-or-later (see LICENSE). */

/* eslint-disable @typescript-eslint/no-explicit-any */

import { say as phrase } from "../../shared/words.js";
import { Assets, RA } from "../../shared/deps.js";
import { chartMax, statChartSvg } from "../../shared/stat-chart.js";
import { el, esc, sysSe } from "../util.js";
import { G, actorClass, dbFor, invCount } from "../state/game-state.js";
import { change as diffMark, fillTabs, heroTab, nameHtml, openFrame, pickList, pieceLine, pieceTraits, statLine, statRows, type Row } from "./menu-frame.js";
import {
  allStats, bestGear, changeFor, changesGear, chartAxes, fightStats, gearChoices, gearIn, gearSlots, noGear, statsOf,
  statsWith, wear, type GearChange, type GearSlot, type Stats,
} from "./party-info.js";
import { gearId } from "../../shared/equip-slots.js";
import { statName } from "./trait-text.js";

interface Choice { row: Row; change: GearChange; title: string }

/** Opens on hero `start` and answers with the hero shown last. */
export async function equipScene(start = 0): Promise<number> {
  const frame = openFrame(phrase("Equip"), 48, "equipscene");
  let hero = start;
  let focus: "slots" | "gear" = "slots";
  let slots: GearSlot[] = [];
  let choices: Choice[] = [];
  let scale: Stats = {};

  const left = el("div", "mn-panel mn-gearside");
  const slotList = pickList("mn-slots", {
    hover: () => focus === "slots",
    point() { drawGear(); drawPreview(); },
    pick() { setFocus("slots"); drawGear(); drawPreview(); chooseSlot(); },
  });
  const heading = el("div", "mn-heading");
  const gearList = pickList("mn-gear", {
    hover: () => focus === "gear",
    point() { drawPreview(); },
    pick() {
      // A click works straight from the slots, without choosing the slot first.
      if (focus === "gear" || (slots[slotList.at] && !slots[slotList.at].locked)) chooseGear();
    },
  });
  const others = el("div", "mn-small");
  left.append(slotList.el, heading, gearList.el, others);
  const right = el("div", "mn-panel mn-preview");
  frame.body.append(left, right);

  const actor = (): any => G.party[hero];

  function slotRows(): Row[] {
    const rows: Row[] = slots.map((s) => {
      const piece = gearIn(actor(), s);
      return {
        html: Assets.iconHtml(piece ? piece.icon : s.icon, "menu-icon" + (piece ? "" : " mn-off")) +
          '<span class="mn-main"><span>' + esc(s.label) + (s.locked ? " · " + phrase("can't be changed") : s.neededBy ? " · " + phrase("kept empty by {name}", { name: esc(s.neededBy.piece.name) }) : "") + "</span><b>" +
          (piece ? nameHtml(piece) : phrase("Nothing")) + "</b></span>" + '<span class="mn-aside">' + (piece ? statLine(piece) : "") + "</span>",
        dim: s.locked,
      };
    });
    const act = (icon: number, label: string, on: boolean): Row => ({
      html: Assets.iconHtml(icon, "menu-icon") + '<span class="mn-main"><b>' + label + "</b></span>", dim: !on, className: "mn-action",
    });
    rows.push(act(21, phrase("Best gear"), changesGear(actor(), bestGear(actor()))));
    rows.push(act(39, phrase("Take everything off"), changesGear(actor(), noGear(actor()))));
    return rows;
  }

  /** What each piece changes, in a few words for its row. */
  function shortChange(stats: Stats, now: Stats): string {
    const parts = allStats().filter((s) => stats[s] !== now[s])
      .map((s) => '<span class="mn-bit">' + statName(s) + " " + diffMark(stats[s] - now[s]) + "</span>");
    return parts.join(" ") || phrase("No change");
  }
  /** The list under the slots: pieces for a slot, or what an action would do. */
  function drawGear(at = 0): void {
    const a = actor(), now = statsOf(a), slot = slots[slotList.at];
    choices = [];
    others.textContent = "";
    if (!slot) {
      const best = slotList.at === slots.length;
      const change = best ? bestGear(a) : noGear(a);
      heading.textContent = best ? phrase("The best you own for {name}", { name: a.name }) : phrase("Everything goes back in the bag");
      for (const s of slots) {
        const piece = RA.byId(dbFor(s.kind), change[s.key] == null ? gearId(a, s.key) : change[s.key]);
        const same = !piece || gearId(a, s.key) === piece.id;
        choices.push({
          change, title: "",
          row: {
            html: Assets.iconHtml(piece ? piece.icon : s.icon, "menu-icon" + (piece ? "" : " mn-off")) + '<span class="mn-main"><b>' +
              (piece ? nameHtml(piece) : phrase("Nothing")) + "</b><span>" + esc(s.label) + (same && piece ? " · " + phrase("already on") : "") + "</span></span>",
          },
        });
      }
    } else {
      const worn = gearIn(a, slot);
      const { fits, others: unfit } = gearChoices(a, slot);
      heading.textContent = phrase("In your bag for this slot");
      if (worn) choices.push({
        change: {}, title: phrase("{name} is on", { name: worn.name }),
        row: { html: Assets.iconHtml(worn.icon, "menu-icon") + '<span class="mn-main"><b>' + nameHtml(worn) + ' <span class="mn-tag">' + phrase("Equipped") + '</span></b><span>' + esc(pieceLine(worn, slot.kind)) + "</span></span>" },
      });
      for (const piece of fits) {
        const change = changeFor(slot, piece.id);
        choices.push({
          change, title: worn ? phrase("{name} instead of {name2}", { name: piece.name, name2: worn.name }) : phrase("With {name}", { name: piece.name }),
          row: {
            html: Assets.iconHtml(piece.icon, "menu-icon") + '<span class="mn-main"><b>' + nameHtml(piece) + ' <span class="cnt">×' + invCount(slot.kind, piece.id) +
              "</span></b><span>" + [shortChange(statsWith(a, change), now), ...pieceTraits(piece, slot.kind).map(esc)].join(" · ") + "</span></span>",
          },
        });
      }
      if (worn && !slot.locked) {
        const change = changeFor(slot, 0);
        choices.push({
          change, title: phrase("Without {name}", { name: worn.name }),
          row: { html: Assets.iconHtml(39, "menu-icon") + '<span class="mn-main"><b>' + phrase("Take it off") + "</b><span>" + shortChange(statsWith(a, change), now) + "</span></span>" },
        });
      }
      if (!fits.length) others.textContent = phrase("Nothing else in your bag fits here.");
      if (unfit) others.textContent = [others.textContent, unfit === 1 ? phrase("One other piece doesn't suit a {name}.", { name: actorClass(a).name })
        : phrase("{n} other pieces don't suit a {name}.", { n: unfit, name: actorClass(a).name })].filter(Boolean).join(" ");
    }
    gearList.fill(choices.map((c) => c.row), at);
  }
  /** One scale for everything this hero could wear, so shapes compare fairly. */
  function measure(): void {
    const a = actor();
    const all = [statsOf(a), statsWith(a, bestGear(a))];
    for (const s of slots) for (const piece of gearChoices(a, s).fits) all.push(statsWith(a, changeFor(s, piece.id)));
    const top = chartMax(all.flatMap((st) => fightStats().map((s) => st[s])));
    scale = {};
    for (const s of allStats()) scale[s] = s === "mhp" || s === "mmp" ? chartMax(all.map((st) => st[s])) : top;
  }
  function drawPreview(): void {
    const a = actor(), now = statsOf(a);
    const slot = slots[slotList.at];
    const choice = focus === "gear" ? choices[gearList.at] : null;
    const change = choice ? choice.change : slot ? {} : slotList.at === slots.length ? bestGear(a) : noGear(a);
    const compared = changesGear(a, change);
    const next = compared ? statsWith(a, change) : now;
    const title = choice && choice.title ? choice.title
      : !slot ? (compared ? (slotList.at === slots.length ? phrase("With the best gear") : phrase("With nothing on")) : slotList.at === slots.length ? phrase("Already wearing the best") : phrase("Nothing to take off"))
        : phrase("{name}'s stats now", { name: a.name });
    const ups = allStats().filter((s) => next[s] > now[s]).length, downs = allStats().filter((s) => next[s] < now[s]).length;
    right.innerHTML = '<div class="mn-heading">' + esc(title) + "</div>" +
      statChartSvg(chartAxes(next, now), scale.atk, compared, title) +
      '<div class="mn-legend">' + (compared && (ups || downs)
        ? (ups ? '<span class="mn-up">▲ ' + phrase("{n} better", { n: ups }) + "</span>" : "") + (downs ? '<span class="mn-down">▼ ' + phrase("{n} worse", { n: downs }) + "</span>" : "")
        : compared ? phrase("All stats stay the same") : focus === "gear" ? phrase("This is what they wear now") : phrase("Light up a piece to see what it changes")) + "</div>" +
      statRows(next, compared ? now : null, scale, "swap");
  }

  function setFocus(next: typeof focus): void {
    focus = next;
    slotList.focus(focus === "slots");
    gearList.focus(focus === "gear");
    frame.setHints([
      { keys: ["ok"], label: focus === "gear" ? phrase("Put on") : phrase("Choose") },
      ...(G.party.length > 1 ? [{ keys: ["pagePrev", "pageNext"], label: phrase("Change hero") }] : []),
      { keys: ["cancel"], label: phrase("Back") },
    ]);
  }
  function draw(at = 0): void {
    fillTabs(frame, G.party.map((a: any) => heroTab(a)), hero, (i) => { hero = i; frame.say(""); draw(Math.min(slotList.at, 1)); });
    slots = gearSlots(actor());
    measure();
    setFocus("slots");
    slotList.fill(slotRows(), at);
    drawGear();
    drawPreview();
  }
  function chooseSlot(): void {
    const a = actor(), slot = slots[slotList.at];
    if (!slot) {
      const best = slotList.at === slots.length;
      put(best ? bestGear(a) : noGear(a), best ? phrase("{name} puts on the best gear.", { name: a.name }) : phrase("{name} takes everything off.", { name: a.name }),
        best ? phrase("{name} already wears the best gear you own.", { name: a.name }) : phrase("{name} isn't wearing anything that comes off.", { name: a.name }));
      return;
    }
    if (slot.locked) {
      sysSe("buzzer");
      frame.say(phrase("{name}'s {label} slot can't be changed right now.", { name: a.name, label: slot.label }));
      return;
    }
    if (!choices.length) {
      sysSe("buzzer");
      frame.say(phrase("There is nothing in your bag for this slot."));
      return;
    }
    sysSe("ok");
    frame.say("");
    setFocus("gear");
    // Start on the best piece that is not already on.
    drawGear(gearIn(a, slot) && choices.length > 2 ? 1 : 0);
    drawPreview();
  }
  function chooseGear(): void {
    const slot = slots[slotList.at], choice = choices[gearList.at];
    if (!slot || !choice) return;
    const id = choice.change[slot.key];
    const piece = id ? RA.byId(dbFor(slot.kind), id) : null;
    const worn = gearIn(actor(), slot);
    if (!changesGear(actor(), choice.change)) {
      sysSe("cancel");
      setFocus("slots");
      drawPreview();
      return;
    }
    put(choice.change, piece ? phrase("{name} puts on the {name2}.", { name: actor().name, name2: piece.name }) : phrase("{name} takes off the {name2}.", { name: actor().name, name2: worn.name }), "");
  }
  function put(change: GearChange, done: string, nothing: string): void {
    if (!changesGear(actor(), change)) {
      sysSe("buzzer");
      frame.say(nothing);
      return;
    }
    wear(actor(), change);
    sysSe("equip");
    draw(slotList.at);
    frame.say(done);
  }

  frame.onKey = (k, repeat) => {
    if (k === "up" || k === "down") (focus === "slots" ? slotList : gearList).move(k === "up" ? -1 : 1);
    else if (repeat) return;
    else if (k === "pagePrev" || k === "pageNext") {
      if (G.party.length < 2) return;
      sysSe("cursor");
      hero = (hero + (k === "pageNext" ? 1 : G.party.length - 1)) % G.party.length;
      frame.say("");
      draw(Math.min(slotList.at, slots.length + 1));
    } else if (k === "ok") (focus === "slots" ? chooseSlot : chooseGear)();
    else if (k === "right" && focus === "slots" && slots[slotList.at]) chooseSlot();
    else if (k === "cancel" || (k === "left" && focus === "gear")) {
      sysSe("cancel");
      frame.say("");
      if (focus === "slots") return frame.close();
      setFocus("slots");
      drawGear();
      drawPreview();
    }
  };
  draw();
  await frame.done;
  return hero;
}
