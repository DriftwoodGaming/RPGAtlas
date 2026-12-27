/* RPGAtlas — src/shared/anim-snapshot.ts
   One still picture of a battle animation, at any moment of it, without playing it:
   for the thumbnails of the animation gallery and the review sheets (npm run
   art:sheet). Draws the painted effects, the screen flashes and a likeness of the
   sparks; sounds, shaking and flipbooks leave no trace in a still. GPL-3.0-or-later (see LICENSE). */

import type { AnimItem, BattleAnimation } from "./schema";
import { EFFECTS, drawEffect, fxColor, type FxSpot } from "./battle-effects.js";

export interface SnapshotStage { target: FxSpot; source: FxSpot; w: number; h: number; sky?: number; /** How strong screen flashes are, 1 = as in battle. */ flash?: number }
const TICK_MS = 1000 / 60;
const ms = (item: AnimItem) => Math.max(1, Number(item.duration) || (EFFECTS[item.effect || ""] ? EFFECTS[item.effect || ""].ms : 300));

/** Length in milliseconds, counting only what a still can show. */
export function snapshotMs(anim: BattleAnimation): number {
  return (anim.items || []).reduce((n, it) => (it.type !== "sound" && it.type !== "shake" && it.type !== "flipbook" ? Math.max(n, (Number(it.at) || 0) * TICK_MS + ms(it)) : n), 1);
}
/** Draw `anim` as it looks `p` (0-1) of the way through. */
export function drawAnimationAt(g: CanvasRenderingContext2D, anim: BattleAnimation, p: number, stage: SnapshotStage): void {
  const now = p * snapshotMs(anim), middle: FxSpot = { x: stage.w / 2, y: stage.h * 0.45, foot: stage.h * 0.45 + 34, w: 48, h: 72 };
  for (const item of anim.items || []) {
    const at = (now - (Number(item.at) || 0) * TICK_MS) / ms(item);
    if (at < 0 || at >= 1) continue;
    const anchor = item.anchor || anim.target || "target";
    if (item.type === "flash" && anchor === "screen") {
      g.save();
      g.globalAlpha = Math.max(0, (stage.flash ?? 1) * (Number(item.opacity) || 0.6) * (at < 0.25 ? at * 4 : (1 - at) / 0.75));
      g.fillStyle = fxColor(item.color, "#ffffff");
      g.fillRect(0, 0, stage.w, stage.h);
      g.restore();
    } else if (item.type === "projectile") {
      drawEffect(g, { key: "bolt", at: stage.source, to: stage.target, of: "magic", color: item.color || "#ffffff", scale: Math.max(0.3, Math.min(3, (Number(item.size) || 10) / 12)), seed: 5 }, at);
    } else if (item.type === "particles") { // a rough likeness: a ring of specks on their way out
      const n = Math.min(40, Number(item.count) || 12), far = (Number(item.radius) || 42) * (1 - (1 - at) * (1 - at)), spot = anchor === "source" ? stage.source : anchor === "screen" ? middle : stage.target;
      g.save();
      g.fillStyle = fxColor(item.color, "#ffe9a8");
      for (let i = 0; i < n; i++) {
        const q = (i / n) * Math.PI * 2, d = far * (item.shape === "ring" ? 1 : 0.55 + ((i * 7) % 5) / 9);
        g.globalAlpha = 1 - at; g.beginPath(); g.arc(spot.x + Math.cos(q) * d, spot.y + Math.sin(q) * d, (Number(item.size) || 7) * 0.45, 0, 7); g.fill();
      }
      g.restore();
    } else if (item.type === "effect" && item.effect) {
      const flying = item.effect === "bolt", here = anchor === "source" ? stage.source : anchor === "screen" ? middle : stage.target;
      drawEffect(g, {
        key: item.effect, at: flying ? stage.source : here, to: flying ? stage.target : stage.source,
        of: item.of, color: item.color, scale: item.scale, motion: item.motion, count: item.count, seed: 5, sky: stage.sky || 0,
      }, at);
    }
  }
}
/** The most telling moment for a thumbnail: a little after the last blow lands. */
export function bestMoment(anim: BattleAnimation): number {
  let best = 0.5 * snapshotMs(anim), size = 0;
  for (const item of anim.items || []) {
    const e = item.type === "effect" && item.effect !== "cast" && item.effect !== "bolt" ? EFFECTS[item.effect || ""] : null;
    if (!e || ms(item) < size) continue;
    size = ms(item);
    best = (Number(item.at) || 0) * TICK_MS + size * Math.min(0.85, Math.max(0.3, e.hit + 0.12));
  }
  return Math.min(0.95, best / snapshotMs(anim));
}
