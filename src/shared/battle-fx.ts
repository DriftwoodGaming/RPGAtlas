/* RPGAtlas — src/shared/battle-fx.ts
   Battle visual effects (particle pool, bursts, floating numbers, pulses,
   projectile travel, cast flashes). Extracted verbatim from the js/engine.js
   monolith in Phase 1 (as src/engine/scenes/battle-fx.ts) and moved to shared
   in Phase 5 Stage A so the animation player and the editor's animation
   preview can drive the same primitives; src/engine/scenes/battle-fx.ts
   re-exports from here.

   Phase 5 additions (additive only):
   - fxPoint() also accepts a plain {x,y} point (already in `win` coordinate
     space) beside a DOM element — the map-side animation glue passes points.
   - The returned bundle exposes the pool via spawn()/release(), so the
     animation player's extra emitters (ring/rain/spiral, projectiles,
     flashes, flipbooks) share the same fixed pool instead of allocating.
   - effect() plays the painted effects of battle-effects.ts on one canvas under
     the particles; it is there only while something is playing.
   - floatText() keeps texts over one fighter apart (float-lanes.ts).
   - `opts.pace` speeds everything up (Battle Speed, holding OK).
   GPL-3.0-or-later (see LICENSE). */

import { EFFECTS, drawEffect, effectForSkill, type EffectShot, type FxSpot } from "./battle-effects.js";
import { FLOAT_MS, FLOAT_RISE, liftFor } from "./float-lanes.js";

/* eslint-disable @typescript-eslint/no-explicit-any */

function el(tag: string, cls?: string, html?: any): HTMLElement {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (html != null) e.innerHTML = html;
  return e;
}
function rnd(n: number): number {
  return Math.floor(Math.random() * n);
}

export interface BattleFxOptions {
  /** How many times faster than normal effects run right now. */
  pace?: () => number;
  /** Has the player asked for less motion? */
  calm?: () => boolean;
}

