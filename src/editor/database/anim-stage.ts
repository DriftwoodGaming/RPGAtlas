/* RPGAtlas — src/editor/database/anim-stage.ts
   The little battlefield that shows a battle animation: a hero, up to three
   monsters, and the REAL runtime (src/shared/anim-player.ts over a battle-fx pool),
   so what plays here is what plays in battle. Used by Database > Animations and by
   the animation gallery.
   Copyright (C) 2026 RPGAtlas contributors — GPL-3.0-or-later (see LICENSE). */
/* eslint-disable @typescript-eslint/no-explicit-any */

import { Assets, Sfx } from "../editor-state";
import { h, tick } from "../dom";
import { createBattleFx } from "../../shared/battle-fx";
import { playAnimation } from "../../shared/anim-player";
import { resolvePlaybackSheet } from "../../shared/asset-library";

/** How the author likes to watch: kept while the editor is open. */
const view = { slow: false, repeat: false, crowd: false };
const SCENE = "atlas:scene/grassland";

function pictureOf(src: any, cls: string): any {
  const c = document.createElement("canvas");
  c.width = src.width; c.height = src.height; c.className = cls;
  c.getContext("2d")!.drawImage(src, 0, 0);
  return c;
}
export const monsterCanvas = (size: number): HTMLCanvasElement => Assets.enemyCanvas("slime", "#5aa84f", size);
export const sceneCanvas = (): HTMLCanvasElement | null => Assets.sceneCanvas(SCENE);

export interface AnimStage {
  el: any;
  /** Tick boxes: slow motion, repeat, three targets. */
  options: any;
  /** Play from the start, stopping what was playing. Resolves when it is over. */
  play: (anim: any) => Promise<void>;
  stop: () => void;
}
export function animStage(): AnimStage {
  const arena = h("div", { class: "anim-arena" });
  const back = sceneCanvas();
  if (back) arena.appendChild(pictureOf(back, "anim-scene"));
  const hero = Math.max(0, Assets.charsets.findIndex((c: any) => !c.external && c.params));
  const source = h("div", { class: "anim-battler src" }, pictureOf(Assets.charFrameCanvas(hero, 2, 1), "anim-hero"));
  const targets = [0, 1, 2].map((i) => h("div", { class: "anim-battler tgt t" + i }, pictureOf(monsterCanvas(96), "anim-monster")));
  const layer = h("div", { class: "anim-arena-fx" });
  arena.append(source, ...targets, layer);
  const crowd = () => { targets.slice(1).forEach((el) => { el.hidden = !view.crowd; }); };
  crowd();

  let turn = 0, pool: any = null, quit: (() => void) | null = null;
  function stop() {
    turn++;
    if (pool) pool.remove();
    pool = null;
    if (quit) quit();
    quit = null;
  }
  async function play(anim: any): Promise<void> {
    stop();
    const mine = turn, alive = () => mine === turn && arena.isConnected;
    do {
      // A fresh layer each time: stopping an animation is throwing its layer away.
      if (pool) pool.remove();
      pool = h("div", { class: "anim-arena-pool" });
      layer.appendChild(pool);
      const stopped = new Promise<void>((resolve) => { quit = resolve; });
      const over = playAnimation(anim, {
        fx: createBattleFx(arena, pool, { pace: () => (view.slow ? 0.35 : 1) }),
        source, targets: view.crowd ? targets : [targets[0]],
        onSound: (se: string) => { if (alive()) Sfx.play(se); },
        resolveSheet: resolvePlaybackSheet,
        onShake: () => {
          if (!alive()) return;
          arena.classList.remove("shake");
          void arena.offsetWidth;
          arena.classList.add("shake");
        },
        drawIcon: (index: number) => pictureOf(Assets.iconCanvas(index), ""),
        schedule: (cb: () => void) => { requestAnimationFrame(() => { if (alive()) cb(); else if (mine === turn) stop(); }); },
      });
      await Promise.race([over, stopped]);
      if (alive() && view.repeat) await new Promise((next) => { setTimeout(next, 350); });
    } while (alive() && view.repeat);
  }
  // Ways of watching, not part of the project: ticking one saves nothing.
  const look = (key: "slow" | "repeat" | "crowd") => h("input", { type: "checkbox", checked: view[key] ? "" : null, onchange(e: any) { view[key] = e.target.checked; crowd(); } });
  const options = h("div", { class: "anim-options" }, tick("Slow motion", look("slow")), tick("Repeat", look("repeat")), tick("Three targets", look("crowd")));
  return { el: arena, options, play, stop };
}
