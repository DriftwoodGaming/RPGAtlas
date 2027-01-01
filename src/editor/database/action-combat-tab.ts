/* RPGAtlas — src/editor/database/action-combat-tab.ts
   Database > System > Action Combat: what holds for every fight on the map. How to get an
   enemy onto a map comes first, then what the player can do, what is shown, and how each
   kind of weapon moves.
   Copyright (C) 2026 RPGAtlas contributors — GPL-3.0-or-later (see LICENSE). */
/* eslint-disable @typescript-eslint/no-explicit-any */

import { t as tr } from "../i18n";
import { Assets, RA, editorState as S } from "../editor-state";
import { chk, field, group, h, row, sel, tick, ticks } from "../dom";
import { reachOf } from "../../shared/fight-shapes";
import { strokeTicks, styleByName, WEAPON_STYLES, weaponStyle, type Stroke } from "../../shared/weapon-moves";

/** One key of system.abs; the usual value is left out of the project. */
const at = (key: string, usual: any): any => ({
  get v() { const abs: any = S.proj.system.abs || {}; return abs[key] === undefined ? usual : abs[key]; },
  set v(value: any) {
    const abs: any = (S.proj.system.abs ||= {});
    if (value === usual) delete abs[key]; else abs[key] = value;
  },
});
const reach = (s: Stroke): number => (s.shape ? reachOf(s.shape) : s.shots ? s.shots[0].shot.range : 0);
/** "reaches 1.4 tiles · 3 strokes in 1.1 seconds" */
function styleFacts(id: string): string {
  const w = weaponStyle(id), far = Math.max(...w.strokes.map(reach)), time = w.strokes.reduce((t, s) => t + strokeTicks(s), 0) / 60;
  return [
    tr("Reaches {n} tiles", { n: Math.round(far * 10) / 10 }),
    tr("strokes: {n} in {time} s", { n: w.strokes.length, time: Math.round(time * 10) / 10 }),
    tr("held: {name}", { name: tr(w.chargedName) }),
    w.sneak ? tr("×{n} from behind", { n: w.sneak }) : "",
  ].filter(Boolean).join(" · ");
}
const enemiesOnMaps = (): number => (S.proj.maps || []).reduce((n: number, m: any) => n + (m.events || []).filter((ev: any) => (ev.pages || []).some((p: any) => p.combat && p.combat.enabled)).length, 0);

export function actionCombatSettings(): any {
  const p = h("div"), many = enemiesOnMaps();
  const styles: any = () => { const o: any = WEAPON_STYLES.map((s) => ({ v: s.id, l: s.name })); o.stringValues = true; return o; };
  const type = (t: any): any => {
    const usual = styleByName(t.name), facts = h("span", { class: "dim" });
    const pick: any = {
      get v() { const abs = S.proj.system.abs; return (abs && abs.styles && abs.styles[t.id]) || usual; },
      set v(v: string) {
        const abs: any = (S.proj.system.abs ||= {}), all = { ...(abs.styles || {}) };
        if (v === usual) delete all[t.id]; else all[t.id] = v;
        if (Object.keys(all).length) abs.styles = all; else delete abs.styles;
      },
    };
    const say = () => { facts.textContent = weaponStyle(pick.v).hint + " " + styleFacts(pick.v) + "."; };
    say();
    return h("div", { class: "abs-style" }, h("b", null, t.name), sel(pick, "v", styles(), say), facts);
  };
  p.append(
    h("div", { class: "abs-intro" },
      h("b", null, tr("Fights right on the map, without a battle screen.")),
      h("p", null, many ? (many === 1 ? tr("This game has {many} enemy on its maps.", { many }) : tr("This game has {many} enemies on its maps.", { many })) : tr("This game has no enemies on its maps yet, so players see none of this.")),
      h("ol", null,
        h("li", null, tr("Under Events, choose Map Enemy from the ready-made events and click the map. Or open any event and press “Make this an enemy…” at its top left.")),
        h("li", null, tr("Choose who it is and how it behaves: a guard, an archer, a coward, a boss…")),
        h("li", null, tr("Playtest. The player strikes with "), keyOf("attack"), tr(", guards with "), keyOf("guard"), tr(" and dodges with "), keyOf("dodge"), "."))),
    group("What the player can do", ticks(
      tick("Guard", chk(at("guard", true), "v"), "Hold the key to block from the front. Raised at the last moment it takes nothing at all, and throws shots back."),
      tick("Dodge", chk(at("dodge", true), "v"), "A quick jump that nothing can hit, even past an enemy."),
      tick("Strong attack", chk(at("charge", true), "v"), "Hold the attack key and let go. Every kind of weapon has its own."),
      tick("Quick slots", chk(at("slots", true), "v"), "Four skills and items at the press of a key. Players choose them in the pause menu."),
      tick("Change hero", chk(at("switch", true), "v"), "Another hero of the party takes the lead at the press of a key."),
      tick("Friends fight along", chk(at("helpers", false), "v"), "Party members who walk behind the hero strike and heal by themselves. Needs Followers (Map systems)."))),
    group("What is shown", row(
      field("Fighting display", sel(at("hud", "map"), "v", Object.assign([{ v: "map", l: tr("On maps with enemies") }, { v: "fight", l: tr("Only during a fight") }, { v: "never", l: tr("Never") }], { stringValues: true }))),
      field("Health bars over enemies", sel(at("bars", "hurt"), "v", Object.assign([{ v: "hurt", l: tr("After the first hit") }, { v: "always", l: tr("Always") }, { v: "never", l: tr("Never") }], { stringValues: true }))))),
    group("How weapons move", h("div", { class: "dim" }, tr("Every kind of weapon has its own reach, speed and strong attack. A single weapon can differ: see Database ▸ Weapons.")),
      ...RA.typeList(S.proj, "weaponTypes").map(type)),
    h("div", { class: "dim" }, tr("Damage, elements, states and Unleash follow the same rules as battles in turns. Keys are on the Controls tab. A skill's own waiting time is on the Skills tab. Rooms and worlds on a server have no fights on the map.")));
  return p;
}
/** The key a new player finds for a move, as a picture. */
function keyOf(action: string): any {
  const code = ((RA.mergeInputBindings(S.proj.system.input, null).keyboard || {})[action] || [])[0];
  return code ? h("img", { class: "bind-glyph", src: Assets.inputGlyphDataUrl("keyboard", code), alt: RA.codeLabel("keyboard", code) }) : h("b", null, tr("its key"));
}
