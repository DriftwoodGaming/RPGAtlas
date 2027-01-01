/* RPGAtlas — src/shared/map-foe.ts
   What an enemy is like when it walks about on the map (Action Combat): ready-made
   personalities, the settings an author can change, how the two are put together, and
   plain words for all of it. Set once per enemy in Database, or for a single event.
   No DOM and no dice. GPL-3.0-or-later (see LICENSE). */

import { say } from "./words.js";
import type { ActionCombat, Enemy, FoePhase, FoeSettings } from "./schema.js";
import type { Shape } from "./fight-shapes.js";
import type { Shot } from "./weapon-moves.js";

/** Every setting filled in. */
export type Foe = Required<FoeSettings>;

export interface FoeKind {
  id: string;
  name: string;
  hint: string;
  /** What differs from BASE. */
  set: Partial<FoeSettings>;
}
type Option = { v: string; l: string };

const BASE: Foe = {
  kind: "wanderer", idle: "wander", roam: 3, fight: "chase", attacks: [], touch: true, sight: 4, walls: true, speed: 3, pace: 2,
  power: 100, damage: 0, leash: 8, fleeAt: 0, call: 0, hp: 0, push: 1, steady: false, solid: 0, music: "", phases: [],
};

export const FOE_KINDS: readonly FoeKind[] = [
  { id: "wanderer", name: "Wanderer", hint: "Strolls about, and goes for the hero when they come close.", set: {} },
  { id: "guard", name: "Guard", hint: "Stands at its post, fights whoever comes near, then walks back.", set: { idle: "stand", attacks: ["strike"], touch: false, sight: 5, leash: 6 } },
  { id: "patroller", name: "Patroller", hint: "Walks up and down, and attacks when it sees the hero.", set: { idle: "sides", roam: 4, attacks: ["strike"], touch: false, sight: 5, leash: 9 } },
  { id: "chaser", name: "Hunter", hint: "Sees far, runs fast and follows a long way.", set: { attacks: ["strike"], touch: false, sight: 8, leash: 0, speed: 4 } },
  { id: "archer", name: "Archer", hint: "Shoots from far away and backs off when the hero comes close.", set: { idle: "stand", fight: "distance", attacks: ["shot"], touch: false, sight: 7, leash: 8 } },
  { id: "charger", name: "Charger", hint: "Lowers its head, then storms straight ahead. Dizzy when it hits a wall.", set: { attacks: ["charge"], sight: 6, leash: 10 } },
  { id: "ambusher", name: "Ambusher", hint: "Hides until the hero is right next to it, then jumps out.", set: { idle: "hide", attacks: ["strike"], touch: false, sight: 2, leash: 7, speed: 4 } },
  { id: "coward", name: "Coward", hint: "Runs away from the hero. Good for something worth catching.", set: { fight: "flee", touch: false, sight: 5, leash: 0, speed: 4 } },
  { id: "turret", name: "Turret", hint: "Never moves, and shoots at whoever it can see.", set: { idle: "stand", fight: "stay", attacks: ["shot"], touch: false, sight: 8, leash: 0, push: 0 } },
  { id: "boss", name: "Boss", hint: "Several attacks, can't be pushed or startled, and changes when it is hurt.", set: {
    idle: "stand", attacks: ["strike", "slam", "charge"], touch: false, sight: 8, leash: 0, push: 0, steady: true, phases: [{ below: 50, pace: 3, speed: 4 }] } },
  { id: "dummy", name: "Training dummy", hint: "Only stands there and gets hit.", set: { idle: "stand", fight: "ignore", touch: false, leash: 0, push: 0, steady: true } },
];
export const foeKind = (id: unknown): FoeKind => FOE_KINDS.find((k) => k.id === id) || FOE_KINDS[0];

