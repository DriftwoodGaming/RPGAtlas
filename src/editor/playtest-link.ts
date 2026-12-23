/* RPGAtlas — src/editor/playtest-link.ts
   The editor's end of the line to a running playtest: post a request on the
   BroadcastChannel, get the matching reply. Used by the Console commands and
   the Playtest Inspector; src/engine/playtest-bridge.ts answers.
   Copyright (C) 2026 RPGAtlas contributors — GPL-3.0-or-later (see LICENSE). */
/* eslint-disable @typescript-eslint/no-explicit-any */

// Mirrors src/engine/playtest-bridge.ts — keep in sync.
const PLAYTEST_CHANNEL = "rpgatlas_playtest_bridge";

const NOT_RUNNING =
  "No running playtest answered. Start one with “playtest” (F5), then try again.";

export interface PlaytestReply { ok: boolean; text: string; data?: any; }

let channel: BroadcastChannel | null = null;
const pending = new Map<string, (v: PlaytestReply) => void>();
let seq = 1;

/** Rejects when no playtest answers in time. */
export function sendToPlaytest(msg: Record<string, unknown>, timeoutMs = 700): Promise<PlaytestReply> {
  if (typeof BroadcastChannel === "undefined")
    return Promise.reject(new Error("This browser cannot talk to the playtest window."));
  if (!channel) {
    channel = new BroadcastChannel(PLAYTEST_CHANNEL);
    channel.onmessage = (ev: MessageEvent) => {
      const d = ev.data;
      if (!d || !d.re) return;
      const resolve = pending.get(d.re);
      if (resolve) { pending.delete(d.re); resolve({ ok: !!d.ok, text: String(d.text || ""), data: d.data }); }
    };
  }
  // `rid` correlates request and reply — kept apart from domain fields like a
  // switch/item `id` so the payload can never clobber it.
  const rid = "c" + seq++ + "_" + Date.now();
  return new Promise((resolve, reject) => {
    pending.set(rid, resolve);
    setTimeout(() => {
      if (pending.delete(rid)) reject(new Error(NOT_RUNNING));
    }, timeoutMs);
    channel!.postMessage({ rid, ...msg });
  });
}
