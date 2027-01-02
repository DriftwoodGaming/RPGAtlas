/* RPGAtlas — src/engine/combat-hud.ts
   The fighting display of Action Combat: the hero's health, the friends' bars, the quick
   slots with their keys and cooldowns, the bar of a boss, and the keys of the moves until
   the player knows them. It steps aside for messages and menus, and it isn't there at all
   in games without enemies on the map. GPL-3.0-or-later (see LICENSE). */

/* eslint-disable @typescript-eslint/no-explicit-any */

import { say } from "../shared/words.js";
import { Assets, RA } from "../shared/deps.js";
import { el, esc } from "./util.js";
import { ctx } from "./state/engine-context.js";
import { G, dbFor, invCount, param, skillMpCost } from "./state/game-state.js";
import { inputPromptGlyph } from "./input.js";
import { UIStack } from "./ui-stack.js";
import { hudShare } from "./screen-cover.js";
import { barHtml, barTone, barFill, setBar } from "./scenes/battle-bars.js";
import { faceHtml, placeFaces, vitalColor } from "./scenes/menu-frame.js";
import { absHas, absSettings, fight, usesActionCombat } from "./scenes/fight-state.js";
import { coolKey, hero, KNOWN_AFTER, press, slotsOf, type QuickSlot } from "./scenes/map-hero.js";

let root: any = null, lead: any = null, friends: any = null, slots: any = null, tips: any = null, boss: any = null;
let leadSig = "", friendSig = "", slotSig = "", tipSig = "", bossOf: any = null, mark = "";

function build(): void {
  root = el("div", "fight-hud");
  root.append(
    boss = el("div", "fh-boss"),
    el("div", "fh-low"),
  );
  root.lastChild.append(friends = el("div", "fh-friends"), lead = el("div", "fh-lead"), slots = el("div", "fh-slots"), tips = el("div", "fh-tips"));
  ctx.stage.insertBefore(root, ctx.fader);
  leadSig = friendSig = slotSig = tipSig = mark = "";
  bossOf = null;
}

/** Only write what changed: this runs with every picture. */
function setWidth(node: any, cur: number, max: number): void {
  const w = barFill(cur, max) + "%";
  if (node._w !== w) node.style.width = node._w = w;
}
const line = (kind: "hp" | "mp"): string =>
  '<span class="mn-gauge v-' + kind + '"><span class="mn-dim">' + kind.toUpperCase() + '</span><span class="mn-track"><i style="background-color:' + vitalColor(kind) + '"></i></span><span class="mn-num"></span></span>';

