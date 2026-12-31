/* RPGAtlas — src/editor/event-editor/message-preview.ts
   How a message will look in the game, live beside the Show Text fields. It is
   the game's own message window (js/runtime/messages.js) on a small stage of
   its own, styled by the game's own stylesheet (css/play.css), inside a shadow
   root so neither side's rules reach the other. Only the message is rebuilt
   while someone types; the picture behind it is drawn once.
   GPL-3.0-or-later (see LICENSE). */
/* eslint-disable @typescript-eslint/no-explicit-any */

import { Assets, LAYER_ORDER, RA, Sfx, TILE, curMap, t, editorState as S } from "../editor-state";
import { esc, h } from "../dom";
import { createMessageSystem } from "../../shared/deps";
import { drawLayerCell } from "../../shared/autotile-draw";
import { inputActionKey, promptGlyph } from "../../shared/input-prompt";
import { talker, voiceOf, type MessageVoice } from "../../shared/text-sound";
import { styleStage } from "../../shared/stage-style";
import { gameTextProcessors } from "./text-codes";

/** The stylesheet play.html loads (tests-unit/show-text.test.ts keeps them equal). */
export const PLAY_CSS = "css/play.css?v=45";

export interface MessageLook extends Omit<MessageVoice, "voicePitch" | "voiceVary"> {
  voicePitch?: number | null; voiceVary?: number | null;
  name: string; text: string; face: string;
  background: number; position: number;
  shrinkWidth: boolean; shrinkHeight: boolean;
}

/** The middle of the map being edited, as big as the game screen. */
function drawScene(canvas: HTMLCanvasElement, width: number, height: number): void {
  canvas.width = width;
  canvas.height = height;
  const map: any = curMap(), g = canvas.getContext("2d")!;
  g.fillStyle = "#101018";
  g.fillRect(0, 0, width, height);
  if (!map) return;
  g.imageSmoothingEnabled = false;
  const at = (tiles: number, px: number) => Math.round((tiles * TILE - px) / 2);
  const left = at(map.width, width), top = at(map.height, height);
  const x0 = Math.max(0, Math.floor(left / TILE)), x1 = Math.min(map.width, Math.ceil((left + width) / TILE));
  const y0 = Math.max(0, Math.floor(top / TILE)), y1 = Math.min(map.height, Math.ceil((top + height) / TILE));
  for (const layer of LAYER_ORDER) {
    const tiles = map.layers[layer];
    for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
      drawLayerCell(g, tiles, map.width, map.height, x, y, x * TILE - left, y * TILE - top, TILE, Assets.drawTile);
    }
  }
}

