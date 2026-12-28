/* RPGAtlas — src/engine/scenes/menu-status.ts
   The Status menu: one hero at a glance, and the stat polygon that shows where
   they are stronger or weaker than the party average, a friend, themselves
   without gear, or themselves one level on. GPL-3.0-or-later (see LICENSE). */

/* eslint-disable @typescript-eslint/no-explicit-any */

import { Assets } from "../../shared/deps.js";
import { chartMax, statChartSvg } from "../../shared/stat-chart.js";
import { el, esc, sysSe } from "../util.js";
import { G, actorClass, learnedSkills } from "../state/game-state.js";
import {
  classLine, expProgress, faceHtml, fillTabs, gauge, heroTab, hpMp, openFrame, placeFaces, stateChips, statesOn, statRows, type Hint,
} from "./menu-frame.js";
import {
  allStats, chartAxes, comparisons, fightStats, gearIn, gearSlots, nextSkillLevel, statsOf, usesTp, type Stats,
} from "./party-info.js";
import { stateText, stateTimeText, traitText } from "./trait-text.js";

/** Opens on hero `start`. Answers with a hero when the player asked for their
 *  Equip menu, or -1 when they went back. */
export async function statusScene(start: number, canEquip: boolean): Promise<number> {
  const frame = openFrame("Status", (actorClass(G.party[0]) || {}).icon, "statusscene");
  let hero = start, against = 0, answer = -1;
  const left = el("div", "mn-panel mn-herocard");
  const right = el("div", "mn-panel mn-herostats");
  frame.body.append(left, right);

  function drawHero(): void {
    const a = G.party[hero];
    const exp = expProgress(a), learns = nextSkillLevel(a);
    const gear = gearSlots(a).map((s) => {
      const piece = gearIn(a, s);
      return '<div class="mn-line">' + Assets.iconHtml(piece ? piece.icon : s.icon, "menu-icon" + (piece ? "" : " mn-off")) +
        '<span class="mn-main"><span>' + s.label + "</span><b>" + (piece ? esc(piece.name) : "Nothing") + "</b></span></div>";
    });
    left.innerHTML = '<div class="mn-portrait">' + faceHtml(a) + '<div><div class="mn-heroname">' + esc(a.name) + '</div><div class="lv">' + classLine(a) +
      '</div><div class="mn-small">' + (a.row === "back" ? "Back row" : "Front row") + "</div><div>" + stateChips(a) + "</div></div></div>" +
      '<div class="mn-vitals">' + hpMp(a) + (usesTp() ? gauge("TP", Math.floor(Number(a.tp) || 0), 100, "#d9a941") : "") + gauge("EXP", exp.have, exp.need, "#c9a2f2") + "</div>" +
      '<div class="mn-small">' + exp.left + " EXP to level " + (a.level + 1) + (learns ? "<br>Learns something new at level " + learns : "") + "</div>" +
      '<div class="mn-heading">Wearing</div>' + gear.join("");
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
    const traits = (actorClass(a).traits || []).map(traitText).filter(Boolean);
    const states = statesOn(a).map(({ st, d }) =>
      '<div class="mn-line mn-state">' + (d.icon == null ? "" : Assets.iconHtml(d.icon, "menu-icon")) + '<span class="mn-main"><b style="color:' + esc(d.color || "#fff") + '">' + esc(d.name) +
      '</b><span class="mn-small">' + esc(stateText(d).replace(/\.$/, "") + ". " + stateTimeText(st, d)) + ".</span></span></div>");
    const scroll = right.scrollTop;
    right.innerHTML =
      '<div class="mn-versus"><button type="button" tabindex="-1" class="mn-turn" data-by="-1" title="Compare with the one before">◀</button>' +
      '<span>Compared with <b>' + esc(other.label) + "</b></span>" +
      '<button type="button" tabindex="-1" class="mn-turn" data-by="1" title="Compare with the next">▶</button></div>' +
      '<div class="mn-charted"><div>' + statChartSvg(chartAxes(now, other.stats), top, true, a.name + " compared with " + other.label) +
      '<div class="mn-legend"><span class="mn-up">▲ higher</span><span class="mn-down">▼ lower</span><span class="mn-dashed">' + esc(other.label) + "</span></div></div>" +
      '<div class="mn-table">' + statRows(now, other.stats, scale, "versus") + "</div></div>" +
      (states.length ? '<div class="mn-heading">Right now</div>' + states.join("") : "") +
      '<div class="mn-heading">Skills</div><div class="mn-chips">' +
      (skills.map((s: any) => '<span class="mn-chip">' + Assets.iconHtml(s.icon, "menu-icon") + esc(s.name) + "</span>").join("") || '<span class="mn-small">None yet</span>') + "</div>" +
      (traits.length ? '<div class="mn-heading">Good to know</div><ul class="mn-traits">' + traits.map((t: string) => "<li>" + esc(t) + "</li>").join("") + "</ul>" : "");
    right.scrollTop = scroll;
    for (const b of right.querySelectorAll<HTMLElement>(".mn-versus button")) b.addEventListener("click", () => compare(Number(b.dataset.by)));
  }
  function show(i: number): void {
    hero = i;
    // Friends come in another order for each hero, so start from the average.
    against = 0;
    right.scrollTop = 0;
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
    if (k === "up" || k === "down") right.scrollBy({ top: k === "up" ? -48 : 48 });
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
    ...(G.party.length > 1 ? [{ keys: ["pagePrev", "pageNext"], label: "Change hero" }] : []),
    { keys: ["left", "right"], label: "Compare with" },
    ...(canEquip ? [{ keys: ["ok"], label: "Change gear" }] : []),
    { keys: ["cancel"], label: "Back" },
  ];
  frame.setHints(hints);
  show(Math.max(0, Math.min(start, G.party.length - 1)));
  await frame.done;
  return answer;
}