// ---- the choices, in the words the editor uses ----
export const IDLE: readonly Option[] = [
  { v: "stand", l: "Stands still" }, { v: "wander", l: "Strolls about" }, { v: "sides", l: "Walks left and right" },
  { v: "updown", l: "Walks up and down" }, { v: "square", l: "Walks around in a square" }, { v: "hide", l: "Hides out of sight" },
];
export const FIGHT: readonly Option[] = [
  { v: "chase", l: "Runs after them" }, { v: "distance", l: "Keeps its distance" }, { v: "stay", l: "Stays where it is" },
  { v: "flee", l: "Runs away from them" }, { v: "ignore", l: "Doesn't care" },
];
export const SPEEDS: readonly Option[] = ["Very slow", "Slow", "Normal", "Fast", "Very fast"].map((l, i) => ({ v: String(i + 1), l }));
export const PACES: readonly Option[] = ["Slow, easy to read", "Normal", "Quick", "Very quick"].map((l, i) => ({ v: String(i + 1), l }));
/** Tiles a tick. The hero walks at 0.085. */
export const foeSpeed = (n: number): number => [0.022, 0.034, 0.048, 0.066, 0.09][Math.max(1, Math.min(5, Math.round(n) || 3)) - 1];
/** What warnings and rests last, times the usual. */
export const paceOf = (n: number): number => [1.5, 1, 0.72, 0.52][Math.max(1, Math.min(4, Math.round(n) || 2)) - 1];

/** One way an enemy attacks. `warn`, `live` and `rest` are ticks at the normal pace. */
export interface FoeAttack {
  id: string;
  name: string;
  hint: string;
  /** Used when the hero is between these many tiles away. */
  from: number;
  to: number;
  warn: number;
  live: number;
  rest: number;
  power: number;
  /** Tiles the hero is pushed. */
  push: number;
  shape?: Shape;
  shot?: Shot;
  /** Degrees off the straight line for every shot. */
  turns?: number[];
  /** Tiles it storms ahead. */
  dash?: number;
}
const BOLT: Shot = { look: "orb", speed: 0.085, range: 9, size: 0.28 };
const spread = (n: number, step: number): number[] => Array.from({ length: n }, (_, i) => (i - (n - 1) / 2) * step);
export const FOE_ATTACKS: readonly FoeAttack[] = [
  { id: "strike", name: "Strike", hint: "A quick blow right in front of it.", from: 0, to: 1.5, warn: 24, live: 6, rest: 50, power: 1, push: 0, shape: { kind: "arc", r: 1.3, deg: 110 } },
  { id: "slam", name: "Slam", hint: "Hits the ground all around itself.", from: 0, to: 2.1, warn: 52, live: 7, rest: 70, power: 1.35, push: 1, shape: { kind: "arc", r: 1.9, deg: 360 } },
  { id: "charge", name: "Charge", hint: "Storms straight ahead. Step aside!", from: 1.6, to: 6.5, warn: 46, live: 60, rest: 75, power: 1.25, push: 1, dash: 6, shape: { kind: "lane", r: 6, w: 0.35 } },
  { id: "shot", name: "Shot", hint: "One shot at the hero.", from: 1.2, to: 9, warn: 30, live: 2, rest: 75, power: 0.8, push: 0, shot: BOLT, turns: [0] },
  { id: "spread", name: "Three shots", hint: "Three shots side by side.", from: 0, to: 8, warn: 40, live: 2, rest: 95, power: 0.75, push: 0, shot: BOLT, turns: spread(3, 24) },
  { id: "ring", name: "Ring of shots", hint: "Shots in all directions. Stand between them.", from: 0, to: 9, warn: 52, live: 2, rest: 120, power: 0.75, push: 0, shot: { ...BOLT, speed: 0.065 }, turns: spread(10, 36) },
  { id: "skill", name: "Its own skills", hint: "Whatever its Actions list in Database says: spells, healing, calling for help.", from: 0, to: 8, warn: 40, live: 4, rest: 95, power: 1, push: 0 },
];
export const foeAttack = (id: string): FoeAttack | undefined => FOE_ATTACKS.find((a) => a.id === id);

// ---- putting it together ----
const words = (list: readonly Option[], v: unknown): string => (list.find((o) => o.v === String(v)) || list[0]).l;

