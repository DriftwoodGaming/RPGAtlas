/* RPGAtlas — src/engine/touch-controls.ts
   On-screen buttons for phones and tablets: a direction pad on the left and
   OK / Back / Run on the right, plus Attack, Guard and Dodge in games with Action
   Combat (its quick slots are tapped in the fighting display).
   They sit over the page rather than inside #stage, so they keep a thumb-sized
   footprint however small the game picture is, and use the empty bars beside or
   below it. Presses go through Input.press/release, the same route as a gamepad.
   Options ▸ Touch Buttons: Auto / On / Off. GPL-3.0-or-later (see LICENSE). */

import { ctx } from "./state/engine-context.js";
import { UIStack } from "./ui-stack.js";
import { absHas, usesActionCombat } from "./scenes/fight-state.js";
import {
  padDirections, touchLabel, touchVisible, type PadDirection,
} from "../shared/touch-pad.js";

let root: HTMLElement | null = null;
let lastUsedTouch = false;
let releaseAll: (() => void)[] = [];

function touchOnly(): boolean {
  return !!window.matchMedia && window.matchMedia("(hover: none) and (pointer: coarse)").matches;
}

function makeButton(action: string): HTMLElement {
  const b = document.createElement("div");
  b.className = "touch-btn touch-" + action;
  b.dataset.action = action;
  b.textContent = touchLabel(action);
  let finger: number | null = null;
  const up = () => {
    if (finger === null) return;
    finger = null;
    b.classList.remove("down");
    ctx.Input.release(action);
  };
  b.addEventListener("pointerdown", (ev) => {
    ev.preventDefault();
    if (finger !== null || ev.button) return;
    finger = ev.pointerId;
    b.setPointerCapture(ev.pointerId);
    b.classList.add("down");
    ctx.Input.press(action);
  });
  for (const type of ["pointerup", "pointercancel", "lostpointercapture"])
    b.addEventListener(type, (ev) => { if ((ev as PointerEvent).pointerId === finger) up(); });
  releaseAll.push(up);
  return b;
}

function makePad(): HTMLElement {
  const pad = document.createElement("div");
  pad.className = "touch-pad";
  const arrows = {} as Record<PadDirection, HTMLElement>;
  for (const [dir, glyph] of [["up", "▲"], ["left", "◀"], ["right", "▶"], ["down", "▼"]] as [PadDirection, string][]) {
    const a = document.createElement("span");
    a.className = "touch-arrow touch-arrow-" + dir;
    a.textContent = glyph;
    arrows[dir] = a;
    pad.appendChild(a);
  }
  let finger: number | null = null;
  let held: PadDirection[] = [];
  const hold = (next: PadDirection[]) => {
    for (const d of held) if (!next.includes(d)) { ctx.Input.release(d); arrows[d].classList.remove("down"); }
    for (const d of next) if (!held.includes(d)) { ctx.Input.press(d); arrows[d].classList.add("down"); }
    held = next;
  };
  const aim = (ev: PointerEvent) => {
    const r = pad.getBoundingClientRect();
    // Menus only ever move one way at a time.
    const diagonals = !!ctx.proj.system.eightDirectionMovement && !UIStack.length;
    hold(padDirections(
      ev.clientX - (r.left + r.width / 2), ev.clientY - (r.top + r.height / 2), r.width / 2, diagonals));
  };
  const up = () => { finger = null; hold([]); };
  pad.addEventListener("pointerdown", (ev) => {
    ev.preventDefault();
    if (finger !== null || ev.button) return;
    finger = ev.pointerId;
    pad.setPointerCapture(ev.pointerId);
    aim(ev);
  });
  pad.addEventListener("pointermove", (ev) => { if (ev.pointerId === finger) aim(ev); });
  for (const type of ["pointerup", "pointercancel", "lostpointercapture"])
    pad.addEventListener(type, (ev) => { if ((ev as PointerEvent).pointerId === finger) up(); });
  releaseAll.push(up);
  return pad;
}

function build(): HTMLElement {
  const el = document.createElement("div");
  el.id = "touch-controls";
  const actions = document.createElement("div");
  actions.className = "touch-actions";
  for (const a of ["cancel", "ok", "dash"]) actions.appendChild(makeButton(a));
  if (usesActionCombat()) {
    const moves = ["attack", ...(["guard", "dodge"] as const).filter(absHas)];
    if (absHas("switch") && ctx.proj.system.party && ctx.proj.system.party.length > 1) moves.push("switchHero");
    for (const a of moves) actions.appendChild(makeButton(a));
    actions.classList.add("fights");
  }
  el.append(makePad(), actions);
  document.body.appendChild(el);
  return el;
}

/** Show or hide the buttons to match the option and the device in use. */
export function refreshTouchControls(): void {
  const show = touchVisible(ctx.playerOptions.touchControls, touchOnly(), lastUsedTouch);
  if (show && !root) root = build();
  if (!root || root.hidden === !show) return;
  root.hidden = !show;
  if (!show) for (const up of releaseAll) up();
}

export function initTouchControls(): void {
  root = null;
  releaseAll = [];
  window.addEventListener("pointerdown", (ev) => {
    if (ev.pointerType !== "touch" || lastUsedTouch) return;
    lastUsedTouch = true;
    refreshTouchControls();
  }, true);
  window.addEventListener("keydown", () => {
    if (!lastUsedTouch) return;
    lastUsedTouch = false;
    refreshTouchControls();
  }, true);
  // The browser drops touches when the page is left; let go of everything too.
  window.addEventListener("blur", () => { for (const up of releaseAll) up(); });
  refreshTouchControls();
}