export function messagePreview(look: () => MessageLook): { el: HTMLElement; refresh(): void; reloadCodes(): void } {
  const system: any = S.proj.system;
  let whole = false;                 // whole screen, or close up on the window
  let queued = 0;
  let playing: any = null;           // the ui-stack entry of a message being played
  let processors = gameTextProcessors();

  // ---- a small copy of play.html ----
  const view = h("div", { class: "msgprev-view" });
  const stage = h("div", { id: "stage", style: "left:0; top:0; transform-origin:0 0; box-shadow:none; visibility:hidden" });
  const scene = h("canvas", { style: "position:absolute; inset:0" });
  const layer = h("div", { class: "uilayer" });
  stage.append(scene, layer);
  const size = styleStage(stage, layer, system);
  drawScene(scene, size.width, size.height);
  const css = h("link", { rel: "stylesheet", href: PLAY_CSS, onload() { stage.style.visibility = ""; refresh(); } });
  // A real <body>, so the page's own font and line height apply here as well.
  const page = h("body");
  page.appendChild(stage);
  view.attachShadow({ mode: "open" }).append(css, page);

  // ---- the game's message system, told about a game that has just begun ----
  const bindings = RA.mergeInputBindings(system.input, null);
  const showInputs = (html: string) => html.replace(/\\input\[(\w+)\]/gi, (_m, key) => {
    const action = inputActionKey(key);
    return action ? promptGlyph(action, bindings, "keyboard", "xbox") : "";
  });
  const party = (system.party || []).slice(0, 4).map((id: any) => ({ actorId: id }));
  const messages = createMessageSystem({
    Assets, RA, esc,
    el: (tag: string, cls?: string) => h(tag, cls ? { class: cls } : null),
    getPlugins: () => ({ textProcessors: [showInputs, ...processors] }),
    getProject: () => S.proj,
    getState: () => ({ vars: {}, gold: system.startGold || 0, party }),
    getUiLayer: () => layer,
    voiceFor: (opts: any) => talker(voiceOf(system, opts), (se, vol, rate) => Sfx.playAt(se, 0, vol, rate)),
    pushUI: (ui: any) => { playing = ui; },
    removeUI: (ui: any) => { ui.el.remove(); playing = null; },
  });

  function stop() {
    const ui = playing;
    playing = null;
    if (ui && ui.onClose) ui.onClose(); // stops the typing
    layer.textContent = "";
  }

  /** Point the little camera at the window: its own size at best, smaller when
   *  the window is wider than the preview. */
  function place(win: any) {
    const vw = view.clientWidth;
    if (!vw || !win) return;
    const wide = win.offsetWidth + 32, tall = win.offsetHeight + 56;
    const all = Math.min(vw / size.width, 330 / size.height);
    const scale = whole ? all : Math.max(all, Math.min(1, vw / wide, 260 / tall));
    const vh = whole ? size.height * scale : 260;
    view.style.height = vh + "px";
    const aim = (centre: number, seen: number, full: number) =>
      full <= seen ? (full - seen) / 2 : Math.max(0, Math.min(full - seen, centre - seen / 2));
    const x = aim(layer.offsetLeft + win.offsetLeft + win.offsetWidth / 2, vw / scale, size.width);
    const y = aim(layer.offsetTop + win.offsetTop + win.offsetHeight / 2 - 12, vh / scale, size.height);
    stage.style.transform = "translate(" + -x * scale + "px," + -y * scale + "px) scale(" + scale + ")";
  }

  function draw() {
    stop();
    const m = look();
    const { win, typewriter } = messages.buildMessage(layer, m.name, m.text, m.face, m);
    typewriter.reveal(typewriter.total);
    win.classList.add("msg-done");
    place(win);
    hint.textContent = "";
  }
  /** Once a frame at most, however fast the typing. */
  function refresh() {
    if (!queued) queued = requestAnimationFrame(() => { queued = 0; draw(); });
  }

  function play() {
    stop();
    const m = look();
    hint.textContent = t("Click the picture to go on.");
    const done = messages.showMessage(m.name, m.text, m.face, m);
    const mine = playing;
    place(layer.firstElementChild);
    // Closing the dialog in the middle must not leave the typing running.
    const watch = setInterval(() => { if (!view.isConnected) stop(); }, 500);
    done.then(() => { clearInterval(watch); if (!playing || playing === mine) refresh(); });
  }

  const hint = h("span", { class: "dim" });
  const zoom = h("button", { type: "button", class: "mini", "aria-pressed": "false", onclick(e: any) {
    e.preventDefault();
    whole = !whole;
    zoom.classList.toggle("sel", whole);
    zoom.setAttribute("aria-pressed", String(whole));
    draw();
  } }, t("Whole screen"));
  const el = h("div", { class: "msgprev" },
    h("div", { class: "msgprev-head" }, h("span", { class: "msgprev-title" }, t("Preview")), hint,
      h("button", { type: "button", class: "mini", title: t("Type it out the way the game does, with its pauses"),
        onclick(e: any) { e.preventDefault(); play(); } }, "▶ " + t("Play")), zoom),
    view);
  new ResizeObserver(() => { if (!playing) place(layer.firstElementChild); }).observe(view);
  return { el, refresh, reloadCodes() { processors = gameTextProcessors(); refresh(); } };
}
