/* RPGAtlas — src/engine/net/server-interp.ts
   The event interpreter as a SERVER runs it: the same Interp, with three
   differences.

   1. A broken command is contained instead of fatal. In a browser an event command that throws ends that event and leaves a
   console error. On a Beacon host the same throw surfaced as an unhandled
   rejection, which ends the worker thread and with it the whole room. So here
   a throwing command is logged and skipped and the event carries on, which is
   what the shared `script` and plugin commands already do with their errors.

   2. Timed screen effects keep their own time. In a browser the renderer counts
   a shake, tint or picture move down and the command polls it. A server renders
   nothing, so that count never moved and the event held its player for good.
   Here the effect starts as usual and the run then waits out the authored
   length on a timer of its own, so effects that overlap can't change each
   other's length.

   3. A run outlives its player only briefly. When the player disconnects or is
   transferred away, the rest of the event still applies to the shared world,
   but nobody is watching, so its waits end at once.

   This is a subclass so interp.ts — which single-player runs — is untouched.
   GPL-3.0-or-later (see LICENSE). */

/* eslint-disable @typescript-eslint/no-explicit-any */

// FIRST import — idempotent headless window shim (see zone-event-runtime.ts).
import "./headless-env.js";

import { RA } from "../../shared/deps.js";
import { animDurationTicks } from "../../shared/anim-player.js";
import { playTicks } from "../../shared/picture-play.js";
import { defaultWorld } from "../state/default-world.js";
import { ctx } from "../state/engine-context.js";
import { Interp } from "../interpreter/interp.js";

/** A run with this many broken commands stops. Without a limit, a loop whose
 *  way out is the broken command would hold its player for good. */
export const MAX_RUN_FAILURES = 25;

/** Commands a run may still execute after its player has gone. Finite events
 *  never reach it; an event that loops until its player does something would
 *  otherwise loop forever, and block every other event on the map. */
const MAX_ABSENT_COMMANDS = 1000;

const frames = (c: any): number => Math.max(0, Math.floor(Number(c.frames) || 0));

/** How many ticks a command holds its event for, by command type (0 = it does
 *  not wait). Called right after the command has started its effect, so shake,
 *  flash and scroll lengths are read from what the shared handler just set
 *  rather than worked out a second time here. */
const HOLD_TICKS: Record<string, (c: any) => number> = {
  shake: (c) => (c.wait ? ctx.shakeDuration : 0),
  flash: (c) => (c.wait ? ctx.flashDuration : 0),
  tint: (c) => (c.wait ? frames(c) : 0),
  movePic: (c) => (c.wait ? frames(c) : 0),
  tintPic: (c) => (c.wait ? frames(c) : 0),
  scrollMap: (c) => (c.wait !== false ? (defaultWorld.scrollTween as any).total : 0),
  balloon: (c) => (c.wait ? 64 : 0),
  openEvent: (c) => (c.wait !== false ? playTicks(c.ticks) : 0),
  cameraZoom: frames,
  fadeOut: (c) => (c.wait !== false ? (defaultWorld.fadeTween ? defaultWorld.fadeTween.total : 0) : 0),
  fadeIn: (c) => (c.wait !== false ? (defaultWorld.fadeTween ? defaultWorld.fadeTween.total : 0) : 0),
  bars: (c) => (c.wait && defaultWorld.barsTween ? defaultWorld.barsTween.total : 0),
  banner: (c) => (c.wait ? Math.max(30, c.frames == null ? 180 : frames(c)) : 0),
  camera: (c) => (c.wait !== false && defaultWorld.look ? defaultWorld.look.total : 0),
  // In a battle ("enemy") the server resolves each round at once and the client
  // paces it, so there is nothing to wait for.
  playAnim(c) {
    if (c.wait === false || c.target === "enemy") return 0;
    const anim = RA.byId((ctx.proj && ctx.proj.animations) || [], Number(c.animationId) || 0);
    return anim ? animDurationTicks(anim) : 0;
  },
};

/** Each distinct problem is logged once: a broken autorun or parallel event
 *  fails many times a second and would bury the host's log. */
const MAX_LOGGED = 200;
const logged = new Set<string>();

export function reportEventError(where: string, err: unknown): void {
  const key = where + "|" + String(err);
  if (logged.has(key) || logged.size >= MAX_LOGGED) return;
  logged.add(key);
  console.error("Event error (" + where + "):", err);
}

export class ServerInterp extends Interp {
  private failures = 0;
  private absentCommands = 0;
  /** The player this run started for, or undefined for a world run. Compared by
   *  identity, so someone who leaves and rejoins is not mistaken for them. */
  private readonly actor = this.actorNow();

  private actorNow(): unknown {
    const pid = this.origin.playerId;
    return pid == null ? undefined : defaultWorld.roster.players.get(pid);
  }
  private get playerGone(): boolean {
    return this.actor !== this.actorNow();
  }

  /** Too many failures reads as "this run is over", the signal runList, loops
   *  and dialogues already unwind on — so giving up never throws either. */
  override get stale(): boolean {
    return (
      this.failures >= MAX_RUN_FAILURES ||
      this.absentCommands >= MAX_ABSENT_COMMANDS ||
      super.stale
    );
  }

  /** Hold this run for `ticks` world ticks, or until it has no reason to wait:
   *  its room closed or its player left. */
  private hold(ticks: number): Promise<void> {
    const over = () => this.stale || this.playerGone;
    if (ticks <= 0 || over()) return Promise.resolve();
    return new Promise((resolve) => {
      // One timer for the whole length: a host that is catching up runs several
      // ticks in a row, which a tick-by-tick `await` would count as one.
      const timer = { left: ticks, total: ticks, resolve, step: () => { if (over()) timer.left = 0; } };
      defaultWorld.tickTimers.push(timer);
    });
  }

  override async exec(c: any): Promise<void> {
    if (this.playerGone) this.absentCommands++;
    try {
      const holdTicks = c && Object.hasOwn(HOLD_TICKS, c.t) ? HOLD_TICKS[c.t] : null;
      if (holdTicks) {
        // Start the effect without its own wait, then do the waiting here. The
        // handler runs before the first await, so nothing gets in between.
        const started = super.exec(c.t === "cameraZoom" ? { ...c, frames: 0 } : { ...c, wait: false });
        const ticks = holdTicks(c);
        await started;
        await this.hold(ticks);
      } else if (c && c.t === "wait") {
        await this.hold(Math.max(1, (c.frames || 30) | 0));
      } else {
        await super.exec(c);
      }
    } catch (e) {
      this.failures++;
      const ev = this.evRT && this.evRT.ev;
      const common = this.commonStack[this.commonStack.length - 1];
      reportEventError(
        "map " + this.mapId +
          (ev ? ", event " + ev.id : "") +
          (common != null ? ", common event " + common : "") +
          ', command "' + (c && c.t) + '"',
        e,
      );
    }
  }
}
