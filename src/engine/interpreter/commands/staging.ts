/* RPGAtlas — src/engine/interpreter/commands/staging.ts
   The commands that stage a scene: Fade-Out and Fade-In Screen, Cinema Bars,
   Show Banner, Move Camera To, Show or Hide the HUD, Wait for OK, Wait for
   Movement, Turn to Face, Set Event Location and Bring Back Event.
   How a fade, the bars and the camera go on is in scenes/presentation-runtime.ts;
   what is drawn over the screen is in screen-cover.ts.
   GPL-3.0-or-later (see LICENSE). */

/* eslint-disable @typescript-eslint/no-explicit-any */

import { registerCommand, type InterpContext } from "../registry.js";
import {
  barsBusy, cameraBusy, fadeBusy, fadeScreen, moveBars, moveCamera,
} from "../../scenes/presentation-runtime.js";

const num = (v: any): number => Number(v) || 0;
const ticks = (v: any, usual: number): number => (v == null ? usual : Math.max(0, Math.min(3600, Math.floor(num(v)))));

/** Hold the event while something on the map screen is on its way. In a battle
 *  the map stands still, so there it would never end. */
export async function whileOnMap(services: any, busy: () => boolean): Promise<void> {
  while (busy() && services.ctx.scene !== "battle") await services.frameWait();
}

/** "player", "this" (the running event) or the number of an event. An event is
 *  found even when it is erased. */
function who(target: any, { interp, state, services }: InterpContext): any {
  if (target === "player") return state.player;
  const id = num(target);
  if (!id) return interp.evRT;
  return ((services.ctx && services.ctx.evRTs) || []).find((rt: any) => rt && rt.ev && rt.ev.id === id) || null;
}

/** On a route somebody gave them. A route that repeats has no end to wait for. */
const walking = (ent: any): boolean => !!ent && !ent.erased && !!ent.route && !ent.route.repeat;

function put(rt: any, x: number, y: number): void {
  rt.x = rt.tx = rt.rx = rt.prx = x;
  rt.y = rt.ty = rt.ry = rt.pry = y;
  rt.moving = false;
  rt.jumping = null;
}

export function registerStagingCommands(): void {
  registerCommand("fadeOut", async (c: any, { services }: InterpContext) => {
    if (services.ctx.scene === "battle") return; // a battle has its own stage
    fadeScreen(1, ticks(c.frames, 30), c.color || "#000000");
    if (c.wait !== false) await whileOnMap(services, fadeBusy);
  });
  registerCommand("fadeIn", async (c: any, { services }: InterpContext) => {
    fadeScreen(0, ticks(c.frames, 30));
    if (c.wait !== false) await whileOnMap(services, fadeBusy);
  });

  registerCommand("bars", async (c: any, { services }: InterpContext) => {
    moveBars(c.show !== false, ticks(c.frames, 30));
    if (c.wait) await whileOnMap(services, barsBusy);
  });

  registerCommand("banner", async (c: any, { services }: InterpContext) => {
    const time = Math.max(30, ticks(c.frames, 180));
    if (services.showBanner) services.showBanner({ title: c.title, sub: c.sub, at: c.at, ticks: time });
    if (c.wait) await services.waitFrames(time);
  });

  // The camera goes to a place, or stays with an event wherever that one walks.
  registerCommand("camera", async (c: any, at: InterpContext) => {
    const time = ticks(c.frames, 60);
    if (c.to === "spot") moveCamera({ x: num(c.x), y: num(c.y) }, time);
    else if (c.to === "player") moveCamera(null, time);
    else {
      const rt = who(c.to, at);
      if (!rt || !rt.ev) return;
      moveCamera({ ev: rt.ev.id }, time);
    }
    if (c.wait !== false) await whileOnMap(at.services, cameraBusy);
  });

  registerCommand("hud", (c: any, { state }: InterpContext) => {
    state.hudHidden = c.show === false;
  });

  registerCommand("waitKey", async (_c: any, { services }: InterpContext) => {
    if (services.waitForOk) await services.waitForOk();
  });

  // Until somebody (or, with "all", everybody) has walked the route they are on.
  registerCommand("waitMove", async (c: any, at: InterpContext) => {
    const { interp, state, services } = at;
    const everybody = () => [state.player, ...(services.ctx.evRTs || [])];
    const busy = () => !interp.stale && (c.target === "all" ? everybody() : [who(c.target, at)]).some(walking);
    await whileOnMap(services, busy);
  });

  registerCommand("face", (c: any, at: InterpContext) => {
    const a = who(c.target, at), b = who(c.toward, at);
    if (!a || !b || a === b) return;
    const dx = b.x - a.x, dy = b.y - a.y;
    if (dx || dy) a.dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 2 : 1) : dy > 0 ? 0 : 3;
  });

  registerCommand("eventPlace", (c: any, at: InterpContext) => {
    const rt = who(c.eventId, at);
    if (!rt) return;
    if (num(c.swapId)) {
      const other = who(c.swapId, at);
      if (!other || other === rt) return;
      const { x, y } = rt;
      put(rt, other.x, other.y);
      put(other, x, y);
    } else {
      const v = (n: any) => (c.byVar ? num(at.state.vars[num(n)]) : num(n));
      put(rt, v(c.x), v(c.y));
    }
    if (c.dir != null) rt.dir = num(c.dir);
  });

  registerCommand("unerase", (c: any, at: InterpContext) => {
    const rt = who(c.eventId, at);
    if (!rt || !rt.erased) return;
    rt.erased = false;
    rt.pageIndex = -2; // look for its page afresh
    at.services.refreshAllPages();
  });
}
