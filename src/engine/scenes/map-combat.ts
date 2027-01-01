/* RPGAtlas — src/engine/scenes/map-combat.ts
   Action Combat: fights right on the map. This file holds the parts together: one tick
   of everything that isn't a hero (map-hero.ts) or an enemy (map-foes.ts), when a fight
   starts and is over, what the battle rules (fight-rules.ts) report back, and the few
   doors through which the rest of the engine reaches it.

   Fights belong to the machine that runs the world: a game played alone, or the host of
   a room. Everything stands still while an event or a menu holds the player.
   GPL-3.0-or-later (see LICENSE). */

/* eslint-disable @typescript-eslint/no-explicit-any */

import { say as phrase } from "../../shared/words.js";
import { Music } from "../../shared/deps.js";
import { inFight } from "../../shared/foe-brain.js";
import { ctx, fns } from "../state/engine-context.js";
import { G } from "../state/game-state.js";
import { playMapAnimation, playMapEffect } from "../anim-glue.js";
import { skillSound } from "../../shared/sound-picks.js";
import { createFightRules, type FightRules } from "./fight-rules.js";
import { between, bodyOf, fight, say, seeOver, sound, tickFloats, usesActionCombat, type Flying } from "./fight-state.js";
import { foes, forgetReturning, refreshFoe, spawnFoe, tickReturning } from "./map-foes.js";
import { entityOf, forgetHero, friendsTick, guardsAgainst, hero, heroStruck, heroTick, press, untouchable } from "./map-hero.js";

/** Ticks of peace after which a fight is over, and ticks to a round. */
const PEACE = 200;
const ROUND = 150;

/** Where a fighter of the rules stands on the map. */
const bodyFor = (b: any): any => (b.d ? b.rt || G.player : entityOf(b));

/** The rules of the fight that is on. One set per fight, so that "once a battle" and
 *  "times a battle" mean this one. */
function fightRules(): FightRules {
  if (fight.rules) return fight.rules;
  fight.round = ROUND;
  fight.rules = createFightRules({
    hit(b, dmg, how) {
      const who = bodyFor(b);
      if (dmg <= 0) return say(who, "0", "#c8ccd8", { size: 13 });
      const strong = how.rate != null && how.rate > 1.15, weak = how.rate != null && how.rate < 0.85;
      if (b.d) {
        b.rt.combat.barT = 240;
        say(who, dmg + (how.critical ? "!" : ""), how.critical ? "#ffb648" : strong ? "#ffd86a" : how.color || "#fff3c4", { size: how.critical ? 23 : 17 });
        if (strong || weak) say(who, strong ? phrase("WEAK") : phrase("RESISTED"), strong ? "#ffd86a" : "#a8b0c8", { size: 11, up: 0.6 });
      } else say(who, "-" + dmg, how.color || "#ff8a80", { size: 18 });
    },
    heal: (b, amount, unit) => say(bodyFor(b), "+" + amount + (unit === "MP" ? " " + phrase("MP") : ""), unit === "MP" ? "#8ac8ff" : "#8af0a0", { size: 16 }),
    note: (b, text, color) => say(bodyFor(b), text, color || "#d8e0ff", { size: 12, up: 0.45 }),
    cast(by, on, skill) {
      const targets = (on.length ? on : [by]).slice(0, 5).map(bodyFor);
      if (skill.animationId) for (const t of targets) void playMapAnimation(skill.animationId, t, false);
      else {
        sound(skillSound(skill), targets[0], 0.8);
        targets.forEach((t, i) => playMapEffect(skill, t, { color: skill.color, delay: i * 60 }));
      }
    },
    flare(hero, piece) {
      const who = entityOf(hero);
      say(who, piece.name + "!", "#ffe08a", { size: 13, up: 0.75, icon: piece.icon, life: 60 });
      playMapEffect("aura", who, { scale: 0.8 });
    },
    joined: (en, by) => void spawnFoe(en.d.id, by && by.rt, en),
    near: (hero) => foes().filter((rt) => between(entityOf(hero), rt).dist < 4.5 && inFight(rt.combat.mind))
      .sort((x, y) => between(G.player, x).dist - between(G.player, y).dist).map((rt) => rt.combat.en),
    commonEvent: (id) => fns.runHudCommonEvent(id),
  });
  return fight.rules;
}

