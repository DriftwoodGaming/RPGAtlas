/* RPGAtlas — src/engine/scenes/battle-poses.ts
   What a hero's body is doing in a side-view battle: how they stand while they
   wait, and the short poses they strike when they act or are hit. The pictures
   come from js/art-people.js; heroes with a picture of another kind (animals,
   imported sheets) have no poses and keep the one they came with. The choice of
   pose is free of page access so tests-unit/battle-poses.test.ts can check it.
   GPL-3.0-or-later (see LICENSE). */

/* eslint-disable @typescript-eslint/no-explicit-any */

export type Pose =
  | "ready" | "run" | "windup" | "strike" | "aim" | "cast" | "release" | "raise"
  | "guard" | "hurt" | "weary" | "fallen" | "cheer";

/** What decides how a hero stands while nothing is happening to them. */
export interface Condition { hp: number; mhp: number; won?: boolean; helpless?: boolean; guarding?: boolean }

export function restingPose(c: Condition): Pose {
  if (c.hp <= 0) return "fallen";
  if (c.won) return "cheer";
  if (c.guarding && !c.helpless) return "guard";
  return c.helpless || c.hp <= c.mhp / 4 ? "weary" : "ready";
}

/** Poses one after another, each for that many milliseconds. */
export type Moves = [Pose, number][];

/** Poses for each kind of action, in step with what battle.ts plays meanwhile. */
export const MOVES: Record<"blow" | "shot" | "swing" | "item" | "heal" | "spell", Moves> = {
  blow: [["run", 210], ["windup", 110], ["strike", 300]],
  shot: [["aim", 620]],
  swing: [["windup", 160], ["strike", 320]],
  item: [["raise", 650]],
  heal: [["cast", 420], ["raise", 420]],
  spell: [["cast", 420], ["release", 420]],
};

export interface HeroPoses {
  /** Go through some poses, then stand as before. A new call cuts the old one short. */
  play(hero: any, moves: Moves): void;
  /** Look again at how everybody stands. */
  settle(): void;
}

export function createHeroPoses(host: {
  heroes(): any[];
  condition(hero: any): Condition;
  /** Shows the hero in that pose. */
  show(index: number, pose: Pose): void;
  pace(): number;
}): HeroPoses {
  const acting = new Map<any, any>(); // hero -> the timer of the pose they hold
  const shown = new Map<any, Pose>();
  function show(hero: any, pose: Pose): void {
    const i = host.heroes().indexOf(hero);
    if (i < 0 || shown.get(hero) === pose) return;
    shown.set(hero, pose);
    host.show(i, pose);
  }
  function rest(hero: any): void {
    const pose = restingPose(host.condition(hero));
    if (pose === "fallen") {
      clearTimeout(acting.get(hero));
      acting.delete(hero);
    }
    if (!acting.has(hero)) show(hero, pose);
  }
  function play(hero: any, moves: Moves): void {
    if (!host.heroes().includes(hero)) return; // an enemy, or a friend's hero
    clearTimeout(acting.get(hero));
    acting.delete(hero);
    const [next, ...later] = moves;
    if (!next || host.condition(hero).hp <= 0) return rest(hero);
    show(hero, next[0]);
    acting.set(hero, setTimeout(() => play(hero, later), next[1] / host.pace()));
  }
  return { play, settle: () => host.heroes().forEach(rest) };
}
