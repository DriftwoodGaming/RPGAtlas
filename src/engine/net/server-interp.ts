/* RPGAtlas — src/engine/net/server-interp.ts
   The event interpreter as a SERVER runs it: the same Interp, with one broken
   command contained instead of fatal.

   In a browser an event command that throws ends that event and leaves a
   console error. On a Beacon host the same throw surfaced as an unhandled
   rejection, which ends the worker thread and with it the whole room. So here
   a throwing command is logged and skipped and the event carries on, which is
   what the shared `script` and plugin commands already do with their errors.

   This is a subclass so interp.ts — which single-player runs — is untouched.
   GPL-3.0-or-later (see LICENSE). */

/* eslint-disable @typescript-eslint/no-explicit-any */

// FIRST import — idempotent headless window shim (see zone-event-runtime.ts).
import "./headless-env.js";

import { Interp } from "../interpreter/interp.js";

/** A run with this many broken commands stops. Without a limit, a loop whose
 *  way out is the broken command would hold its player for good. */
export const MAX_RUN_FAILURES = 25;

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

  /** Too many failures reads as "this run is over", the signal runList, loops
   *  and dialogues already unwind on — so giving up never throws either. */
  override get stale(): boolean {
    return this.failures >= MAX_RUN_FAILURES || super.stale;
  }

  override async exec(c: any): Promise<void> {
    try {
      await super.exec(c);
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