/** Things flying about. */
function tickFlying(): void {
  const p = G.player;
  fight.flying = fight.flying.filter((f) => {
    f.age++;
    f.x += f.ux * f.shot.speed;
    f.y += f.uy * f.shot.speed;
    f.left -= f.shot.speed;
    const at = { rx: f.x, ry: f.y + 0.15 };
    if (f.left <= 0) return false;
    if (!seeOver(Math.round(at.rx), Math.round(at.ry))) {
      fight.sparks.push({ ...at, who: at, t: 4, big: false, color: f.color, turn: f.age % 3 });
      return false;
    }
    if (f.hero) {
      for (const rt of ctx.evRTs) {
        const c = rt.combat;
        if (!c || rt.erased || c.dead || !c.en.alive || c.solid > 0 || f.met.has(rt) || between(at, rt).dist > f.shot.size * 0.5 + bodyOf(rt)) continue;
        f.met.add(rt);
        f.land(rt);
        if (!f.shot.through) return false;
      }
      return true;
    }
    if (f.met.has(p) || between(at, p).dist > f.shot.size * 0.5 + 0.3) return true;
    if (untouchable()) {
      if (f.foe.combat) heroStruck(f.foe, { type: "attack" }, 1, 0, 0, f.ux, f.uy, true);
      f.met.add(p);
      return true;
    }
    if (guardsAgainst(f.ux, f.uy) === "perfect") return turnBack(f);
    f.met.add(p);
    f.land(p);
    return false;
  });
}
/** A perfect guard sends the shot back to where it came from. */
function turnBack(f: Flying): boolean {
  const rt = f.foe, land = f.land;
  land(G.player); // tells the hero's side: the ring, the spark, the words
  Object.assign(f, {
    ux: -f.ux, uy: -f.uy, left: 9, hero: G.party[0], back: true, shot: { ...f.shot, speed: f.shot.speed * 1.8 }, met: new Set(),
    land(hit: any) {
      void fightRules().strike(G.party[0], [hit.combat.en], { power: 1.3, done: (en, out) => { if (en.rt && en.rt.combat) { en.rt.combat.flash = 9; if (out.landed) sound("hit", en.rt); } } });
    },
  });
  if (rt && rt.combat && !rt.combat.dead && !rt.erased) {
    const { dx, dy, dist } = between(G.player, rt);
    if (dist > 0.1) { f.ux = dx / dist; f.uy = dy / dist; }
  }
  return true;
}

/** One tick of the fight. `control` = the player may act; nothing here moves while an
 *  event holds them, except for the numbers floating up. */
export function tickFight(control: boolean): void {
  tickFloats();
  for (const s of fight.sparks) s.t++;
  fight.sparks = fight.sparks.filter((s) => s.t < 14);
  // Somebody talks, or an event runs: strength gathered before that is lost, or letting
  // go of the button in between would strike as soon as it is over.
  if (ctx.blockingRun) { hero.held = 0; return; }
  heroTick(control);
  if (ctx.blockingRun) return; // the last hero fell, or a skill started an event
  tickFlying();
  friendsTick();
  tickReturning();
  const at = foes().filter((rt) => inFight(rt.combat.mind) || (rt.combat.foe.fight === "ignore" && rt.combat.barT > 0));
  fight.boss = at.find((rt) => rt.combat.boss) || (fight.boss && !fight.boss.erased && fight.boss.combat && fight.calm < 40 ? fight.boss : null);
  if (at.length) {
    fight.on = true;
    fight.calm = 0;
  } else if (fight.on && ++fight.calm > (fight.music != null ? 90 : PEACE)) endFight();
  if (fight.on && --fight.round <= 0) {
    fight.round = ROUND;
    void fightRules().round();
  }
}
function endFight(): void {
  fight.on = false;
  fight.calm = 0;
  fight.boss = null;
  void fight.rules?.end();
  fight.rules = null;
  if (fight.music != null) Music.play(fight.music, 900);
  fight.music = null;
}
/** Another map, a loaded game, a new game: nothing of the fight goes along. */
function resetFight(): void {
  if (fight.rules) void fight.rules.end();
  Object.assign(fight, { rules: null, floats: [], flying: [], sparks: [], stop: 0, on: false, calm: 0, round: 0, music: null, boss: null });
  forgetHero();
  forgetReturning();
}
/** The short stop when a blow lands. Counts down; true = this tick, nothing moves. */
export function fightStands(): boolean {
  if (fight.stop <= 0) return false;
  fight.stop--;
  return true;
}
/** The action button found nobody to talk to: with an enemy right there, it attacks. */
export function attackInstead(): boolean {
  if (!usesActionCombat() || G.vehicle || !foes().some((rt) => between(G.player, rt).dist < 1.9)) return false;
  press("attack");
  return true;
}

fns.refreshFoe = refreshFoe;
fns.resetFight = resetFight;
fns.fightRules = fightRules;
fns.heroStruck = heroStruck;
fns.pressAttack = () => { if (usesActionCombat()) press("attack"); };
