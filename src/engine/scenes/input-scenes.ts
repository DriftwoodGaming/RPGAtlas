/* RPGAtlas — src/engine/scenes/input-scenes.ts
   Project Compass M2·B: RPG Maker player-input scenes that live alongside Show
   Text — Input Number (103) and Select Item (104); Name Input (303) is in
   name-input.ts. Each is a self-contained UI-stack scene that resolves a value
   the interpreter command handler stores, so it plugs into the same
   await-a-scene seam the message system uses.

   They are driven through the named-action input system (UIStack onKey), so
   keyboard and gamepad both work, every digit and button can be clicked, and a
   number can simply be typed. GPL-3.0-or-later (see LICENSE). */

/* eslint-disable @typescript-eslint/no-explicit-any */

import { say } from "../../shared/words.js";
import { Assets } from "../../shared/deps.js";
import { el, esc, sysSe } from "../util.js";
import { pushUI, removeUI, showList, UIStack } from "../ui-stack.js";
import { ctx } from "../state/engine-context.js";
import { baseIdOf } from "../state/made-gear.js";
import { G } from "../state/game-state.js";

const clampi = (v: number, a: number, b: number): number => (v < a ? a : v > b ? b : v);

// ---------------------------------------------------------------------------
// Input Number (RM 103) — a fixed-width column of digits the player dials in.
// Up/Down change the selected digit, Left/Right move columns, OK confirms and
// Cancel puts the first number back. The mouse has an arrow over and under each
// digit, and the wheel. Typed digits come in from the right, like on a calculator.
// ---------------------------------------------------------------------------
export function numberInputScene(digits: number, initial: number): Promise<number> {
  const n = clampi(Math.floor(digits) || 1, 1, 8);
  return new Promise((resolve) => {
    if (typeof document === "undefined" || !ctx.uiLayer) { resolve(0); return; }
    const max = Math.pow(10, n) - 1;
    const cells: number[] = [];
    const v = clampi(Math.floor(initial) || 0, 0, max);
    const reset = () => { for (let i = 0; i < n; i++) cells[i] = Math.floor(v / Math.pow(10, n - 1 - i)) % 10; };
    reset();
    let sel = n - 1; // start on the least-significant digit, like RM

    const win = el("div", "win numinputwin");
    win.appendChild(el("div", "win-title", say("Enter a number")));
    const rowEl = el("div", "numrow");
    win.appendChild(rowEl);
    const okBtn = el("button", "num-ok", say("✓ OK"));
    okBtn.setAttribute("type", "button");
    okBtn.tabIndex = -1;
    okBtn.addEventListener("click", () => ui.onKey("ok"));
    win.appendChild(okBtn);
    const typing = !ctx.Input || ctx.Input.activeDevice() === "keyboard";
    win.appendChild(el("div", "win-help", typing ? say("Type the number, or use the arrows · Cancel starts over") : say("◄ ► pick a digit · ▲ ▼ change it · Cancel starts over")));

    function turn(i: number, by: number) {
      sel = i;
      cells[i] = (cells[i] + by + 10) % 10;
      sysSe("cursor");
      redraw();
    }

    function redraw() {
      rowEl.innerHTML = "";
      for (let i = 0; i < n; i++) {
        const col = el("div", "numcol");
        const arrow = (glyph: string, by: number) => {
          const a = el("span", "numarrow", glyph);
          a.addEventListener("click", () => turn(i, by));
          return a;
        };
        const cell = el("span", (i === sel ? "numcell sel" : "numcell"), String(cells[i]));
        cell.addEventListener("click", () => { sel = i; sysSe("cursor"); redraw(); });
        col.append(arrow("▲", 1), cell, arrow("▼", -1));
        col.addEventListener("wheel", (e: any) => { e.preventDefault(); if (e.deltaY) turn(i, e.deltaY < 0 ? 1 : -1); }, { passive: false });
        rowEl.appendChild(col);
      }
    }
    function value(): number { return cells.reduce((a, d) => a * 10 + d, 0); }
    function close(answer: number) {
      window.removeEventListener("keydown", onDown, true);
      ui.onClose = null;
      removeUI(ui);
      resolve(answer);
    }

    let typed = false; // the first digit typed starts a new number
    /** Digits and Backspace, before the game can take them for quick slots. */
    function onDown(e: KeyboardEvent) {
      const at = e.target as HTMLElement | null;
      if (UIStack[UIStack.length - 1] !== ui || e.ctrlKey || e.altKey || e.metaKey || (at && /^(?:INPUT|TEXTAREA|SELECT)$/.test(at.tagName || ""))) return;
      const digit = /^[0-9]$/.exec(e.key) || /^(?:Digit|Numpad)([0-9])$/.exec(e.code);
      if (!digit && e.key !== "Backspace" && e.code !== "NumpadEnter") return;
      e.preventDefault();
      e.stopPropagation();
      if (e.repeat && !digit && e.key !== "Backspace") return;
      if (e.code === "NumpadEnter" && !digit) { ui.onKey("ok"); return; }
      if (digit) {
        if (!typed) cells.fill(0);
        cells.shift();
        cells.push(Number(digit[digit.length - 1]));
      } else {
        cells.pop();
        cells.unshift(0);
      }
      typed = true;
      sel = n - 1;
      sysSe("cursor");
      redraw();
    }

    const ui: { el: HTMLElement; onKey(k: string): void; onClose: (() => void) | null } = {
      el: win,
      // Torn down from outside (back to the title): whoever waits still gets an answer.
      onClose() { window.removeEventListener("keydown", onDown, true); resolve(v); },
      onKey(k: string) {
        if (k === "up") turn(sel, 1);
        else if (k === "down") turn(sel, -1);
        else if (k === "left") { sel = (sel - 1 + n) % n; sysSe("cursor"); redraw(); }
        else if (k === "right") { sel = (sel + 1) % n; sysSe("cursor"); redraw(); }
        else if (k === "ok") { sysSe("ok"); close(value()); }
        else if (k === "cancel") { reset(); typed = false; sel = n - 1; sysSe("cancel"); redraw(); }
      },
    };
    redraw();
    window.addEventListener("keydown", onDown, true);
    ctx.uiLayer.appendChild(win);
    pushUI(ui);
  });
}

// ---------------------------------------------------------------------------
// Select Item (RM 104) — pick one of the party's regular items. Returns the
// chosen item id, or 0 when there is nothing to pick / the player cancels.
// (RM's category param is preserved on the command but Atlas has one item bag.)
// ---------------------------------------------------------------------------
export async function selectItemScene(): Promise<number> {
  const bag = G.inv.item || {};
  const owned = Object.keys(bag)
    .map((id) => ({ id: Number(id), count: bag[id] }))
    .filter((e) => e.count > 0)
    .map((e) => ({ e, def: (ctx.proj.items || []).find((it: any) => it.id === e.id) }))
    .filter((x) => !!x.def);

  if (!owned.length) {
    // Nothing to choose — show a friendly, dismissable empty list (returns 0).
    await showList([{ label: say("(no items)"), disabled: true }], { title: say("Select an item"), className: "selitemwin" });
    return 0;
  }
  const items = owned.map(({ e, def }) => ({
    html: Assets.iconHtml(def.icon, "menu-icon") + esc(def.name) +
      (e.count > 1 ? " <span class='cnt'>×" + e.count + "</span>" : ""),
    help: def.desc || "",
  }));
  const idx = await showList(items, { title: say("Select an item"), className: "selitemwin", cancellable: true });
  return idx >= 0 ? baseIdOf(owned[idx].e.id) : 0; // a Strong Potion is a Potion to the event
}
