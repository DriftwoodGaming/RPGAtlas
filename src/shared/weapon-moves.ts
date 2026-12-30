/* RPGAtlas — src/shared/weapon-moves.ts
   How each kind of weapon fights on the map (Action Combat): its strokes, how far they
   reach, how long they take, and the stronger move after holding the button. Times are
   ticks, 60 to a second; lengths are tiles. The damage itself comes from the battle
   rules; `power` only says how this stroke compares to an ordinary attack.
   GPL-3.0-or-later (see LICENSE). */

import type { Shape } from "./fight-shapes.js";

export interface Shot {
  look: "arrow" | "orb" | "spark" | "wave";
  /** Tiles a tick, tiles until it is gone, and its size. */
  speed: number;
  range: number;
  size: number;
  /** Goes on through enemies. */
  through?: boolean;
}
export interface Stroke {
  /** Before it hurts, while it hurts, and until the next one may start. */
  wind: number;
  live: number;
  rest: number;
  shape?: Shape;
  shots?: { shot: Shot; turn: number }[];
  power: number;
  /** Tiles the enemy is pushed. */
  push: number;
  /** Ticks the enemy can't act. */
  stun: number;
  /** The weapon swings the other way. */
  back?: boolean;
  /** Steps forward with the blow when there is room. */
  lunge?: boolean;
}
export interface WeaponStyle {
  id: string;
  name: string;
  hint: string;
  strokes: Stroke[];
  charged: Stroke;
  chargedName: string;
  /** Ticks the button is held for the charged move. */
  charge: number;
  /** Strikes with Magic instead of Attack. */
  magic?: boolean;
  /** Times the damage from behind. */
  sneak?: number;
}

const arc = (r: number, deg: number): Shape => ({ kind: "arc", r, deg });
const lane = (r: number, w = 0.2): Shape => ({ kind: "lane", r, w });
const circle = (at: number, r: number): Shape => ({ kind: "circle", at, r });
const hit = (wind: number, live: number, rest: number, shape: Shape, power: number, push = 0, stun = 12, more: Partial<Stroke> = {}): Stroke =>
  ({ wind, live, rest, shape, power, push, stun, ...more });
const shoot = (wind: number, rest: number, shot: Shot, power: number, turns = [0], push = 0, stun = 10): Stroke =>
  ({ wind, live: 2, rest, shots: turns.map((turn) => ({ shot, turn })), power, push, stun });

const ARROW: Shot = { look: "arrow", speed: 0.2, range: 7, size: 0.22 };
const ORB: Shot = { look: "orb", speed: 0.11, range: 6, size: 0.4 };
const SPARK: Shot = { look: "spark", speed: 0.18, range: 5.5, size: 0.26 };

