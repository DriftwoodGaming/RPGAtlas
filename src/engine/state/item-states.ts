/* RPGAtlas — src/engine/state/item-states.ts
   What an item does to the states of the hero it is used on, in the menu, in battle
   and on the server. GPL-3.0-or-later (see LICENSE). */

/* eslint-disable @typescript-eslint/no-explicit-any */

import { say } from "../../shared/words.js";
import { RA } from "../../shared/deps.js";
import { endsState, putState, stateLine, takeStates, takesStates } from "../../shared/state-rules.js";
import { ctx } from "./engine-context.js";
import { actorEffCarrier, param } from "./game-state.js";

export interface ItemStates {
  stateAdded?: string;
  stateRemoved?: string;
  /** What the battle log says about it. */
  said?: string;
}
/** Rolls once when the item gives a state the hero doesn't have, otherwise never. */
export function useItemStates(it: any, target: any, rnd: (n: number) => number): ItemStates {
  const defOf = (id: any) => RA.byId(ctx.proj.states || [], Number(id));
  const states = target.states || (target.states = []);
  const fit = () => {
    target.hp = Math.min(target.hp, param(target, "mhp"));
    target.mp = Math.min(target.mp, param(target, "mmp"));
  };
  if (takesStates(it)) {
    const names = takeStates(states, endsState(it, defOf))
      .map((st: any) => defOf(st && st.id != null ? st.id : st))
      .map((d: any) => (d ? d.name : say("the ailment")));
    if (!names.length) return {};
    fit();
    const all = names.join(", ");
    return { stateRemoved: all, said: (it.stateOp === "dispel" ? say("{name} loses {all}.", { name: target.name, all }) : say("{name} is cured of {all}.", { name: target.name, all })) };
  }
  const id = Number(it.stateId) || 0, d = id && defOf(id);
  if (!d || it.stateOp === "remove" || target.hp <= 0) return {};
  const carrier = actorEffCarrier(target);
  const chance = (it.stateChance == null ? 100 : it.stateChance) * RA.traitRate(carrier, "state", String(id), 1);
  if (RA.traitsOf(carrier, "state", "resist:" + id).length) return {};
  const had = states.find((st: any) => (st && st.id != null ? st.id : st) === id);
  if (had) {
    if (had.steps != null) delete had.steps; // a state for the road starts over
    return {};
  }
  if (!(rnd(100) < chance)) return {};
  putState(states, id, d);
  fit();
  return { stateAdded: d.name, said: stateLine(d, "add", target.name) };
}
