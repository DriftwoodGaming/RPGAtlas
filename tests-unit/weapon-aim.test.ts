/* RPGAtlas — tests-unit/weapon-aim.test.ts
   Weapons point where the hero strikes, whichever way their picture lies.
   GPL-3.0-or-later (see LICENSE). */
/* eslint-disable @typescript-eslint/no-explicit-any */
import { describe, expect, it } from "vitest";
import { turnOfWeapon, weaponAim, WEAPON_AIMS } from "../src/shared/weapon-aim";
// @ts-expect-error a plain script without types
import { ICON_GROUPS } from "../scripts/item-icons.mjs";

/** Where the business end of the picture is once it is drawn. */
function pointsTo(weapon: any, angle: number): number {
  const { turn, flip } = turnOfWeapon(weapon, angle), aim = (weaponAim(weapon) * Math.PI) / 180;
  return turn + (flip ? -aim : aim);
}
const names: string[] = ICON_GROUPS.flatMap(([, list]: any) => list.map((i: any) => i[0]));
const iconOf = (name: string): number => { const i = names.indexOf(name); expect(i, name).toBeGreaterThanOrEqual(0); return 91000 + i; };

describe("the weapon in the hero's hand", () => {
  const icons = [48, 53, 79, ...["Steel Bow", "Shadow Bow", "Leaf Bow", "Star Bow", "Steel Crossbow", "Slingshot", "Steel Pistol", "Steel Claws", "Wave Fan", "Steel Spear"].map(iconOf)];
  it("points the way the blow goes, in all eight directions", () => {
    for (const icon of icons) for (let i = 0; i < 8; i++) {
      const angle = (i * Math.PI) / 4, to = pointsTo({ icon }, angle);
      expect(Math.cos(to - angle), icon + " at " + i * 45).toBeCloseTo(1, 6);
    }
    for (const a of WEAPON_AIMS) for (const angle of [0, 1.5, 3.1, -1.5]) expect(Math.cos(pointsTo({ icon: 5, mapAim: a.id }, angle) - angle)).toBeCloseTo(1, 6);
  });
  it("knows which built-in pictures are bows, crossbows, claws and pistols", () => {
    for (const n of ["Bronze Bow", "Steel Bow", "Golden Bow", "Crystal Bow", "Ember Bow", "Shadow Bow", "Leaf Bow", "Star Bow"]) expect(weaponAim({ icon: iconOf(n) }), n).toBe(-135);
    for (const n of ["Bronze Crossbow", "Shadow Crossbow", "Steel Dagger", "Steel Staff", "Steel Wand", "Steel Scythe"]) expect(weaponAim({ icon: iconOf(n) }), n).toBe(-45);
    for (const n of ["Bronze Claws", "Shadow Claws", "Slingshot", "Wave Fan", "Silver Harp", "Wooden Boomerang"]) expect(weaponAim({ icon: iconOf(n) }), n).toBe(-90);
    for (const n of ["Bronze Pistol", "Shadow Pistol"]) expect(weaponAim({ icon: iconOf(n) }), n).toBe(0);
  });
  it("never holds a pistol upside down, and the author's own choice counts", () => {
    const icon = iconOf("Steel Pistol");
    expect(turnOfWeapon({ icon }, Math.PI)).toEqual({ turn: Math.PI, flip: true });
    expect(turnOfWeapon({ icon }, 0)).toEqual({ turn: 0, flip: false });
    expect(weaponAim({ icon: 53, mapAim: "right" })).toBe(0);
    expect(weaponAim({ icon: 7000 })).toBe(-45);
    expect(weaponAim(null)).toBe(-45);
  });
});
