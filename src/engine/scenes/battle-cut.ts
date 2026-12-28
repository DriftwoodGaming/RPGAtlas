/* RPGAtlas — src/engine/scenes/battle-cut.ts
   The screen effect between the map and a battle (the effects themselves are in
   shared/battle-transitions.ts). On the way in, a picture of the map breaks up
   over the battle that is already standing underneath. On the way out the same
   thing runs backwards, and ends with the map back in one piece.
   GPL-3.0-or-later (see LICENSE). */

/* eslint-disable @typescript-eslint/no-explicit-any */

import { Assets, Sfx } from "../../shared/deps.js";
import { CALM_CUT, CUT_PACE, cutEffect, cutSettings, cutsFor, type CutEffect, type CutInput } from "../../shared/battle-transitions.js";
import { cameraView, hdIsLive, screenPlacer } from "../camera.js";
import { render } from "../render-glue.js";
import { screenDetail } from "../screen.js";
import { ctx } from "../state/engine-context.js";
import { G } from "../state/game-state.js";
import { motionReduced } from "../state/player-options.js";
import { clamp, sleep } from "../util.js";
import { battlePace } from "./battle-logic.js";

/** Pixels the effect is drawn with at most (a 2560 × 1440 screen). */
const MOST_PIXELS = 2560 * 1440;

/** The next frame, or a moment later when the window is hidden and draws none. */
export const nextFrame = (): Promise<unknown> => Promise.race([new Promise((r) => requestAnimationFrame(r)), sleep(100)]);

export interface Crossing {
  /** Break the map away and show `win`, which stays hidden until then. */
  enter(win: HTMLElement): Promise<void>;
  /** Put the map back together over the battle. */
  leave(): Promise<void>;
  /** The battle is gone and the map draws itself again. */
  done(): void;
}

/** One battle's two screen effects. `own` is the troop's own choice. */
export function battleCrossing(fromMap: boolean, own: unknown): Crossing {
  const set = cutSettings(ctx.proj.system.battleTransition);
  const cuts = fromMap && ctx.map && G.player ? cutsFor(set, own, Math.random) : { start: null, end: null };
  const seed = Math.floor(Math.random() * 1e9);
  const run = ctx.runEpoch;
  let over: HTMLCanvasElement | null = null;
  const clear = () => { if (over) over.remove(); over = null; };
  // Frames drawn before the picture is taken must still show the map.
  if (cuts.start) ctx.holdMap = true;

  async function play(chosen: CutEffect, back: boolean, covered: () => void): Promise<void> {
    const effect = motionReduced() ? cutEffect(CALM_CUT)! : chosen;
    const shot = await mapPicture();
    const { w, h, pic } = shot;
    const draw = effect.make({ ...shot, seed });
    clear();
    over = document.createElement("canvas");
    over.className = "battle-cut";
    over.dataset.effect = effect.id;
    const detail = clamp(screenDetail(), 1, Math.max(1, Math.sqrt(MOST_PIXELS / (w * h))));
    over.width = Math.round(w * detail);
    over.height = Math.round(h * detail);
    const g = over.getContext("2d")!, wide = over.width / w, tall = over.height / h;
    // A flat map is drawn in the game's own pixels: keep their edges hard.
    g.imageSmoothingEnabled = pic.width !== w;
    const paint = (at: number) => {
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.globalAlpha = 1;
      g.clearRect(0, 0, w * detail + 1, h * detail + 1);
      g.setTransform(wide, 0, 0, tall, 0, 0);
      draw(g, back ? 1 - at : at);
    };
    paint(0);
    ctx.stage.appendChild(over);
    covered();
    if (!back && set.sound && effect.sound) Sfx.play(effect.sound);
    const ms = (effect.ms * CUT_PACE[set.speed] * (back ? 0.85 : 1)) / battlePace(ctx.playerOptions.battleSpeed, false);
    for (let at = 0, last = performance.now(); at < 1; ) {
      await nextFrame();
      const now = performance.now();
      at = Math.min(1, at + Math.min(now - last, 120) / ms);
      last = now;
      paint(at);
    }
  }
  /** An effect that fails must never keep anyone from their battle. */
  async function safely(work: () => Promise<void>): Promise<void> {
    try { await work(); } catch (err) { console.warn("[RPGAtlas] the battle screen effect was skipped:", err); }
  }

  return {
    async enter(win) {
      if (cuts.start) {
        win.style.visibility = "hidden";
        await safely(() => play(cuts.start!, false, () => { win.style.visibility = ""; }));
        win.style.visibility = "";
      }
      clear();
      ctx.holdMap = false;
    },
    async leave() {
      // Not when the game left for the title screen meanwhile.
      if (cuts.end && ctx.runEpoch === run) await safely(() => play(cuts.end!, true, () => {}));
    },
    done() {
      ctx.holdMap = false;
      clear();
    },
  };
}

/** What the player sees on the map, as one picture. */
async function mapPicture(): Promise<CutInput> {
  ctx.holdMap = true;
  // Outside the loop's own frame, so nothing draws between the two lines below.
  // A 3D canvas is only there to copy until the browser shows it.
  await sleep(0);
  await render();
  const w = ctx.SCREEN_W, h = ctx.SCREEN_H, hd = hdIsLive();
  const gl = hd ? (document.getElementById("glcanvas") as HTMLCanvasElement | null) : null;
  const from = gl || ctx.canvas;
  const share = Math.min(1, Math.sqrt(MOST_PIXELS / Math.max(1, from.width * from.height)));
  const pic = document.createElement("canvas");
  pic.width = Math.max(1, Math.round(from.width * share));
  pic.height = Math.max(1, Math.round(from.height * share));
  const g = pic.getContext("2d")!;
  g.fillStyle = "#101018";
  g.fillRect(0, 0, pic.width, pic.height);
  if (gl) g.drawImage(gl, 0, 0, pic.width, pic.height);
  g.imageSmoothingEnabled = false;
  g.drawImage(ctx.canvas, 0, 0, pic.width, pic.height);
  const p: any = G.player, T = Assets.TILE;
  const view = cameraView(p.rx, p.ry, hd);
  const at = screenPlacer(view.camX, view.camY, hd)((p.rx + 0.5) * T, (p.ry + 0.3) * T, p);
  const inside = at.x > 0 && at.x < w && at.y > 0 && at.y < h;
  return { pic, w, h, x: inside ? at.x : w / 2, y: inside ? at.y : h / 2 };
}
