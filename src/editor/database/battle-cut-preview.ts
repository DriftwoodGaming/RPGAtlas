/* RPGAtlas — src/editor/database/battle-cut-preview.ts
   Choosing the screen effects between the map and a battle: the lists of them,
   and a small screen that plays the chosen ones over the game's own start map.
   The drawing is the game's (shared/battle-transitions.ts), so what plays here
   is what the player sees.
   Copyright (C) 2026 RPGAtlas contributors — GPL-3.0-or-later (see LICENSE). */
/* eslint-disable @typescript-eslint/no-explicit-any */

import { t } from "../i18n";
import { Assets, RA, Sfx, TILE, editorState as S } from "../editor-state";
import { h, sel, chk, field, row, tick, ticks, hint } from "../dom";
import { paintFlatEvent, paintFlatMap } from "../map-editor/flat-map";
import { CUT_EFFECTS, CUT_PACE, cutEffect, cutSettings, cutsFor, type CutEffect } from "../../shared/battle-transitions";
import { monsterCanvas, sceneCanvas } from "./anim-stage";

/** Every effect for a drop-down list, under its heading. */
export const cutOpts = (...first: { v: string; l: string }[]) => [
  ...first,
  { v: "none", l: t("No effect") },
  { v: "random", l: t("Surprise me (a different one each time)") },
  ...CUT_EFFECTS.map((e) => ({ v: e.id, l: e.name, group: e.group })),
];

/** How wide the preview is drawn, in canvas pixels. */
const WIDE = 720;
const canvasOf = (w: number, tall: number): [HTMLCanvasElement, CanvasRenderingContext2D] => {
  const c = document.createElement("canvas");
  c.width = w; c.height = tall;
  return [c, c.getContext("2d")!];
};
const partyPicture = (id: any, dir: number): any => {
  const actor = RA.byId(S.proj.actors, id), who = actor ? Assets.charsetIndex(actor.charset) : -1;
  return who < 0 ? null : Assets.charFrameCanvas(who, dir, 1);
};
/** Draw a character with its feet on `y`. */
function stand(g: CanvasRenderingContext2D, pic: any, x: number, y: number, scale = 1): void {
  if (!pic) return;
  const { w, h: tall } = pic.shown || { w: pic.width, h: pic.height };
  g.drawImage(pic, x - (w * scale) / 2, y - tall * scale, w * scale, tall * scale);
}

/** What the player sees at the start of the game, and where the hero is. */
function startPicture(w: number, tall: number) {
  const s: any = S.proj.system, m: any = RA.byId(S.proj.maps, s.startMapId) || S.proj.maps[0];
  const [pic, g] = canvasOf(w, tall);
  const hold = (at: number, size: number, seen: number) => (size <= seen ? (size - seen) / 2 : Math.max(0, Math.min(size - seen, at)));
  const px = (s.startX + 0.5) * TILE, py = (s.startY + 0.5) * TILE;
  const left = Math.round(hold(px - w / 2, m.width * TILE, w)), top = Math.round(hold(py - tall / 2, m.height * TILE, tall));
  g.fillStyle = "#15151d"; g.fillRect(0, 0, w, tall);
  g.translate(-left, -top);
  const part = { x: Math.floor(left / TILE), y: Math.floor(top / TILE), w: Math.ceil(w / TILE) + 1, h: Math.ceil(tall / TILE) + 1 };
  paintFlatMap(g, m, part);
  for (const ev of m.events) if (ev.x >= part.x - 1 && ev.x <= part.x + part.w && ev.y >= part.y - 1 && ev.y <= part.y + part.h + 1) paintFlatEvent(g, ev);
  stand(g, partyPicture(s.party[0], s.startDir || 0), px, py + TILE / 2);
  return { pic, w, h: tall, x: px - left, y: py - top };
}
/** A battle, as a still picture. */
function battlePicture(w: number, tall: number): HTMLCanvasElement {
  const [c, g] = canvasOf(w, tall), back = sceneCanvas(), k = tall / 624;
  g.imageSmoothingEnabled = false;
  g.fillStyle = "#26324a"; g.fillRect(0, 0, w, tall);
  if (back) {
    const fit = Math.max(w / back.width, tall / back.height);
    g.drawImage(back, (w - back.width * fit) / 2, (tall - back.height * fit) / 2, back.width * fit, back.height * fit);
  }
  const slime = monsterCanvas(96), size = 120 * k;
  for (const [x, y] of [[0.24, 0.62], [0.36, 0.8]]) g.drawImage(slime, w * x - size / 2, tall * y - size, size, size);
  S.proj.system.party.slice(0, 4).forEach((id: any, i: number) => stand(g, partyPicture(id, 1), w * (0.68 + i * 0.055), tall * (0.6 + i * 0.075), 1.6 * k));
  return c;
}

