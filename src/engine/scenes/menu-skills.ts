/* RPGAtlas — src/engine/scenes/menu-skills.ts
   The Skills menu: everything the party can do in one list, with the details
   and the people who know it beside it. Choosing a healing spell asks who
   casts it (when several can) and who it is for, and shows what it will do
   before it is cast. GPL-3.0-or-later (see LICENSE). */

/* eslint-disable @typescript-eslint/no-explicit-any */

import { say as phrase } from "../../shared/words.js";
import { Assets } from "../../shared/deps.js";
import { el, esc, sysSe } from "../util.js";
import { G, param, skillElement, skillMpCost } from "../state/game-state.js";
import {
  classLine, faceHtml, fillTabs, gauge, heroTab, hpMp, mpBar, openFrame, pickList, placeFaces, type Row,
} from "./menu-frame.js";
import {
  castFromMenu, castProblem, knownSkills, skillStrength, spellEffect, usesTp, vitalsAfter, wasteReason,
  worksInMenu, type KnownSkill,
} from "./party-info.js";
import { elementName, skillTypeName, stateEffectText, statName } from "./trait-text.js";

const aimsAt = (): Record<string, string> => ({
  enemy: phrase("One enemy"), enemies: phrase("All enemies"), ally: phrase("One ally"), allies: phrase("The whole party"), self: phrase("The one who uses it"),
});

function facts(s: any): string {
  const rows: [string, string][] = [[phrase("Kind"), esc(skillTypeName(s.type))]];
  const element = s.attackElement ? phrase("Same as the weapon") : elementName(skillElement(s));
  if (s.type !== "heal" && element !== rows[0][1]) rows.push([phrase("Element"), esc(element)]);
  rows.push([phrase("Aims at"), aimsAt()[s.scope] || aimsAt().enemy]);
  if (Number(s.hits) > 1) rows.push([phrase("Hits"), "×" + Number(s.hits)]);
  const state = stateEffectText(s);
  if (state && state[0] === phrase("Gives")) {
    const chance = s.stateChance == null ? 100 : s.stateChance;
    rows.push([s.type === "heal" ? phrase("Gives") : phrase("Can cause"), esc(state[1]) + (chance < 100 ? " (" + chance + "%)" : "")]);
  } else if (state) rows.push([state[0], esc(state[1])]);
  for (const b of s.buffs || [])
    if (b.op === "buff" || b.op === "debuff") rows.push([b.op === "buff" ? phrase("Raises") : phrase("Lowers"), statName(b.stat)]);
  if (s.revive) rows.push([phrase("Revives"), phrase("Yes")]);
  rows.push([phrase("Works"), worksInMenu(s) ? phrase("In the menu and in battle") : phrase("In battle")]);
  return '<dl class="mn-facts">' + rows.map(([k, v]) => "<dt>" + k + "</dt><dd>" + v + "</dd>").join("") + "</dl>";
}

