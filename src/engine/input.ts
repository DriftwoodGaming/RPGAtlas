/* RPGAtlas — src/engine/input.ts
   Unified input wiring (keyboard + gamepad) and the "\input[action]" glyph
   text processor, extracted verbatim from the js/engine.js monolith (Phase 1
   Stage B). The input system itself lives in js/runtime/input.js (classic
   script) and is created here through the deps seam. Menu navigation is gated
   exactly as before: while any UI is open a press routes to UIStack.top.onKey
   and is never queued as a map edge. The live Input instance is late-bound
   onto the shared engine context; the glyph processor registers on the
   Plugins text-processor list through fns (the plugin runtime is extracted in
   a later step). GPL-3.0-or-later (see LICENSE). */

/* eslint-disable @typescript-eslint/no-explicit-any */

import { RA, createInputSystem } from "../shared/deps.js";
import { actionLabel, inputActionKey, promptGlyph } from "../shared/input-prompt.js";
import { esc } from "./util.js";
import { UIStack } from "./ui-stack.js";
import { ctx, fns } from "./state/engine-context.js";
import { touchLabel } from "../shared/touch-pad.js";

export { actionLabel };

// Inline input-prompt glyphs in messages: "\input[ok]" renders the glyph for whatever is bound
// to that action on the device in use *when the message opens* (a snapshot via activeDevice(),
// not live mid-message). Registered as a text processor so it runs post-esc like \i[n] and may
// emit the <img> glyph; it lives in the engine because it needs the live Input bindings. Falls
// back to the other device's primary binding, then to a plain text label.
export function inputPromptGlyph(action: any): string {
  const act = inputActionKey(action);
  if (!act) return "";
  const Input = ctx.Input;
  // Playing with the on-screen buttons: name the button, not a key they don't have.
  if (Input.activeDevice() === "touch" && act !== "hud") return esc(touchLabel(act));
  const gamepad = Input.activeDevice() === "gamepad";
  return promptGlyph(act, Input.getBindings(), gamepad ? "gamepad" : "keyboard",
    gamepad && Input.padFamily ? Input.padFamily() : "xbox");
}

/** Panels that are not on the UI stack (Play Together, the social panel) mark
 *  their own way out with data-cancel. */
const CLOSABLE = ".mp-modal-back, .mp-social-panel";

/** The right mouse button is Cancel everywhere on the page: over a window, over
 *  the map, and in the empty bars beside the picture. The browser's own menu
 *  (Back, Refresh, Save as, Print) never opens over a game. Text fields keep
 *  theirs, because that is where Paste is. */
export function onContextMenu(e: any): void {
  const at = e.target;
  if (at && at.closest && at.closest("input, textarea, [contenteditable=true]")) return;
  e.preventDefault();
  // A long press on a touch screen and the keyboard's menu key arrive here too,
  // and neither of them means "go back".
  if (e.button !== 2 || e.pointerType === "touch" || e.pointerType === "pen") return;
  const panel = ctx.uiLayer && ctx.uiLayer.querySelector(CLOSABLE);
  const out = panel && panel.querySelector("[data-cancel]");
  if (out) out.click();
  else ctx.Input.tap("cancel");
}

/** Create the unified input system, attach the DOM listeners, and register the
 *  \input[…] glyph text processor — called by the engine body at the exact
 *  point the monolith did all three. */
export function initInputSystem(): void {
  const Input = createInputSystem({
    defaultBindings: RA.defaultInput(),
    isMenuOpen: () => UIStack.length > 0,
    onMenuNav: (action: any, repeat: any) => {
      if (UIStack.length) UIStack[UIStack.length - 1].onKey(action, repeat);
    },
  });
  Input.attachDOM(document);
  document.addEventListener("contextmenu", onContextMenu);
  ctx.Input = Input;
  fns.Plugins.textProcessors.push((html: string) =>
    html.replace(/\\input\[(\w+)\]/gi, (_m: any, action: any) =>
      inputPromptGlyph(action),
    ),
  );
}