export const WEAPON_STYLES: readonly WeaponStyle[] = [
  {
    id: "fists", name: "Fists", hint: "Quick jabs, close up.", charge: 34,
    strokes: [hit(3, 5, 6, lane(1.05), 0.6), hit(3, 5, 6, lane(1.05), 0.6, 0, 12, { back: true }), hit(5, 6, 12, lane(1.15), 1, 1)],
    charged: hit(4, 7, 14, lane(1.6, 0.3), 1.8, 2, 40, { lunge: true }), chargedName: "Big punch",
  },
  {
    id: "dagger", name: "Dagger", hint: "Very quick and short. Much stronger from behind.", charge: 30, sneak: 2,
    strokes: [hit(2, 4, 5, lane(1.15), 0.55), hit(2, 4, 5, lane(1.15), 0.55, 0, 10, { back: true }), hit(3, 5, 9, lane(1.25), 0.8, 0, 14)],
    charged: hit(3, 8, 10, lane(2.4, 0.25), 1.6, 0, 24, { lunge: true }), chargedName: "Dash cut",
  },
  {
    id: "sword", name: "Sword", hint: "Three wide cuts in a row; the third one pushes.", charge: 40,
    strokes: [hit(4, 6, 8, arc(1.3, 110), 0.85), hit(4, 6, 8, arc(1.3, 110), 0.85, 0, 12, { back: true }), hit(6, 7, 14, arc(1.45, 140), 1.3, 1, 18)],
    charged: hit(5, 12, 16, arc(1.6, 360), 1.7, 1, 26), chargedName: "Spin",
  },
  {
    id: "axe", name: "Axe", hint: "Slow and heavy, all around the front, with a big push.", charge: 52,
    strokes: [hit(12, 8, 18, arc(1.45, 190), 1.5, 2, 24)],
    charged: hit(12, 10, 24, circle(1.1, 1.25), 2.7, 2, 45), chargedName: "Splitting blow",
  },
  {
    id: "spear", name: "Spear", hint: "Reaches two tiles, straight ahead.", charge: 42,
    strokes: [hit(6, 6, 9, lane(2.15), 0.95, 1), hit(6, 6, 13, lane(2.15), 1.1, 1, 16)],
    charged: hit(6, 12, 16, lane(3.4, 0.3), 1.9, 2, 28, { lunge: true }), chargedName: "Long thrust",
  },
  {
    id: "bow", name: "Bow", hint: "Shoots arrows from a safe distance.", charge: 44,
    strokes: [shoot(8, 16, ARROW, 0.8)],
    charged: shoot(6, 18, { ...ARROW, speed: 0.26, range: 10, size: 0.3, through: true }, 1.8, [0], 1, 24), chargedName: "Piercing arrow",
  },
  {
    id: "staff", name: "Staff", hint: "Throws slow, large balls of magic. Uses Magic, not Attack.", charge: 50, magic: true,
    strokes: [shoot(9, 18, ORB, 0.9, [0], 1)],
    charged: shoot(8, 24, { ...ORB, speed: 0.1, size: 0.75, range: 7, through: true }, 1.9, [0], 1, 30), chargedName: "Great orb",
  },
  {
    id: "wand", name: "Wand", hint: "Quick little sparks. Uses Magic, not Attack.", charge: 40, magic: true,
    strokes: [shoot(4, 11, SPARK, 0.6)],
    charged: shoot(6, 20, { ...SPARK, range: 6 }, 0.8, [-26, -13, 0, 13, 26], 0, 16), chargedName: "Fan of sparks",
  },
  {
    id: "claw", name: "Claws", hint: "A flurry of fast scratches that never lets go.", charge: 32,
    strokes: [hit(2, 4, 4, arc(1.15, 90), 0.5), hit(2, 4, 4, arc(1.15, 90), 0.5, 0, 12, { back: true }), hit(2, 4, 4, arc(1.15, 90), 0.5), hit(3, 5, 10, arc(1.25, 120), 0.9, 1, 14, { back: true })],
    charged: hit(3, 10, 12, arc(1.5, 200), 1.6, 0, 26, { lunge: true }), chargedName: "Pounce",
  },
  {
    id: "club", name: "Club", hint: "A heavy blow that leaves the enemy dizzy.", charge: 48,
    strokes: [hit(10, 6, 15, circle(0.9, 0.75), 1.25, 1, 50)],
    charged: hit(12, 8, 24, circle(0, 2.1), 1.9, 1, 80), chargedName: "Ground pound",
  },
];
export const weaponStyle = (id: unknown): WeaponStyle => WEAPON_STYLES.find((s) => s.id === id) || WEAPON_STYLES[0];

/** The style a kind of weapon has when the author never chose one: by its name. */
const BY_NAME: [RegExp, string][] = [
  [/dagger|knife|dirk|messer/i, "dagger"], [/axe|scythe/i, "axe"], [/spear|lance|pike|halberd|trident/i, "spear"],
  [/bow|gun|sling|rifle|pistol/i, "bow"], [/staff|rod|stave|cane/i, "staff"], [/wand|tome|book/i, "wand"],
  [/claw|katar/i, "claw"], [/club|mace|hammer|flail|maul/i, "club"], [/glove|fist|knuckle|gauntlet/i, "fists"],
];
export function styleByName(name: unknown): string {
  const row = BY_NAME.find(([re]) => re.test(String(name || "")));
  return row ? row[1] : "sword";
}

interface WeaponLike { wtypeId?: number; mapStyle?: string }
interface StyleProject { system?: { types?: { weaponTypes?: { id: number; name: string }[] }; abs?: { styles?: Record<string, string> } } }

/** How this weapon fights: its own choice, its type's, or by the type's name. No weapon = fists. */
export function styleOfWeapon(proj: StyleProject, weapon: WeaponLike | null | undefined): WeaponStyle {
  if (!weapon) return weaponStyle("fists");
  if (weapon.mapStyle) return weaponStyle(weapon.mapStyle);
  const sys = proj.system || {}, picked = sys.abs && sys.abs.styles && sys.abs.styles[String(weapon.wtypeId)];
  if (picked) return weaponStyle(picked);
  const type = ((sys.types && sys.types.weaponTypes) || []).find((t) => t.id === weapon.wtypeId);
  return weaponStyle(type ? styleByName(type.name) : "sword");
}
export const strokeTicks = (s: Stroke): number => s.wind + s.live + s.rest;