/** What an enemy is like on the map when nobody ever chose: from what it is in battle. */
export function guessFoe(enemy: Enemy | null | undefined): Partial<FoeSettings> {
  if (!enemy) return { kind: "wanderer" };
  const st = enemy.stats || ({} as Enemy["stats"]);
  if (enemy.boss) return { kind: "boss" };
  if (Number(st.mat) > Number(st.atk) * 1.15 && (enemy.actions || []).some((a) => a.skillId)) return { kind: "archer", attacks: ["shot", "skill"] };
  if ((enemy.actions || []).some((a) => a.act === "flee")) return { kind: "wanderer", fleeAt: 30 };
  return Number(st.def) > Number(st.atk) * 1.1 ? { kind: "charger", speed: 2 } : { kind: "wanderer" };
}

/** The settings an enemy has on the map before a single event changes any. */
export const enemyFoe = (enemy: Enemy | null | undefined): Partial<FoeSettings> =>
  enemy && enemy.map && enemy.map.kind ? enemy.map : guessFoe(enemy);

const clean = (o: Partial<FoeSettings>): Partial<FoeSettings> =>
  Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined && v !== null)) as Partial<FoeSettings>;

/** On the map blows come fast, one after the other: a boss has this many times the HP it
 *  has in a battle in turns, unless somebody wrote a number for it. */
export const BOSS_HP = 3;

/** Everything about this enemy event: what its kind brings, what was changed for the
 *  enemy in Database, and what was changed for this event alone. */
export function foeOf(enemy: Enemy | null | undefined, combat?: Pick<ActionCombat, "own"> | null): Foe {
  const base = enemyFoe(enemy), own = (combat && combat.own) || {};
  const kind = foeKind(own.kind || base.kind);
  const mine = !own.kind || own.kind === base.kind ? clean(base) : {};
  const foe = { ...BASE, ...kind.set, ...mine, ...clean(own), kind: kind.id };
  if (!foe.hp && foe.kind === "boss" && enemy) foe.hp = (Number(enemy.stats && enemy.stats.mhp) || 1) * BOSS_HP;
  return foe;
}

/** What this foe has become with `share` percent of its HP left. */
export function phaseNow(foe: Foe, share: number): { index: number; foe: Foe } {
  let index = -1, now = foe;
  const list = foe.phases.map((p, i) => ({ p, i })).filter(({ p }) => share <= Number(p.below)).sort((a, b) => Number(b.p.below) - Number(a.p.below));
  for (const { p, i } of list) {
    index = i;
    now = { ...now };
    if (p.attacks && p.attacks.length) now.attacks = p.attacks;
    if (p.pace) now.pace = p.pace;
    if (p.speed) now.speed = p.speed;
    if (p.power) now.power = p.power;
  }
  return { index, foe: now };
}
export const newPhase = (): FoePhase => ({ below: 50, pace: 3 });

/** The attacks of a foe, without names nobody knows. */
export const attacksOf = (foe: Foe): FoeAttack[] => foe.attacks.map(foeAttack).filter((a): a is FoeAttack => !!a);

/** Does it hurt anybody at all? */
export const harmless = (foe: Foe): boolean => !foe.touch && !foe.attacks.length;

// ---- plain words ----
const and = (list: string[]): string => (list.length < 2 ? list.join("") : say("{list} and {last}", { list: list.slice(0, -1).join(", "), last: list[list.length - 1] }));
const tiles = (n: number): string => (n === 1 ? say("1 tile") : say("{n} tiles", { n }));
const IDLE_WORDS: Record<string, string> = {
  stand: "stands still", wander: "strolls about near its place", sides: "walks left and right", updown: "walks up and down",
  square: "walks around in a square", hide: "hides out of sight",
};
const FIGHT_WORDS: Record<string, string> = {
  chase: "runs after them", distance: "keeps its distance", stay: "stays where it is", flee: "runs away",
};
const ATTACK_WORDS: Record<string, string> = {
  strike: "strikes", slam: "slams the ground", charge: "charges", shot: "shoots", spread: "fires three shots", ring: "fires in all directions", skill: "uses its own skills",
};

