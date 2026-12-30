/* RPGAtlas — tests-unit/icon-names.test.ts
   The hundreds of icons for items and skills: names, headings and numbers.
   GPL-3.0-or-later (see LICENSE). */
/* eslint-disable @typescript-eslint/no-explicit-any */

import { describe, expect, it } from "vitest";
import { ICON_GROUPS, ICONS } from "../scripts/item-icons.mjs";
import { iconNamesSource, PLAN } from "../scripts/build-icon-set.mjs";
import { STATE_ICONS } from "../scripts/state-icons.mjs";
import { iconGroups, iconName } from "../src/shared/icon-names";
import { dataScript } from "./stock-project";

const { RA } = dataScript();

const ids = [...Array(130).keys(), ...Array.from({ length: 128 }, (_, i) => 90000 + i), ...ICONS.map((_i, n) => RA.MORE_ICON_BASE + n)];

describe("the names of the icons", () => {
  it("js/data.js lists the icons of scripts/item-icons.mjs, in their order", () => {
    expect(JSON.parse(JSON.stringify(RA.MORE_ICONS))).toEqual(ICON_GROUPS.map(([g, rows]: any) => [g, rows.map((r: any) => r[0]).join("|")]));
    expect(iconNamesSource()).toContain("Bronze Dagger|Steel Dagger");
    expect(new Set(ICONS.map((i: any) => i.name)).size).toBe(ICONS.length);
    expect(RA.iconNamed("Bronze Dagger")).toBe(91000);
    expect(RA.iconNamed(ICONS[ICONS.length - 1].name)).toBe(91000 + ICONS.length - 1);
  });
  it("gives every icon a heading and a name of its own", () => {
    const groups = iconGroups(RA, ids);
    expect(groups.map((g) => g.label)).toEqual(["Your icons", "Classics", ...new Set(ICON_GROUPS.map((g: any) => g[0])), "States"]);
    expect(groups.flatMap((g) => g.icons).length).toBe(ids.length);
    const classics = groups[1].icons.map((i) => i.name);
    expect(classics.length).toBe(128);
    expect(classics.slice(64)).toEqual(PLAN.map((p: any) => p.name));
    expect(groups[groups.length - 1].icons.map((i) => i.name).sort()).toEqual(Object.keys(STATE_ICONS).sort());
    expect(iconName(RA, 129)).toBe("Icon 129");
    expect(iconName(RA, RA.iconNamed("Fire Bolt"))).toBe("Fire Bolt");
  });
});