export function createBattleFx(win: any, fxLayer: any, opts: BattleFxOptions = {}): any {
  const pace = () => Math.max(0.1, (opts.pace && opts.pace()) || 1);
  const calm = () => !!(opts.calm && opts.calm());
  // Battle effects use a pool so repeated multi-target skills do not
  // continually allocate and discard DOM nodes. It grows for busy moments, up
  // to a limit, so a damage number is never taken away for one more spark.
  const particlePool: any[] = [];
  const grow = () => {
    const p: any = el("i", "fx-particle");
    p._busy = false;
    fxLayer.appendChild(p);
    particlePool.push(p);
    return p;
  };
  for (let i = 0; i < 84; i++) grow();
  function takeParticle(cls: any): any {
    const p = particlePool.find((node: any) => !node._busy) || (particlePool.length < 260 ? grow() : particlePool[0]);
    p.getAnimations().forEach((a: any) => a.cancel());
    p._busy = true;
    p.className = "fx-particle " + (cls || "");
    p.style.cssText = "";
    return p;
  }
  function releaseParticle(p: any): void {
    p._busy = false;
    p.className = "fx-particle";
    p.style.cssText = "";
    p.textContent = "";
  }
  /** Start a particle's motion at the current pace. */
  function move(p: any, frames: any[], timing: any): any {
    const anim = p.animate(frames, timing);
    if (pace() !== 1) anim.playbackRate = pace();
    return anim;
  }
  // ---- painted effects ----
  let canvas: any = null, brush: any = null, last = 0;
  const playing: Array<{ shot: EffectShot; ms: number; age: number }> = [];
  /** Where a target stands, in stage pixels: its middle, feet and size. */
  function spotOf(target: any): FxSpot {
    const pt = fxPoint(target);
    if (!target || !target.getBoundingClientRect) return { x: pt.x, y: pt.y, foot: pt.y + 34, w: 48, h: 72 };
    const wr = win.getBoundingClientRect(), r = target.getBoundingClientRect(), scale = wr.width / win.offsetWidth || 1;
    // Seen from the front, heroes are only a wide line in the party window.
    const line = r.width > r.height * 3;
    const h = line ? 84 : r.height / scale, foot = (r.bottom - wr.top) / scale;
    return { x: pt.x, y: pt.y, foot, w: line ? 60 : r.width / scale, h };
  }
  function frame(now: number): void {
    const step = Math.min(100, Math.max(0, now - last)) * pace();
    last = now;
    brush.setTransform(1, 0, 0, 1, 0, 0);
    brush.clearRect(0, 0, canvas.width, canvas.height);
    const k = canvas.width / (win.offsetWidth || 1);
    brush.setTransform(k, 0, 0, k, 0, 0);
    for (let i = playing.length - 1; i >= 0; i--) {
      playing[i].age += step;
      if (playing[i].age >= playing[i].ms) playing.splice(i, 1);
    }
    for (const it of playing) if (it.age >= 0) drawEffect(brush, it.shot, it.age / it.ms);
    if (playing.length && canvas.isConnected) requestAnimationFrame(frame);
    else { playing.length = 0; canvas.remove(); canvas = brush = null; }
  }
  /** Play a painted effect (a key of EFFECTS) on `target`. Resolves nothing: the
   *  caller waits as long as it likes, see hitMs(). */
  function effect(key: string, target: any, o: any = {}): void {
    const def = EFFECTS[key];
    if (!def) return;
    if (!canvas) {
      canvas = document.createElement("canvas");
      canvas.className = "fx-canvas";
      // Sharp on big windows, but never more pixels than an effect needs.
      const wide = win.offsetWidth || 1, k = Math.min(1600 / wide, Math.max(1, win.getBoundingClientRect().width / wide));
      canvas.width = Math.round(wide * k);
      canvas.height = Math.round((win.offsetHeight || 1) * k);
      brush = canvas.getContext("2d");
      fxLayer.insertBefore(canvas, fxLayer.firstChild);
      last = performance.now();
      requestAnimationFrame(frame);
    }
    playing.push({
      shot: { key, at: spotOf(target), to: o.to === undefined ? undefined : spotOf(o.to), of: o.of, color: o.color, scale: o.scale, motion: o.motion, count: o.count, seed: 1 + rnd(9999), calm: calm() },
      ms: Math.max(1, Number(o.duration) || def.ms), age: -(Number(o.delay) || 0),
    });
  }
  function fxPoint(target: any): any {
    const wr = win.getBoundingClientRect();
    // Rects are measured on screen, after the stage has been scaled to fit the
    // window. The effects are placed inside the stage, before that scale, so
    // divide it back out or they drift away from their target.
    const scale = wr.width / win.offsetWidth || 1;
    if (!target) return { x: (wr.width * 0.5) / scale, y: (wr.height * 0.42) / scale };
    // Phase 5: plain {x,y} points (already win-relative) pass through — the
    // map animation glue computes entity screen positions itself.
    if (typeof target.x === "number" && typeof target.y === "number" && !target.getBoundingClientRect) {
      return { x: target.x, y: target.y };
    }
    const r = target.getBoundingClientRect();
    return {
      x: (r.left - wr.left + r.width * 0.5) / scale,
      y: (r.top - wr.top + r.height * 0.43) / scale,
    };
  }
  function burst(target: any, kind: any, opts?: any): void {
    opts = opts || {};
    const pt = fxPoint(target);
    const colors: any = {
      hit: ["#fff4cf", "#ffc85a", "#ef694f"],
      crit: ["#ffffff", "#ffe45c", "#ff6b45"],
      fire: ["#fff08a", "#ff9d36", "#e84931"],
      ice: ["#eaffff", "#8edcff", "#5b8cff"],
      thunder: ["#ffffff", "#fff36b", "#77dfff"],
      heal: ["#efffcf", "#79e8a2", "#42cfd0"],
      poison: ["#e5a2ff", "#9c54cf", "#5d338d"],
      status: ["#ffffff", "#d6a3ff", "#8f72e6"],
      water: ["#ffffff", "#7cc8ff", "#3a8ae0"],
      wind: ["#ffffff", "#b8f4d4", "#7ad0a0"],
      earth: ["#ecd0a0", "#b08a5c", "#74543a"],
      holy: ["#ffffff", "#fff0b0", "#ffd870"],
      dark: ["#e8b8ff", "#9a5cff", "#4a2090"],
      death: ["#ffffff", "#9ea8c4", "#4c526b"],
      item: ["#ffffff", "#8edfff", "#ffd76d"],
      dust: ["#d8c39d", "#a88d67", "#73624f"],
    };
    const palette = colors[kind] || [opts.color || "#ffffff"];
    const count =
      opts.count || (kind === "crit" || kind === "death" ? 18 : 11);
    for (let i = 0; i < count; i++) {
      const p = takeParticle("fx-" + kind);
      const angle = Math.random() * Math.PI * 2;
      const distance = (opts.radius || 42) * (0.45 + Math.random() * 0.7);
      const dx = Math.cos(angle) * distance;
      const dy = Math.sin(angle) * distance - (kind === "heal" ? 20 : 0);
      const size = (opts.size || 7) * (0.65 + Math.random() * 0.7);
      p.style.left = pt.x + "px";
      p.style.top = pt.y + "px";
      p.style.width = size + "px";
      p.style.height = size + "px";
      p.style.background = opts.color || palette[i % palette.length];
      p.style.boxShadow =
        "0 0 " + Math.ceil(size * 1.8) + "px currentColor";
      const anim = move(p,
        [
          {
            opacity: 0,
            transform: "translate(-50%,-50%) scale(0.2) rotate(0deg)",
          },
          { opacity: 1, offset: 0.18 },
          {
            opacity: 0,
            transform:
              "translate(calc(-50% + " +
              dx +
              "px),calc(-50% + " +
              dy +
              "px)) scale(0.05) rotate(" +
              (180 + rnd(220)) +
              "deg)",
          },
        ],
        {
          duration: (opts.duration || 620) * (0.75 + Math.random() * 0.4),
          easing: "cubic-bezier(.18,.75,.25,1)",
        },
      );
      anim.finished
        .then(() => releaseParticle(p))
        .catch(() => releaseParticle(p));
    }
  }
  // ---- words and numbers ----
  const TALL: Record<string, number> = { damage: 25, crit: 34, heal: 25, state: 20, death: 22, weak: 20, resist: 20, combo: 22 };
  const showing: Array<{ x: number; y: number; lift: number; tall: number; anim: any }> = [];
  function floatText(target: any, text: any, kind: any): void {
    const p = takeParticle(
      "fx-number " + (kind ? "fx-number-" + kind : ""),
    );
    const pt = fxPoint(target), tall = TALL[kind] || 25;
    // Whatever still rises from the same fighter keeps its place; this goes above.
    const lift = liftFor(
      showing
        .filter((o) => Math.abs(o.x - pt.x) < 50 && Math.abs(o.y - pt.y) < 60)
        .map((o) => ({ lift: o.lift + o.y * -1 + pt.y, tall: o.tall, age: Math.min(1, (Number(o.anim.currentTime) || 0) / FLOAT_MS) })),
      tall,
    );
    p.textContent = text;
    p.style.left = pt.x + "px";
    p.style.top = pt.y - 12 - lift + "px";
    const looks = [
      { opacity: 0, scale: 0.6 }, { opacity: 1, scale: 1.18 }, { opacity: 1, scale: 1 }, { opacity: 0, scale: 0.92 },
    ];
    const anim = move(p,
      FLOAT_RISE.map(([offset, up], i) => ({
        offset, opacity: looks[i].opacity, transform: "translate(-50%,-" + up + "px) scale(" + looks[i].scale + ")",
      })),
      { duration: FLOAT_MS },
    );
    const entry = { x: pt.x, y: pt.y, lift, tall, anim };
    showing.push(entry);
    const over = () => {
      showing.splice(showing.indexOf(entry), 1);
      releaseParticle(p);
    };
    anim.finished.then(over).catch(over);
  }
  /** The colours of the sparks when a skill lands. */
  function skillKind(skill: any): string {
    if (!skill) return "hit";
    if (skill.type === "heal") return "heal";
    if (skill.type === "phys") return "crit";
    const key = effectForSkill(skill);
    return key === "meteor" ? "fire" : key === "magic" ? "status" : key;
  }
  /** Milliseconds until the painted effects are over, at normal speed. */
  const remaining = () => playing.reduce((n, it) => Math.max(n, it.ms - it.age), 0);

  return {
    fxPoint, burst, floatText, skillKind, effect, remaining, pace, move,
    // Phase 5: pooled-particle access for the animation player's emitters.
    spawn: takeParticle, release: releaseParticle,
  };
}
