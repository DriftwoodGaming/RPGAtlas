/* RPGAtlas — src/engine/scenes/menu-status.ts
   The Status menu: one hero at a glance, and the stat polygon that shows where
   they are stronger or weaker than the party average, a friend, themselves
   without gear, or themselves one level on. GPL-3.0-or-later (see LICENSE). */

/* eslint-disable @typescript-eslint/no-explicit-any */

import { say } from "../../shared/words.js";
import { Assets } from "../../shared/deps.js";
import { traitSummary, type TraitSource } from "../../shared/trait-summary.js";
import { traitsAt } from "../../shared/level-traits.js";
import { pieceUnleashes } from "../../shared/unleash.js";
import { chartMax, statChartSvg } from "../../shared/stat-chart.js";
import { el, esc, sysSe } from "../util.js";
import { ctx } from "../state/engine-context.js";
import { G, activeGear, actorClass, actorRecord, learnedSkills } from "../state/game-state.js";
import {
  atTop, classLine, expGauge, expProgress, faceHtml, fillTabs, gauge, heroTab, hpMp, nameHtml, openFrame, placeFaces, stateChips, statesOn, statRows, type Hint,
} from "./menu-frame.js";
import {
  allStats, chartAxes, comingUp, comparisons, fightStats, gearIn, gearSlots, statsOf, usesTp, type Stats,
} from "./party-info.js";
import { stateText, stateTimeText, traitText } from "./trait-text.js";

/** Where a hero's traits come from, in the order they are read. */
function sourcesOf(a: any): TraitSource[] {
  const cls = actorClass(a);
  return [
    { from: a.name, traits: traitsAt(actorRecord(a).traits, a.level) },
    { from: cls.name, traits: traitsAt(cls.traits, a.level) },
    ...activeGear(a).map((g) => ({ from: g.piece.name, traits: g.piece.traits, unleash: pieceUnleashes(ctx.proj, g.slot.kind, g.piece) })),
    ...statesOn(a).map(({ d }) => ({ from: d.name, traits: d.traits })),
  ];
}
const MOODS: Record<string, string> = { "1": "good", "-1": "bad", "0": "" };
/** "Traits" for the Status menu: what the hero, their class, their gear and
 *  their states add up to. */
