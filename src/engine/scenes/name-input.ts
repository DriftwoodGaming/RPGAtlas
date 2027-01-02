/* RPGAtlas — src/engine/scenes/name-input.ts
   Name Input (RM 303): the player gives a hero a name. Two ways at once:
   - a real text field, for anyone with a keyboard. It types, erases, moves its
     cursor, pastes and takes accents and Japanese, Korean or Chinese input just
     like any other text field; Enter is done.
   - pages of keys on screen, for a gamepad, the mouse and touch. The lit key
     shows while someone steers it, and typing puts it out again.
   GPL-3.0-or-later (see LICENSE). */

import { say } from "../../shared/words.js";
import { Assets } from "../../shared/deps.js";
import { finalName, fitName, keyPages, nearestKey, oneLine, pageFor, putIn, takeOut } from "../../shared/name-keys.js";
import { languageOf } from "../../words/table.js";
import { promptGlyph } from "../../shared/input-prompt.js";
import { el, sysSe } from "../util.js";
import { mouseMoved, pushUI, removeUI, UIStack } from "../ui-stack.js";
import { ctx } from "../state/engine-context.js";
import { G } from "../state/game-state.js";

/** The longest name the event command can ask for. */
const MAX_NAME = 16;
const KEY_STEP = 35; // a key and the gap after it, as in play.css

interface Key { label: string; cls?: string; title?: string; press(): void }

export interface NameInputOptions {
  /** Whose name it is: their picture stands beside it. */
  actorId?: number;
  /** The maker's own question, instead of "Enter a name". */
  prompt?: string;
}

/** Does this key belong to another text field, like the chat? */
const typesElsewhere = (at: EventTarget | null, own: HTMLElement): boolean => {
  const t = at as HTMLElement | null;
  return !!t && t !== own && (/^(?:INPUT|TEXTAREA|SELECT)$/.test(t.tagName || "") || !!t.isContentEditable);
};