/** The settings themselves with the little screen beside them. */
export function battleCutSettings(): any {
  const s: any = S.proj.system;
  // Only a change is written down, so a game that never touched this keeps
  // whatever the built-in choice is.
  const cut: any = new Proxy(cutSettings(s.battleTransition), {
    set(all: any, key, value) { all[key] = value; s.battleTransition = { ...all }; return true; },
  });
  const canvas = h("canvas", { class: "cut-screen" }), g = canvas.getContext("2d");
  const w = s.screenWidth || 816, tall = s.screenHeight || 624, k = WIDE / w;
  canvas.width = WIDE; canvas.height = Math.round(tall * k);
  const about = h("div", { class: "dim cut-about" });
  let turn = 0, start: any = null, fight: any = null;

  const show = (pic: any) => { g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.drawImage(pic, 0, 0, canvas.width, canvas.height); };
  const pictures = () => { start = start || startPicture(w, tall); fight = fight || battlePicture(w, tall); };
  function run(effect: CutEffect | null, back: boolean, alive: () => boolean): Promise<void> {
    if (!effect) { show(back ? start.pic : fight); return Promise.resolve(); }
    const draw = effect.make({ ...start, seed: Math.floor(Math.random() * 1e9) });
    const ms = effect.ms * CUT_PACE[cut.speed as "normal"] * (back ? 0.85 : 1), began = performance.now();
    if (!back && cut.sound && effect.sound) Sfx.play(effect.sound);
    return new Promise((done) => {
      const frame = () => {
        if (!alive()) return done();
        const at = Math.min(1, (performance.now() - began) / ms);
        show(fight);
        g.setTransform(canvas.width / w, 0, 0, canvas.height / tall, 0, 0);
        draw(g, back ? 1 - at : at);
        if (at < 1) requestAnimationFrame(frame);
        else done();
      };
      frame();
    });
  }
  async function watch(): Promise<void> {
    const mine = ++turn, alive = () => mine === turn && canvas.isConnected;
    const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
    pictures();
    const cuts = cutsFor(cut, null, Math.random);
    show(start.pic);
    await wait(250);
    if (alive()) await run(cuts.start, false, alive);
    await wait(700);
    if (alive()) await run(cuts.end, true, alive);
  }
  function tell() {
    const e = cutEffect(cut.start);
    about.textContent = e ? e.about : cut.start === "random" ? t("Any of the effects, a different one for every battle.") : t("The battle is simply there.");
  }
  const changed = () => { tell(); void watch(); };
  tell();
  pictures();
  show(start.pic);

  const wins = { get on() { return s.victoryScreen !== false; }, set on(v: boolean) { if (v) delete s.victoryScreen; else s.victoryScreen = false; } };
  const strings = (list: any) => { list.stringValues = true; return list; };
  return h("div", { class: "cut-set" },
    h("div", { class: "cut-choices" },
      field("Screen effect when a battle starts", sel(cut, "start", strings(cutOpts()), changed)), about,
      row(field("When it ends, back to the map", sel(cut, "end", strings(cutOpts({ v: "same", l: t("The same effect, backwards") })), changed)),
        field("Speed", sel(cut, "speed", strings([{ v: "fast", l: t("Quick") }, { v: "normal", l: t("Normal") }, { v: "slow", l: t("Slow") }]), changed))),
      ticks(tick("Sound with the effect", chk(cut, "sound"), "Glass breaks, a sword swings, wind rushes: whatever suits the effect."),
        tick("Victory screen", chk(wins, "on"), "After a won battle every hero's EXP bar fills up, level-ups show what got better, the money counts up and the items found come in. Off: the battle tells it line by line.")),
      hint("A troop can have an effect of its own, on the Troops tab: a boss fight can start like no other. Players who ask for less motion get a soft fade.")),
    h("div", { class: "cut-view" }, canvas, h("button", { class: "mini cut-watch", onclick: () => void watch() }, t("▶ Watch it"))));
}
