/* RPGAtlas — src/engine/scenes/trait-text.ts
   shared/trait-words.ts for the running game's own project, and states in the words
   the menus use. GPL-3.0-or-later (see LICENSE). */

/* eslint-disable @typescript-eslint/no-explicit-any */

import { say } from "../../shared/words.js";
import { stateFacts, stateLength, takesStates } from "../../shared/state-rules.js";
import * as words from "../../shared/trait-words.js";
import { ctx } from "../state/engine-context.js";

export { statName } from "../../shared/trait-words.js";
export const elementName = (key: string): string => words.elementName(ctx.proj, key);
export const skillTypeName = (key: string): string => words.skillTypeName(ctx.proj, key);
export const stateName = (id: any): string => words.stateName(ctx.proj, id);
export const traitText = (t: any): string => words.traitWords(ctx.proj, t);

/** What a state does: the author's line, or else its effects one by one. */
export function stateText(d: any): string {
  return d.desc || stateFacts(d, { state: stateName, element: elementName, trait: traitText }).join(". ") || say("No effect");
}
/** How much longer it lasts, from the hero's own entry. */
export function stateTimeText(st: any, d: any): string {
  if (Number(d.stepsToRemove) > 0) return say("Lasts {n} more steps", { n: Math.max(1, st && st.steps != null ? st.steps : d.stepsToRemove) });
  return stateLength(d);
}
/** What a skill or item does to states, as a label and a value ("Cures", "Poison"), or null. */
export function stateEffectText(eff: any): [string, string] | null {
  if (eff.stateOp === "cure") return [say("Cures"), say("every bad state")];
  if (eff.stateOp === "dispel") return [say("Removes"), say("every good state")];
  if (!eff.stateId) return null;
  return takesStates(eff) ? [say("Cures"), stateName(eff.stateId)] : [say("Gives"), stateName(eff.stateId)];
}
