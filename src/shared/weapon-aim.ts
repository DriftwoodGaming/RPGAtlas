/* RPGAtlas — src/shared/weapon-aim.ts
   Which way the picture of a weapon points, so that a fight on the map can turn it the
   way the hero strikes. Nearly all weapon icons have their business end in the upper
   right corner. A bow is held in the middle and shoots away from its string, which in
   the built-in icons is to the upper left; claws point straight up, a pistol to the
   right. For a picture of their own an author can say it (weapon.mapAim).
   GPL-3.0-or-later (see LICENSE). */

/** Degrees on the screen: 0 = right, 90 = down, -90 = up. */
export const WEAPON_AIMS = [
  { id: "up-right", label: "Up and to the right (most weapons)", deg: -45 },
  { id: "up-left", label: "Up and to the left (most bows)", deg: -135 },
  { id: "up", label: "Straight up", deg: -90 },
  { id: "right", label: "To the right", deg: 0 },
  { id: "left", label: "To the left", deg: 180 },
  { id: "down", label: "Straight down", deg: 90 },
] as const;

/** Built-in icons that don't point to the upper right: from, to, where. */
const BUILT_IN: [number, number, string][] = [
  [53, 53, "up-left"], [79, 79, "up-left"], [91108, 91113, "up-left"], [91781, 91782, "up-left"], // bows
  [91124, 91127, "up"], [91765, 91770, "up"], [91527, 91527, "up"], [91647, 91647, "up"], // claws, knuckles, paw, fist
  [91138, 91139, "up"], [91141, 91145, "up"], [91699, 91699, "up"], // boomerangs, slingshot, fans, harps, wings
  [91132, 91135, "right"], [91661, 91661, "down"], // pistols, falling arrows
];

export function weaponAim(weapon: { icon?: number; mapAim?: string } | null | undefined): number {
  const icon = Number(weapon && weapon.icon), row = BUILT_IN.find(([a, b]) => icon >= a && icon <= b);
  const id = (weapon && weapon.mapAim) || (row ? row[2] : "up-right");
  return (WEAPON_AIMS.find((a) => a.id === id) || WEAPON_AIMS[0]).deg;
}

/** How to draw it so that it points along `angle` (radians): the turn, and whether to
 *  flip it first. A picture that lies on its side, like a pistol, would be upside down
 *  when it points to the left. */
export function turnOfWeapon(weapon: { icon?: number; mapAim?: string } | null | undefined, angle: number): { turn: number; flip: boolean } {
  const deg = weaponAim(weapon), aim = (deg * Math.PI) / 180;
  const flat = deg === 0 || deg === 180, flip = flat && Math.cos(angle - aim) < -0.01;
  return { turn: flip ? angle + aim : angle - aim, flip };
}
