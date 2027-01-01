/* RPGAtlas — src/engine/scenes/victory.ts
   The screen after a won battle: every hero's EXP bar fills from where it was,
   level-ups say what got better, the money counts up and the things found come
   in one by one. The rewards are already in the party's pockets when it opens
   (battle.ts); this only shows them. GPL-3.0-or-later (see LICENSE). */

/* eslint-disable @typescript-eslint/no-explicit-any */

import { say as phrase } from "../../shared/words.js";
import { Sfx } from "../../shared/deps.js";
import { el, esc, sysSe } from "../util.js";
import { pushUI, removeUI } from "../ui-stack.js";
import { inputPromptGlyph } from "../input.js";
import { ctx } from "../state/engine-context.js";
import { expForLevel, learnedSkills, traitsGained } from "../state/game-state.js";
import { battlePace } from "./battle-logic.js";
import { nextFrame } from "./battle-cut.js";
import { faceHtml, iconEntryHtml, placeFaces } from "./menu-frame.js";
import { allStats, statsOf, type Stats } from "./party-info.js";
import { statName, traitText } from "./trait-text.js";
import { barAt, countMs, levelPoint, settle } from "./victory-sums.js";

/** A hero just before the rewards. */
export interface HeroBefore { a: any; exp: number; level: number; stats: Stats; skills: number[]; fallen: boolean }
export function heroBefore(a: any): HeroBefore {
  return { a, exp: a.exp, level: a.level, stats: statsOf(a), skills: learnedSkills(a).map((s: any) => s.id), fallen: a.hp <= 0 };
}
export interface VictoryReport {
  heroes: HeroBefore[];
  money: { id: number; name: string; from: number; to: number }[];
  items: { rec: any; count: number; have: number }[];
}

const OPEN_MS = 380, MONEY_MS = 1000, ITEM_MS = 260;

/** Shows the rewards until the player goes on. `autoClose` goes on by itself,
 *  for a battle that friends online are waiting to leave. */