function traitsHtml(a: any): string {
  const all = traitSummary(ctx.proj, sourcesOf(a));
  const whence = (from: string[]) => esc(from.join(", "));
  const elements = all.elements.map((e) =>
    '<span class="tr-element ' + MOODS[e.mood] + '" title="' + whence(e.from).replace(/"/g, "&quot;") + '"><span>' + esc(e.name) + "</span><b>" + esc(e.value) + "</b></span>").join("");
  const groups = all.groups.map((g) => '<div class="tr-group"><div class="tr-title">' + g.title + "</div>" +
    g.rows.map((r) => '<div class="tr-row ' + MOODS[r.mood] + '"><i></i><span>' + esc(r.words) + '</span><small>' + whence(r.from) + "</small></div>").join("") + "</div>").join("");
  return '<div class="mn-heading">' + say("Elements") + '</div><div class="tr-elements">' + elements + '</div><div class="mn-heading">' + say("Traits") + "</div>" + (groups || '<div class="mn-small">' + say("Nothing special yet. Classes, gear and states can bring some.") + "</div>");
}

/** What the next levels bring: the first few new skills and traits. */
function comingHtml(a: any): string {
  const rows = comingUp(a).slice(0, 5).map((n) =>
    '<div class="tr-row good"><i></i><span>' + (n.skill ? Assets.iconHtml(n.skill.icon, "menu-icon") + esc(n.skill.name) : esc(traitText(n.trait))) + "</span><small>" + say("Level {level}", { level: n.level }) + "</small></div>");
  return rows.length ? '<div class="mn-heading">' + say("Coming up") + '</div><div class="tr-group tr-coming">' + rows.join("") + "</div>" : "";
}

/** Opens on hero `start`. Answers with a hero when the player asked for their
 *  Equip menu, or -1 when they went back. */
export async function statusScene(start: number, canEquip: boolean): Promise<number> {
  const frame = openFrame(say("Status"), (actorClass(G.party[0]) || {}).icon, "statusscene");
  let hero = start, against = 0, answer = -1;
  const left = el("div", "mn-panel mn-herocard");
  // Side by side on a wide screen; one under the other, scrolling together, else.
  const rest = el("div", "mn-panel mn-herorest");
  const right = el("div", "mn-herostats"), more = el("div", "mn-herotraits");
  rest.append(right, more);
  frame.body.append(left, rest);
  const panels = [frame.body, left, rest, right, more];

  function drawHero(): void {
    const a = G.party[hero];
    const exp = expProgress(a), next = comingUp(a)[0];
    const gear = gearSlots(a).map((s) => {
      const piece = gearIn(a, s);
      return '<div class="mn-line">' + Assets.iconHtml(piece ? piece.icon : s.icon, "menu-icon" + (piece ? "" : " mn-off")) +
        '<span class="mn-main"><span>' + esc(s.label) + "</span><b>" + (piece ? nameHtml(piece) : s.neededBy ? say("Kept free") : say("Nothing")) + "</b></span></div>";
    });
    const about = String(a.profile || "").trim();
    left.innerHTML = '<div class="mn-portrait">' + faceHtml(a) + '<div><div class="mn-heroname">' + esc(a.name) + "</div>" + (a.nickname ? '<div class="mn-nick">' + esc(a.nickname) + "</div>" : "") + '<div class="lv">' + classLine(a) + '</div><div class="mn-small">' + say(a.row === "back" ? "Back row" : "Front row") + "</div><div>" + stateChips(a) + '</div></div></div><div class="mn-vitals">' + hpMp(a) + (usesTp() ? gauge("tp", Math.floor(Number(a.tp) || 0), 100) : "") + expGauge(a) + '</div><div class="mn-small">' + (atTop(a) ? say("At the highest level") : say("{left} EXP to level {n}", { left: exp.left, n: a.level + 1 })) + (next ? "<br>" + say("Something new at level {n}", { n: next.level }) : "") + "</div>" + (about ? '<p class="mn-about">' + esc(about) + "</p>" : "") + '<div class="mn-heading">' + say("Wearing") + "</div>" + gear.join("");
    placeFaces(left);
  }
  function drawStats(): void {
    const a = G.party[hero], now = statsOf(a);
    const options = comparisons(a);
    against = (against + options.length) % options.length;
    const other = options[against];
    const all = [...G.party.map(statsOf), ...options.map((o) => o.stats)];
    const top = chartMax(all.flatMap((st: Stats) => fightStats().map((s) => st[s])));
    const scale: Stats = {};
    for (const s of allStats()) scale[s] = s === "mhp" || s === "mmp" ? chartMax(all.map((st: Stats) => st[s])) : top;

    const skills = learnedSkills(a);
    const states = statesOn(a).map(({ st, d }) =>
      '<div class="mn-line mn-state">' + (d.icon == null ? "" : Assets.iconHtml(d.icon, "menu-icon")) + '<span class="mn-main"><b style="color:' + esc(d.color || "#fff") + '">' + esc(d.name) +
      '</b><span class="mn-small">' + esc(stateText(d).replace(/\.$/, "") + ". " + stateTimeText(st, d)) + ".</span></span></div>");
    const scroll = panels.map((p) => p.scrollTop);
    right.innerHTML =
      '<div class="mn-versus"><button type="button" tabindex="-1" class="mn-turn" data-by="-1" title="' + say("Compare with the one before") + '">◀</button><span>' + say("Compared with") + " <b>" + esc(other.label) + '</b></span><button type="button" tabindex="-1" class="mn-turn" data-by="1" title="' + say("Compare with the next") + '">▶</button></div><div class="mn-charted"><div>' + statChartSvg(chartAxes(now, other.stats), top, true, say("{name} compared with {label}", { name: a.name, label: other.label })) + '<div class="mn-legend"><span class="mn-up">' + say("▲ higher") + '</span><span class="mn-down">' + say("▼ lower") + '</span><span class="mn-dashed">' + esc(other.label) + '</span></div></div><div class="mn-table">' + statRows(now, other.stats, scale, "versus") + "</div></div>" + (states.length ? '<div class="mn-heading">' + say("Right now") + "</div>" + states.join("") : "") + '<div class="mn-heading">' + say("Skills") + '</div><div class="mn-chips">' + (skills.map((s: any) => '<span class="mn-chip">' + Assets.iconHtml(s.icon, "menu-icon") + esc(s.name) + "</span>").join("") || '<span class="mn-small">' + say("None yet") + "</span>") + "</div>";
    more.innerHTML = traitsHtml(a) + comingHtml(a);
    panels.forEach((p, i) => { p.scrollTop = scroll[i]; });
    for (const b of right.querySelectorAll<HTMLElement>(".mn-versus button")) b.addEventListener("click", () => compare(Number(b.dataset.by)));
  }
  function show(i: number): void {
    hero = i;
    // Friends come in another order for each hero, so start from the average.
    against = 0;
    for (const p of panels) p.scrollTop = 0;
    fillTabs(frame, G.party.map((a: any) => heroTab(a)), hero, show);
    drawHero();
    drawStats();
  }
  function compare(by: number): void {
    against += by;
    sysSe("cursor");
    drawStats();
  }

  frame.onKey = (k, repeat) => {
    if (k === "up" || k === "down") for (const p of panels) p.scrollBy({ top: k === "up" ? -48 : 48 });
    else if (repeat) return;
    else if (k === "left" || k === "right") compare(k === "left" ? -1 : 1);
    else if (k === "pagePrev" || k === "pageNext") {
      if (G.party.length < 2) return;
      sysSe("cursor");
      show((hero + (k === "pageNext" ? 1 : G.party.length - 1)) % G.party.length);
    } else if (k === "ok" && canEquip) {
      sysSe("ok");
      answer = hero;
      frame.close();
    } else if (k === "cancel") {
      sysSe("cancel");
      frame.close();
    }
  };
  const hints: Hint[] = [
    ...(G.party.length > 1 ? [{ keys: ["pagePrev", "pageNext"], label: say("Change hero") }] : []),
    { keys: ["left", "right"], label: say("Compare with"), handy: true },
    { keys: ["up", "down"], label: say("Scroll"), extra: true },
    ...(canEquip ? [{ keys: ["ok"], label: say("Change gear") }] : []),
    { keys: ["cancel"], label: say("Back") },
  ];
  frame.setHints(hints);
  show(Math.max(0, Math.min(start, G.party.length - 1)));
  await frame.done;
  return answer;
}