/** One or two sentences that say what this enemy does. */
export function foeSentence(name: string, foe: Foe): string {
  const idle = say(IDLE_WORDS[foe.idle] || IDLE_WORDS.stand);
  if (foe.fight === "ignore") return harmless(foe) ? say("{name} {idle} and never hurts anybody.", { name, idle })
    : say("{name} {idle}. It pays no attention to the hero, but touching it hurts.", { name, idle });
  const does = [FIGHT_WORDS[foe.fight] || FIGHT_WORDS.chase, ...attacksOf(foe).map((a) => ATTACK_WORDS[a.id])].map((w) => say(w));
  if (foe.touch) does.push(say("hurts by touching"));
  const far = tiles(foe.sight), then = and(does);
  const parts = [foe.idle === "hide" ? say("{name} {idle} until the hero is within {far}. Then it {then}.", { name, idle, far, then })
    : say("{name} {idle} until the hero is seen within {far}. Then it {then}.", { name, idle, far, then })];
  if (foe.fleeAt > 0) parts.push(say("Below {n}% HP it runs away.", { n: foe.fleeAt }));
  if (foe.call > 0) parts.push(say("It calls friends within {far}.", { far: tiles(foe.call) }));
  if (foe.leash > 0 && foe.fight !== "stay") parts.push(say("It goes back when it is more than {far} from its place.", { far: tiles(foe.leash) }));
  if (foe.phases.length) parts.push(foe.phases.length === 1 ? say("It changes at {n}% HP.", { n: foe.phases[0].below }) : say("It changes {n} times as it gets hurt.", { n: foe.phases.length }));
  return parts.join(" ");
}
/** A few words for lists: "Archer · fast · sees 7 tiles". */
export const foeShort = (foe: Foe): string =>
  [say(foeKind(foe.kind).name), foe.speed !== 3 && foe.fight !== "stay" && foe.fight !== "ignore" ? say(words(SPEEDS, foe.speed)).toLowerCase() : "", foe.fight !== "ignore" ? say("sees {far}", { far: tiles(foe.sight) }) : ""].filter(Boolean).join(" · ");

// ---- how hard is it? ----
interface HeroNumbers { mhp: number; atk: number; def: number; mat: number; mdf: number }
export interface Danger { hits: number; bears: number; word: string; text: string }

/** What an ordinary blow takes, before luck: the battle rules without dice. */
export const plainBlow = (atk: number, def: number): number => Math.max(1, atk * 2 - def * 1.2);
/** What a blow on the map takes, compared with a battle in turns. On the map a player who
 *  is awake avoids most of them, so the ones that land must not be weaker. */
export const MAP_BLOW = 1;

/** How many ordinary hits it takes, how many of its own a hero can take, and one word for it. */
export function dangerOf(enemy: Enemy, foe: Foe, hero: HeroNumbers): Danger {
  const st = enemy.stats, hp = foe.hp || Number(st.mhp) || 1;
  const hits = Math.max(1, Math.ceil(hp / plainBlow(hero.atk, Number(st.def) || 0)));
  const list = attacksOf(foe), hardest = Math.max(foe.touch ? 0.8 : 0, ...list.map((a) => a.power));
  const blow = foe.damage || Math.max(1, plainBlow(Number(st.atk) || 0, hero.def) * MAP_BLOW * hardest * (foe.power / 100));
  const bears = harmless(foe) ? Infinity : Math.max(1, Math.ceil(hero.mhp / blow));
  const score = bears === Infinity ? 0 : (hits / 4) * (8 / bears) * (list.length > 1 ? 1.3 : 1);
  const word = bears === Infinity ? "Harmless" : score < 0.35 ? "Very easy" : score < 1 ? "Easy" : score < 2.5 ? "Fair" : score < 6 ? "Hard" : score < 14 ? "Very hard" : "Far too strong";
  const times = (n: number): string => (n > 60 ? say("more than 60") : say("about {n}", { n }));
  const text = (hits === 1 ? say("falls after {n} hit", { n: times(hits) }) : say("falls after {n} hits", { n: times(hits) })) +
    (bears === Infinity ? "" : bears === 1 ? say(", and one blow is enough for the hero") : say(", and the hero can take {n}", { n: times(bears) }));
  return { hits, bears, word, text };
}
