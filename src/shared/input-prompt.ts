/* RPGAtlas — src/shared/input-prompt.ts
   The picture for a control in message text ("\input[ok]" → the key bound to
   OK). Shared by the game and the editor's Show Text preview.
   GPL-3.0-or-later (see LICENSE). */
/* eslint-disable @typescript-eslint/no-explicit-any */

import { Assets, RA } from "./deps.js";
import { say } from "./words.js";

export function actionLabel(key: any): string {
  const a = RA.INPUT_ACTIONS.find((x: any) => x.key === key);
  return a ? say(a.label) : key;
}

/** The action a name stands for, whatever its capitals, or "". */
export function inputActionKey(name: any): string {
  const key = String(name).toLowerCase();
  const a = RA.INPUT_ACTIONS.find((x: any) => x.key.toLowerCase() === key);
  return a ? a.key : "";
}

/** The first key or button bound to `action` on `device`, else on the other
 *  device, else the action's name. */
export function promptGlyph(action: string, bindings: any, device: string, family: string): string {
  const bound = (d: string) => (bindings[d] && bindings[d][action]) || [];
  let on = device === "gamepad" ? "gamepad" : "keyboard";
  if (!bound(on).length) on = on === "gamepad" ? "keyboard" : "gamepad";
  const keys = bound(on);
  if (!keys.length) return actionLabel(action).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  return Assets.inputGlyphHtml(on, keys[0], on === "gamepad" ? family : "xbox", "msg-icon");
}