function drawLead(): void {
  const a = G.party[0], hp = param(a, "mhp"), mp = param(a, "mmp"), sig = a.actorId + "|" + a.charset + "|" + a.name + "|" + a.level;
  if (sig !== leadSig) {
    leadSig = sig;
    lead.innerHTML = faceHtml(a) + '<span class="fh-vitals"><b>' + esc(a.name) + "<small>" + say("Lv {level}", { level: a.level }) + "</small></b>" + line("hp") + line("mp") + "</span>";
    placeFaces(lead);
  }
  const [h, m] = lead.querySelectorAll(".mn-gauge");
  for (const [row, cur, max] of [[h, a.hp, hp], [m, a.mp, mp]] as [any, number, number][]) {
    setWidth(row.querySelector("i"), cur, max);
    const text = cur + "/" + max, num = row.lastChild;
    if (num.textContent !== text) num.textContent = text;
  }
  h.classList.toggle("v-low", a.hp * 4 <= hp);
  lead.classList.toggle("hurt", hero.stagger > 0);
  lead.classList.toggle("danger", a.hp > 0 && a.hp * 4 <= hp);
}
function drawFriends(): void {
  const others = G.party.slice(1, 5), sig = others.map((a: any) => a.actorId + a.charset).join("|");
  if (sig !== friendSig) {
    friendSig = sig;
    friends.innerHTML = others.map((a: any) => '<span class="fh-friend" title="' + esc(a.name).replace(/"/g, "&quot;") + '">' + faceHtml(a) + '<span class="mn-track"><i></i></span></span>').join("");
    placeFaces(friends);
  }
  others.forEach((a: any, i: number) => {
    const node = friends.children[i], max = param(a, "mhp"), fill = node.querySelector("i"), tone = barTone(barFill(a.hp, max));
    setWidth(fill, a.hp, max);
    const color = tone === "low" ? "#e2523f" : tone === "mid" ? "#e6b93c" : vitalColor("hp");
    if (fill._c !== color) fill.style.backgroundColor = fill._c = color;
    node.classList.toggle("fallen", a.hp <= 0);
  });
}

function slotEntry(s: QuickSlot | null): any {
  return s && RA.byId(s.k === "item" ? dbFor("item") : ctx.proj.skills, s.id);
}
function drawSlots(): void {
  const a = G.party[0], all = absHas("slots") ? slotsOf(a) : [];
  // Empty slots at the end are left out.
  const list = all.slice(0, all.reduce((n, s, i) => (s ? i + 1 : n), 0));
  const device = ctx.Input.activeDevice();
  const pad = device === "gamepad";
  const sig = device + JSON.stringify(list) + a.actorId;
  if (sig !== slotSig) {
    slotSig = sig;
    slots.innerHTML = "";
    list.forEach((s, i) => {
      const entry = slotEntry(s), key = "quick" + i + 1;
      const b = el("button", (entry ? "fh-slot" : "fh-slot empty"),
        (entry ? Assets.iconHtml(entry.icon) : "") + '<i class="fh-cool"></i><span class="fh-cost"></span>' +
        '<span class="fh-key">' + (pad ? "" : device === "touch" ? "" : inputPromptGlyph(key)) + "</span>");
      b.setAttribute("type", "button");
      b.tabIndex = -1;
      if (entry) b.title = entry.name;
      // On its own, so that a tap on a slot isn't a walk to the ground under it.
      b.addEventListener("pointerdown", (e: any) => {
        e.preventDefault();
        e.stopPropagation();
        if (!e.button) press(key as any);
      });
      b.addEventListener("click", (e: any) => e.stopPropagation());
      slots.appendChild(b);
    });
    if (pad && list.length) slots.appendChild(el("span", "fh-padkeys", say("{what} choose {what2} use", { what: inputPromptGlyph("pagePrev"), what2: inputPromptGlyph("pageNext") })));
  }
  if (!slots.firstChild) return;
  list.forEach((s, i) => {
    const node = slots.children[i], entry = slotEntry(s);
    if (!entry) return;
    const c = hero.cool.get(coolKey(a, s!)), left = c && c.left > 0 ? Math.ceil((c.left / c.total) * 100) : 0;
    const cost = s!.k === "item" ? invCount("item", s!.id) : skillMpCost(a, entry);
    const poor = s!.k === "item" ? !cost : a.mp < cost;
    const now = left + "|" + cost + "|" + poor + "|" + (pad && hero.slot === i);
    if (node._now === now) return;
    node._now = now;
    node.querySelector(".fh-cool").style.height = left + "%";
    node.querySelector(".fh-cost").textContent = s!.k === "item" ? "×" + cost : cost ? String(cost) : "";
    node.classList.toggle("poor", poor);
    node.classList.toggle("item", s!.k === "item");
    node.classList.toggle("chosen", pad && hero.slot === i);
  });
}

/** The keys of the moves, each until it has been used a few times. */
function drawTips(): void {
  const known = G.fightKnown || {}, moves: [string, string, boolean][] = [
    ["attack", say("Attack"), true],
    ["charge", say("Hold: strong attack"), absHas("charge") && (known.attack || 0) >= KNOWN_AFTER],
    ["guard", say("Guard"), absHas("guard")],
    ["dodge", say("Dodge"), absHas("dodge")],
    ["switchHero", say("Change hero"), absHas("switch") && G.party.length > 1],
  ];
  const device = ctx.Input.activeDevice(), open = device === "touch" ? [] : moves.filter(([k, , on]) => on && (known[k] || 0) < KNOWN_AFTER);
  const sig = device + open.map((m) => m[0]).join();
  if (sig === tipSig) return;
  tipSig = sig;
  tips.innerHTML = open.map(([k, words]) => "<span>" + inputPromptGlyph(k === "charge" ? "attack" : k) + " " + words + "</span>").join("");
}

function drawBoss(): void {
  const rt = fight.boss, c = rt && !rt.erased && rt.combat;
  if (!c) {
    if (bossOf) { boss.classList.remove("on"); bossOf = null; }
    return;
  }
  if (bossOf !== rt) {
    bossOf = rt;
    boss.innerHTML = "<b>" + esc(c.en.d.name) + "</b>" + barHtml(c.en.hp, c.en.d.stats.mhp);
    boss.classList.add("on");
  }
  setBar(boss.lastChild, c.en.hp, c.en.d.stats.mhp);
}

export function updateCombatHud(): void {
  if (!usesActionCombat() || ctx.scene !== "map" || !G.player || !G.party[0]) {
    if (root) root.style.display = "none";
    return;
  }
  if (!root || !root.isConnected) build();
  const mode = absSettings().hud || "map";
  const about = fight.on || (mode === "map" && ctx.evRTs.some((rt: any) => rt.combat && !rt.erased));
  const show = about && mode !== "never" && !ctx.playerOptions.hudHidden && hudShare() >= 1;
  const away = !!ctx.blockingRun || ctx.menuOpen || UIStack.length > 0;
  const next = (show ? "on" : "") + (away ? " away" : "") + (fight.on ? " fighting" : "");
  if (next !== mark) {
    mark = next;
    root.className = "fight-hud " + next;
    root.style.display = "";
  } else if (root.style.display) root.style.display = "";
  drawBoss();
  if (!show || away) return;
  drawLead();
  drawFriends();
  drawSlots();
  drawTips();
}