/** Resolves with the name. An empty one means "keep the old name". */
export function nameInputScene(initialName: string, maxChars: number, opts: NameInputOptions = {}): Promise<string> {
  const max = Math.max(1, Math.min(MAX_NAME, Math.floor(maxChars) || 1));
  return new Promise((resolve) => {
    if (typeof document === "undefined" || !ctx.uiLayer) { resolve(""); return; }
    const first = finalName(String(initialName || ""), max);
    const pages = keyPages(languageOf(ctx.proj.system.language));
    let device: string = ctx.Input ? ctx.Input.activeDevice() : "keyboard";
    let at = pageFor(pages, first);
    let rows: Key[][] = [];      // the keys as they stand on screen
    let places: HTMLElement[][] = [];
    let r = 1, c = 0;            // the lit key; row 0 holds the pages
    let steering = device !== "keyboard";

    // ---- the window ----
    const win = el("div", "win nameinputwin");
    const title = el("div", "win-title");
    if (opts.prompt) title.innerHTML = ctx.richText(opts.prompt); else title.textContent = say("Enter a name");
    win.appendChild(title);
    const line = el("div", "name-line");
    const face = pictureOf(opts.actorId);
    if (face) line.appendChild(face);
    const field = document.createElement("input");
    field.className = "name-field";
    field.type = "text";
    field.value = first;
    field.maxLength = max;
    field.autocomplete = "off";
    field.spellcheck = false;
    field.setAttribute("autocapitalize", "words");
    field.setAttribute("aria-label", title.textContent || "");
    const count = el("span", "name-count");
    line.append(field, count);
    win.appendChild(line);
    const grid = el("div", "name-grid");
    const widest = Math.max(...pages.flatMap((p) => p.rows.map((row) => row.length)));
    const tallest = Math.max(...pages.map((p) => p.rows.length));
    grid.style.minWidth = widest * KEY_STEP - 5 + "px";
    win.appendChild(grid);
    const help = el("div", "win-help");
    win.appendChild(help);

    // ---- the text ----
    const cursor = (): [number, number] => [field.selectionStart ?? field.value.length, field.selectionEnd ?? field.value.length];
    function write(next: { text: string; at: number }): void {
      field.value = next.text;
      field.setSelectionRange(next.at, next.at);
      refresh();
    }
    function add(text: string): void {
      const next = putIn(field.value, ...cursor(), text, max);
      sysSe(next ? "ok" : "buzzer");
      if (next) write(next);
    }
    function erase(): void {
      const [start, end] = cursor();
      sysSe(field.value ? "cancel" : "buzzer");
      if (field.value) write(start || end ? takeOut(field.value, start, end) : takeOut(field.value, field.value.length, field.value.length));
    }
    function startOver(): void {
      sysSe("cancel");
      write({ text: first, at: first.length });
    }
    /** An empty field brings the old name back, so nobody ends up without one. */
    function done(): void {
      const name = finalName(field.value, max);
      if (!name && first) { sysSe("buzzer"); write({ text: first, at: first.length }); return; }
      sysSe("ok");
      close(name);
    }

    // ---- the keys ----
    function turnPage(by: number): void {
      at = (at + by + pages.length) % pages.length;
      sysSe("cursor");
      build();
    }
    function build(): void {
      const tabs: Key[] = pages.map((p, i) => ({ label: p.label, cls: "wide page" + (i === at ? " on" : ""), press() { turnPage(i - at); } }));
      const letters: Key[][] = pages[at].rows.map((row) => row.map((ch) => ({ label: ch, press() { add(ch); } })));
      rows = [tabs, ...letters, [
        { label: say("␣ Space"), cls: "wide", press() { add(" "); } },
        { label: say("⌫ Back"), cls: "wide", press: erase },
        { label: say("✓ OK"), cls: "wide", press: done },
      ]];
      grid.textContent = "";
      places = rows.map((keys, ri) => {
        const rowEl = el("div", "name-row" + (ri === 0 ? " name-pages" : ri === rows.length - 1 ? " name-ctrl" : ""));
        const made = keys.map((key, ci) => {
          const k = el("span", "name-key" + (key.cls ? " " + key.cls : ""));
          k.textContent = key.label;
          k.addEventListener("click", () => { r = ri; c = ci; key.press(); light(); });
          rowEl.appendChild(k);
          return k;
        });
        grid.appendChild(rowEl);
        // A page with fewer rows keeps the room of the tallest, so the window stands still.
        if (ri === letters.length) for (let i = letters.length; i < tallest; i++) grid.appendChild(el("div", "name-row name-gap"));
        return made;
      });
      r = Math.min(r, rows.length - 1);
      c = Math.min(c, rows[r].length - 1);
      light();
    }
    function light(): void {
      places.forEach((row, ri) => row.forEach((k, ci) => k.classList.toggle("sel", steering && ri === r && ci === c)));
    }
    function refresh(): void {
      count.textContent = field.value.length + "/" + max;
      count.classList.toggle("full", field.value.length >= max);
    }
    /** Steering the keys, or typing. The line at the bottom says how it works. */
    function steer(on: boolean): void {
      steering = on;
      win.classList.toggle("steering", on);
      const how = on ? device : "typing";
      if (help.dataset.how !== how) {
        help.dataset.how = how;
        help.textContent = !on ? say("Type a name, then press Enter · ▲ ▼ for the keys below")
          : device === "keyboard" ? say("Arrows to pick · Enter to type · Tab for more letters")
            : say("Arrows or mouse to pick · OK to type · Cancel to erase");
        if (on && device === "gamepad") {
          const button = (action: string) => promptGlyph(action, ctx.Input.getBindings(), "gamepad", ctx.Input.padFamily());
          help.appendChild(el("div", "", button("pagePrev") + " " + button("pageNext") + " " + say("More letters")));
        }
      }
      light();
    }
    function move(k: string): void {
      if (!steering) { steer(true); sysSe("cursor"); return; } // the first press only shows where you are
      const length = rows[r].length;
      if (k === "left") c = (c - 1 + length) % length;
      else if (k === "right") c = (c + 1) % length;
      else {
        r = (r + (k === "up" ? -1 : 1) + rows.length) % rows.length;
        // The pages and the last row are wide keys: they are stepped into from the side they are on.
        c = rows[r].length > 9 && length > 9 ? nearestKey(c, length, rows[r].length) : Math.min(rows[r].length - 1, Math.floor((c + 0.5) / length * rows[r].length));
      }
      sysSe("cursor");
      light();
    }

    // ---- gamepad, on-screen buttons, and the right mouse button ----
    const ui: { el: HTMLElement; onKey(k: string): void; onClose: (() => void) | null } = {
      el: win,
      onKey(k) {
        if (k !== "cancel") device = ctx.Input.activeDevice() === "touch" ? "touch" : "gamepad";
        if (k === "up" || k === "down" || k === "left" || k === "right") move(k);
        else if (k === "ok") { if (steering) rows[r][c].press(); else steer(true); }
        else if (k === "cancel") erase();
        else if (k === "pagePrev") turnPage(-1);
        else if (k === "pageNext") turnPage(1);
      },
      // Torn down from outside (back to the title): whoever waits still gets an answer.
      onClose() { stopListening(); resolve(""); },
    };

    // ---- the keyboard ----
    // Seen before the game sees it, so a letter is a letter and never Dash or Cancel,
    // also when a click put the focus somewhere else.
    const pressedHere = new Set<string>();
    const STEER: Record<string, string> = { ArrowUp: "up", ArrowDown: "down", ArrowLeft: "left", ArrowRight: "right" };
    function onDown(e: KeyboardEvent): void {
      if (UIStack[UIStack.length - 1] !== ui || typesElsewhere(e.target, field)) return;
      if (e.isComposing || e.keyCode === 229) return; // a half-written 名 belongs to the input method
      // The key that closed the message before this window is still down: not a letter.
      if (e.repeat && !pressedHere.has(e.code)) { e.preventDefault(); e.stopPropagation(); return; }
      pressedHere.add(e.code);
      device = "keyboard";
      const arrow = STEER[e.key], letter = e.key.length === 1 || e.key === "Dead";
      const mine = letter || arrow || /^(?:Enter|Escape|Tab|PageUp|PageDown|Backspace|Delete|Home|End)$/.test(e.key);
      if (!mine) return;
      if (e.target !== field) { field.focus({ preventScroll: true }); e.stopPropagation(); }
      if (e.ctrlKey !== e.altKey || e.metaKey) return; // Ctrl+V and friends; Ctrl and Alt together is AltGr
      if (arrow && (arrow === "up" || arrow === "down" || steering)) { e.preventDefault(); move(arrow); }
      else if (e.key === "Enter") { e.preventDefault(); if (!e.repeat) { if (steering) rows[r][c].press(); else done(); } }
      else if (e.key === "Escape") { e.preventDefault(); if (!e.repeat) startOver(); }
      else if (/^(?:Tab|Page)/.test(e.key)) { e.preventDefault(); turnPage(e.key === "PageUp" || e.shiftKey ? -1 : 1); }
      else {
        steer(false);
        if (e.repeat) return;
        const [start, end] = cursor();
        if (letter && start === end && field.value.length >= max) sysSe("buzzer");
        else if (letter || ((e.key === "Backspace" || e.key === "Delete") && field.value)) sysSe("cursor");
      }
    }
    field.addEventListener("input", (e) => {
      if (!(e as InputEvent).isComposing) tidy();
      refresh();
    });
    field.addEventListener("compositionend", () => { tidy(); refresh(); });
    /** What a paste or an input method brought, made to fit. */
    function tidy(): void {
      const good = fitName(oneLine(field.value), max), pos = cursor()[0];
      if (good === field.value) return;
      field.value = good;
      field.setSelectionRange(Math.min(pos, good.length), Math.min(pos, good.length));
    }
    // A click on a key leaves the cursor where it was in the field.
    win.addEventListener("mousedown", (e) => { if (e.target !== field) e.preventDefault(); });
    field.addEventListener("mousedown", () => steer(false));
    win.addEventListener("mousemove", () => { if (mouseMoved()) win.classList.remove("steering"); });

    function stopListening(): void { window.removeEventListener("keydown", onDown, true); }
    function close(name: string): void {
      stopListening();
      ui.onClose = null;
      removeUI(ui);
      resolve(name);
    }

    window.addEventListener("keydown", onDown, true);
    build();
    refresh();
    steer(steering);
    ctx.uiLayer.appendChild(win);
    pushUI(ui);
    // On a touch screen this would open the phone's own keyboard over the window.
    // It still does when the player taps the field.
    if (device !== "touch") field.focus({ preventScroll: true });
    field.setSelectionRange(field.value.length, field.value.length);
  });
}

/** The face of the hero, as they look now. */
function pictureOf(actorId?: number): HTMLElement | null {
  if (!actorId) return null;
  const member = (G.party || []).find((a: { actorId: number }) => a.actorId === actorId);
  const hero = member || (ctx.proj.actors || []).find((a: { id: number }) => a.id === actorId);
  const index = hero && hero.charset ? Assets.charsetIndex(hero.charset) : -1;
  if (index < 0) return null;
  const box = el("div", "name-face");
  box.appendChild(Assets.faceCanvas(index));
  return box;
}