export async function skillsScene(): Promise<void> {
  const frame = openFrame(phrase("Skills"), 8, "skillscene");
  let filter = 0; // 0 = the whole party, then one hero each
  let known: KnownSkill[] = [];
  let focus: "skills" | "owners" | "targets" = "skills";
  let caster: any = null;

  const list = pickList("mn-skills", {
    hover: () => focus === "skills",
    point() { back(); },
    pick() { back(); choose(); },
  });
  const side = el("div", "mn-panel mn-side");
  const intro = el("div", "mn-intro");
  const heading = el("div", "mn-heading");
  const people = pickList("mn-people", {
    hover: () => focus !== "skills",
    point() { frame.say(focus === "owners" ? ownerNote() : ""); },
    pick() { if (focus === "targets") cast(); else pickOwner(); },
  });
  side.append(intro, heading, people.el);
  const left = el("div", "mn-panel");
  const empty = el("div", "mn-empty", phrase("Nobody here knows a skill yet."));
  left.append(list.el, empty);
  frame.body.append(left, side);

  const skill = (): any => (known[list.at] ? known[list.at].skill : null);
  const owners = (): any[] => (known[list.at] ? known[list.at].owners : []);
  const toAll = (): boolean => skill().scope === "allies";

  function rows(): Row[] {
    return known.map(({ skill: s, owners: who }) => {
      const costs = who.map((a) => skillMpCost(a, s));
      const ready = who.some((a) => !castProblem(a, s));
      return {
        html: Assets.iconHtml(s.icon, "menu-icon") +
          '<span class="mn-main"><b>' + esc(s.name) + "</b><span>" + esc(skillTypeName(s.type)) + " · " + (aimsAt()[s.scope] || aimsAt().enemy) + "</span></span>" +
          '<span class="mn-owners">' + who.map(faceHtml).join("") + "</span>" +
          '<span class="mn-cost">' + Math.min(...costs) + " " + phrase("MP") + "</span>",
        dim: !ready,
      };
    });
  }

  function ownerRow(a: any): Row {
    const s = skill();
    const strength = skillStrength(a, s);
    const best = Math.max(...owners().map((o) => skillStrength(o, s) || 0));
    const heals = s.type === "heal" && worksInMenu(s) ? spellEffect(a, s, a) : null;
    const power = heals ? (heals.hp ? phrase("Heals about {hp}", { hp: heals.hp }) : heals.mp ? phrase("Restores about {mp} MP", { mp: heals.mp }) : "")
      : strength ? phrase("Strength {strength}", { strength }) : "";
    const top = strength === best && owners().length > 1 && owners().some((o) => (skillStrength(o, s) || 0) < best);
    const tp = usesTp() && s.tpCost ? " · " + s.tpCost + " " + phrase("TP") : "";
    return {
      html: faceHtml(a) + '<span class="mn-main"><b>' + esc(a.name) + (top ? ' <span class="mn-tag">' + phrase("Strongest") + "</span>" : "") + "</b>" +
        gauge("mp", a.mp, param(a, "mmp")) +
        "<span>" + phrase("Costs {n} MP", { n: skillMpCost(a, s) }) + tp + (power ? " · " + power : "") + "</span></span>",
      dim: !!castProblem(a, s),
    };
  }
  function targetRow(t: any): Row {
    const e = spellEffect(caster, skill(), t);
    const waste = wasteReason(e, t);
    return {
      html: faceHtml(t) + '<span class="mn-main"><b>' + esc(t.name) + ' <span class="lv">' + classLine(t) + "</span></b>" +
        hpMp(t, waste ? undefined : vitalsAfter(e, t)) + "</span>",
      dim: !!waste,
    };
  }
  function ownerNote(): string {
    return castProblem(owners()[people.at], skill()) || (worksInMenu(skill()) ? "" : phrase("This skill only works in battle."));
  }

  function drawSide(at = 0): void {
    const s = skill();
    side.style.visibility = s ? "" : "hidden";
    if (!s) return;
    intro.innerHTML = '<div class="mn-name">' + Assets.iconHtml(s.icon, "mn-bigicon") + "<b>" + esc(s.name) + "</b></div>" +
      (s.desc ? "<p>" + esc(s.desc) + "</p>" : "") + (focus === "targets" ? "" : facts(s));
    if (focus === "targets") {
      heading.innerHTML = toAll() ? phrase("{name} casts it on everyone", { name: esc(caster.name) }) : phrase("{name} casts it on…", { name: esc(caster.name) });
      people.el.classList.toggle("whole", toAll());
      people.fill(G.party.map(targetRow), at);
    } else {
      heading.textContent = focus === "owners" ? phrase("Who uses it?") : owners().length > 1 ? phrase("Known by {n}", { n: owners().length }) : phrase("Known by");
      people.el.classList.remove("whole");
      people.fill(owners().map(ownerRow), at);
    }
  }
  function drawTabs(): void {
    fillTabs(frame, ['<span class="mn-tabtext"><b>' + phrase("All") + "</b><span>" + (G.party.length === 1 ? phrase("1 hero") : phrase("{n} heroes", { n: G.party.length })) + "</span></span>",
      ...G.party.map((a: any) => heroTab(a, mpBar(a)))], filter, showFilter);
  }
  function draw(at = list.at): void {
    drawTabs();
    known = knownSkills(filter ? [G.party[filter - 1]] : G.party);
    if (filter) {
      // One hero's list still says who else knows each skill.
      const all = knownSkills(G.party);
      known = known.map((k) => all.find((x) => x.skill === k.skill) || k);
    }
    empty.style.display = known.length ? "none" : "";
    empty.textContent = filter ? phrase("{name} knows no skills yet.", { name: G.party[filter - 1].name }) : phrase("Nobody here knows a skill yet.");
    list.fill(rows(), at);
    drawSide();
    setFocus("skills");
  }
  function showFilter(i: number): void {
    filter = i;
    frame.say("");
    draw(0);
  }
  function setFocus(next: typeof focus): void {
    focus = next;
    list.focus(focus === "skills");
    people.focus(focus !== "skills");
    frame.setHints(focus === "skills"
      ? [{ keys: ["ok"], label: phrase("Choose") }, { keys: ["pagePrev", "pageNext"], label: phrase("Change hero") }, { keys: ["cancel"], label: phrase("Back") }]
      : [{ keys: ["ok"], label: focus === "targets" ? phrase("Cast") : phrase("Choose") }, { keys: ["cancel"], label: phrase("Back") }]);
  }
  /** Return to the skill list, whatever was open beside it. */
  function back(): void {
    frame.say("");
    setFocus("skills");
    drawSide();
  }

  function choose(): void {
    const s = skill();
    if (!s) return;
    const mine = filter ? G.party[filter - 1] : null;
    const who = mine ? [mine] : owners();
    if (who.length > 1) {
      sysSe("ok");
      setFocus("owners");
      const ready = owners().findIndex((a) => !castProblem(a, s));
      drawSide(Math.max(0, ready));
      frame.say(ownerNote());
      return;
    }
    startCast(who[0]);
  }
  function startCast(a: any): void {
    const s = skill();
    const problem = !worksInMenu(s) ? phrase("This skill only works in battle.") : castProblem(a, s);
    if (problem) {
      sysSe("buzzer");
      frame.say(problem);
      return;
    }
    sysSe("ok");
    caster = a;
    frame.say("");
    if (s.scope === "self") return cast(G.party.indexOf(a));
    setFocus("targets");
    // Start on whoever needs it most.
    let needy = 0, least = 2;
    G.party.forEach((t: any, i: number) => {
      const share = wasteReason(spellEffect(a, s, t), t) ? 2 : t.hp / param(t, "mhp");
      if (share < least) { least = share; needy = i; }
    });
    drawSide(toAll() ? 0 : needy);
  }
  function pickOwner(): void {
    // A click on a face while the skill list is active chooses that hero too.
    startCast(owners()[people.at]);
  }
  function cast(at = people.at): void {
    const s = skill();
    const reasons = G.party.map((t: any) => wasteReason(spellEffect(caster, s, t), t));
    const targets = toAll() ? G.party.filter((_t: any, i: number) => !reasons[i]) : reasons[at] ? [] : [G.party[at]];
    if (!targets.length) {
      sysSe("buzzer");
      frame.say(toAll() ? phrase("Nobody needs this right now.") : reasons[at]);
      return;
    }
    const first = targets[0], hp = first.hp;
    castFromMenu(caster, s, targets);
    sysSe("heal");
    const problem = castProblem(caster, s);
    list.fill(rows(), list.at);
    if (problem) back();
    else drawSide(at);
    drawTabs();
    fillFaces();
    frame.say((targets.length > 1 ? phrase("The party feels better.") : first.hp > hp ? phrase("{name} recovers {amt} HP.", { name: first.name, amt: first.hp - hp }) : phrase("{name} feels better.", { name: first.name })) +
      (problem ? " " + problem : ""));
  }
  const fillFaces = () => placeFaces(frame.win);

  frame.onKey = (k, repeat) => {
    const active = focus === "skills" ? list : people;
    if (k === "up" || k === "down") {
      if (focus === "targets" && toAll()) return;
      active.move(k === "up" ? -1 : 1);
    } else if (repeat && k !== "pagePrev" && k !== "pageNext") return;
    else if (k === "pagePrev" || k === "pageNext") {
      if (focus !== "skills") return;
      sysSe("cursor");
      const n = G.party.length + 1;
      showFilter((filter + (k === "pageNext" ? 1 : n - 1)) % n);
    } else if (k === "ok" || (k === "right" && focus === "skills")) {
      if (focus === "skills") choose();
      else if (focus === "owners") pickOwner();
      else cast();
    } else if (k === "cancel" || (k === "left" && focus !== "skills")) {
      sysSe("cancel");
      if (focus === "skills") frame.close();
      else if (focus === "targets" && !filter && owners().length > 1) {
        setFocus("owners");
        drawSide(owners().indexOf(caster));
        frame.say("");
      } else back();
    }
  };
  draw(0);
  await frame.done;
}