export async function victoryScreen(report: VictoryReport, autoClose = 0): Promise<void> {
  const heroes = report.heroes.map((b) => {
    const from = levelPoint(b.level, b.exp, expForLevel), to = levelPoint(b.a.level, b.a.exp, expForLevel);
    return { ...b, from, to, ms: countMs(from, to), gained: b.a.exp - b.exp, seen: b.level, grown: false };
  });
  const win = el("div", (heroes.length > 3 ? "win victorywin many" : "win victorywin"));
  win.innerHTML =
    '<div class="vic-title">' + phrase("Victory!") + '</div><div class="vic-body"><div class="vic-heroes">' + heroes.map((b) =>
      '<div class="vic-hero' + (b.fallen ? " fallen" : b.gained ? "" : " idle") + '">' + faceHtml(b.a) + '<div class="vic-main"><div class="vic-top"><b>' + esc(b.a.name) + '</b><span class="lv"></span><span class="vic-up">' + phrase("Level up!") + '</span><span class="vic-gain">' + (b.fallen ? phrase("Fallen") : "+" + b.gained + " EXP") + '</span></div><div class="vic-bar"><i></i></div><div class="vic-next"></div><div class="vic-better">' + (b.a.level > b.level ? better(b) : "") + "</div></div></div>").join("") + '</div><div class="vic-loot"><div class="mn-heading">' + phrase("Rewards") + "</div>" + report.money.map((m) => '<div class="vic-money"><span class="vic-sum"></span> <span class="vic-unit">' + esc(m.name) + '</span><span class="vic-gain">+' + (m.to - m.from) + "</span></div>").join("") + '<div class="vic-items">' + report.items.map((it) => '<div class="vic-item"><span>' + iconEntryHtml(it.rec) + (it.count > 1 ? " <b>×" + it.count + "</b>" : "") + '</span><span class="vic-have">' + phrase("you have {have}", { have: it.have }) + "</span></div>").join("") + "</div>" + (report.money.length || report.items.length ? "" : '<div class="mn-small">' + phrase("Nothing this time.") + "</div>") + '</div></div><div class="vic-foot"><span class="vic-go">' + inputPromptGlyph("ok") + ' <span></span></span><span class="vic-more">' + inputPromptGlyph("up") + inputPromptGlyph("down") + " " + phrase("See the rest") + "</span></div>";
  placeFaces(win);
  const all = (sel: string) => [...win.querySelectorAll(sel)] as HTMLElement[];
  const cards = all(".vic-hero"), sums = all(".vic-sum"), items = all(".vic-item");
  const body = win.querySelector(".vic-body")!, go = win.querySelector(".vic-go span")!;

  const barsMs = Math.max(0, ...heroes.map((b) => b.ms));
  const itemsAt = OPEN_MS + Math.max(barsMs, report.money.length ? MONEY_MS : 0) + 120;
  const end = report.items.length ? itemsAt + report.items.length * ITEM_MS : OPEN_MS + Math.max(barsMs, report.money.length ? MONEY_MS : 0);
  let clock = 0, skipped = false, shown = 0, rang = -Infinity, paid = false;

  /** What a hero gained besides EXP. It has its place in the window from the
   *  start, so nothing jumps, and shows once their bar has stopped. */
  function better(b: HeroBefore): string {
    const now = statsOf(b.a);
    const stats = allStats().filter((s) => now[s] !== b.stats[s])
      .map((s) => "<span>" + esc(statName(s)) + " <b>" + (now[s] > b.stats[s] ? "+" : "−") + Math.abs(now[s] - b.stats[s]) + "</b></span>");
    const learned = learnedSkills(b.a).filter((s: any) => !b.skills.includes(s.id))
      .map((s: any) => '<span class="vic-skill">' + phrase("New skill: {iconEntryHtml}", { iconEntryHtml: iconEntryHtml(s) }) + "</span>");
    const traits = traitsGained(b.a, b.level, b.a.level).map(traitText).filter(Boolean)
      .map((words) => '<span class="vic-skill vic-trait">' + phrase("New trait: {words}", { words: esc(words) }) + "</span>");
    return stats.concat(learned, traits).join("");
  }
  function draw(): void {
    let rose = false;
    heroes.forEach((b, i) => {
      const k = b.ms ? Math.min(1, Math.max(0, (clock - OPEN_MS) / b.ms)) : 1;
      const card = cards[i], bar = barAt(k >= 1 ? b.to : b.from + (b.to - b.from) * settle(k), expForLevel);
      const part = (sel: string) => card.querySelector(sel) as HTMLElement;
      part(".lv").textContent = phrase("Lv {level}", { level: bar.level });
      part(".vic-bar i").style.width = bar.full * 100 + "%";
      part(".vic-next").textContent = phrase("{left} EXP to level {n}", { left: bar.left, n: bar.level + 1 });
      if (bar.level > b.seen) {
        b.seen = bar.level;
        rose = true;
        card.classList.add("up");
      }
      if (k >= 1 && b.a.level > b.level && !b.grown) {
        b.grown = true;
        card.classList.add("grown");
      }
    });
    // Several levels at once ring once or twice, not five times over each other.
    if (rose && (clock - rang > 420 || skipped)) {
      rang = clock;
      sysSe("levelup");
    }
    const m = settle((clock - OPEN_MS) / MONEY_MS);
    report.money.forEach((r, i) => { sums[i].textContent = Math.round(r.from + (r.to - r.from) * m).toLocaleString("en-US"); });
    if (!paid && report.money.length && clock >= OPEN_MS) {
      paid = true;
      if (!skipped) Sfx.play("coin");
    }
    const due = Math.min(items.length, Math.floor((clock - itemsAt) / ITEM_MS) + 1);
    if (due > shown) {
      for (; shown < due; shown++) items[shown].classList.add("in");
      Sfx.play("item");
      if (!skipped) items[due - 1].scrollIntoView({ block: "nearest" });
    }
    const over = clock >= end;
    go.textContent = over ? phrase("Continue") : phrase("Skip");
    win.classList.toggle("counted", over);
    win.classList.toggle("long", over && body.scrollHeight > body.clientHeight + 2);
  }

  let settled: () => void = () => {};
  const closed = new Promise<void>((resolve) => { settled = resolve; });
  let open = true;
  const ui: any = {
    el: win,
    onClose() { open = false; settled(); },
    onKey(key: string, repeat: boolean) {
      if (key === "up" || key === "down") body.scrollBy({ top: key === "up" ? -60 : 60 });
      // A key still held from hurrying the battle must not skip the rewards.
      else if ((key === "ok" || key === "cancel") && !repeat) press();
    },
  };
  function press(): void {
    if (!open) return;
    if (clock < end) {
      skipped = true;
      clock = end;
      draw();
    } else {
      sysSe("ok");
      removeUI(ui);
    }
  }
  // A click anywhere on the screen goes on, not just one on the window.
  ctx.stage.addEventListener("click", press);
  draw();
  ctx.uiLayer.appendChild(win);
  pushUI(ui);

  let last = performance.now();
  while (open && (clock < end || autoClose)) {
    await nextFrame();
    if (!open) break;
    const now = performance.now(), step = Math.min(now - last, 120) * battlePace(ctx.playerOptions.battleSpeed, false);
    last = now;
    clock += step;
    if (clock - step < end) {
      clock = Math.min(clock, autoClose ? clock : end);
      draw();
    }
    if (autoClose && clock > end + autoClose) removeUI(ui);
  }
  await closed;
  ctx.stage.removeEventListener("click", press);
}
