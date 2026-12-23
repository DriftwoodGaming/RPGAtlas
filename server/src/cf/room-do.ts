/* RPGAtlas — server/src/cf/room-do.ts
   Project Beacon MP5·B: the Cloudflare Durable Object target — ONE room/world
   per DO (roadmap MP5·B). The DO owns a single-room BeaconServer (the SAME core
   the Node target runs, config.fixedRoomCode) and accepts WebSockets via the
   hibernation API (`state.acceptWebSocket`), so an idle room costs no wall-clock
   compute. While players are connected the isolate stays warm and a setInterval
   drives the 60 Hz authoritative tick; when the room empties it hibernates and a
   storage alarm sweeps it for expiry.

   Engine rooms (docs/cf-room-battles-design.md): each room runs the full engine
   — start-map events, parties, shared battles — like a Node room does. Several
   DOs can share one isolate and its module globals, so every room gets its own
   COPY of the engine (core/isolated-room.ts); nothing room-specific may live at
   module scope in this file. ENGINE_ROOMS="off" returns to walk/chat rooms.

   Restarts: a room lives in memory only (a battle is a suspended async call, so
   it cannot be saved). Ticking keeps a room with players from hibernating, but
   Cloudflare may still restart the object. A socket that outlives its room is
   told "room closed" so its player can rejoin, never left frozen.
   GPL-3.0-or-later (see LICENSE). */

import { BeaconServer } from "../core/server.js";
import type { ServerConnection } from "../core/connection.js";
import { DEFAULT_LIMITS } from "../core/config.js";
import { countScripts, isolatedRoomFactory } from "../core/isolated-room.js";
import { instantiateRoomEngine } from "./generated/room-engine.js";
import { encodeMessage } from "../../../src/shared/net/protocol.js";
import { isCanonicalRoomCode } from "../../../src/shared/net/room-code.js";

/** The Worker env bindings this DO needs. The game project JSON lives in a KV
 *  namespace (`GAME`, key `project`) — too large for a plaintext var — and is
 *  loaded once per isolate. */
export interface Env {
  BEACON_ROOM: DurableObjectNamespace;
  GAME: KVNamespace;
  /** "off" ⇒ walk/chat rooms without events or battles (the Node server's
   *  --no-engine-rooms). Anything else, or unset ⇒ engine rooms. */
  ENGINE_ROOMS?: string;
}

const TICK_MS = 1000 / 60;
const SWEEP_ALARM_MS = 1000;
let connSeq = 0;

/** Wrap a hibernatable WebSocket as a ServerConnection. The message/close
 *  handlers live only in this object's memory (see webSocketMessage below). */
function wrapWebSocket(ws: WebSocket, source: string): ServerConnection & { deliver(t: string): void; fireClose(): void } {
  let open = true;
  let onMsg: ((t: string) => void) | null = null;
  let onCls: (() => void) | null = null;
  return {
    id: ++connSeq,
    source,
    get isOpen() { return open; },
    send(text: string): void { if (open) try { ws.send(text); } catch { open = false; } },
    close(): void { if (open) { open = false; try { ws.close(); } catch { /* */ } } },
    onMessage(h: (t: string) => void): void { onMsg = h; },
    onClose(h: () => void): void { onCls = h; },
    deliver(t: string): void { onMsg?.(t); },
    fireClose(): void { open = false; onCls?.(); },
  };
}

export class BeaconRoomDO {
  private readonly state: DurableObjectState;
  private readonly env: Env;
  private server: BeaconServer | null = null;
  private building: Promise<BeaconServer> | null = null;
  private readonly conns = new Map<WebSocket, ReturnType<typeof wrapWebSocket>>();
  private tickTimer: ReturnType<typeof setInterval> | null = null;
  private last = 0;
  private acc = 0;

  constructor(state: DurableObjectState, env: Env) {
    this.state = state;
    this.env = env;
  }

  /** Build (once) the single-room server this DO hosts, loading the game project
   *  from KV. Cached for this object's lifetime; players who connect while it is
   *  still loading await the same build, so they land in the same room. */
  private getServer(code: string): Promise<BeaconServer> {
    if (this.server) return Promise.resolve(this.server);
    if (!this.building) {
      this.building = this.buildServer(code).finally(() => { this.building = null; });
    }
    return this.building;
  }

  private async buildServer(code: string): Promise<BeaconServer> {
    const projectJson = await this.env.GAME.get("project");
    if (!projectJson) throw new Error("beacon: GAME KV has no 'project' key");
    const project: unknown = JSON.parse(projectJson);
    const engine = this.env.ENGINE_ROOMS !== "off";
    const server = new BeaconServer({
      project,
      fixedRoomCode: code,
      roomSimFactory: engine
        ? isolatedRoomFactory(instantiateRoomEngine, { limits: DEFAULT_LIMITS })
        : undefined,
    });
    server.ensureRoom(code);
    const scripts = engine ? countScripts(project) : 0;
    if (scripts > 0) {
      console.warn(
        `beacon: this game uses ${scripts} Script command(s)/condition(s) that Cloudflare does not allow. ` +
        "Script commands are skipped and Script conditions count as not met.",
      );
    }
    this.server = server;
    return server;
  }

  /** Drift-compensated 60 Hz (the world-do.ts pattern): advance by the wall time
   *  that passed, capped so a stall can't spiral. Stops when no sockets remain. */
  private startTicking(): void {
    if (this.tickTimer) return;
    this.last = Date.now();
    this.acc = 0;
    this.tickTimer = setInterval(() => {
      const now = Date.now();
      this.acc += now - this.last;
      this.last = now;
      let n = Math.floor(this.acc / TICK_MS);
      if (n > 30) { this.acc = 0; n = 30; } else { this.acc -= n * TICK_MS; }
      try {
        while (n-- > 0) this.server?.tickRooms();
      } catch (e) {
        // One bad event must not stop the room, or skip the stop check below
        // (which would keep an empty room running, and billed).
        console.error("beacon: room tick failed", e);
      }
      if (this.state.getWebSockets().length === 0) this.stopTicking();
    }, 8);
  }

  private stopTicking(): void {
    if (this.tickTimer) { clearInterval(this.tickTimer); this.tickTimer = null; }
  }

  /** Worker → DO: the WebSocket upgrade for one room. `?code=` is this room's
   *  code (the Worker minted it for a create, or forwarded the join code). */
  async fetch(req: Request): Promise<Response> {
    const url = new URL(req.url);
    const code = url.searchParams.get("code") || "";
    if (!isCanonicalRoomCode(code)) return new Response("bad room code", { status: 400 });
    if (req.headers.get("Upgrade") !== "websocket") {
      const srv = await this.getServer(code);
      return new Response(JSON.stringify(srv.stats()), { headers: { "content-type": "application/json" } });
    }
    const srv = await this.getServer(code);
    const pair = new WebSocketPair();
    const client = pair[0];
    const server = pair[1];
    // Hibernatable accept — the DO can be evicted between messages.
    this.state.acceptWebSocket(server);
    const conn = wrapWebSocket(server, req.headers.get("CF-Connecting-IP") || "cf");
    this.conns.set(server, conn);
    srv.accept(conn);
    this.startTicking();
    void this.state.storage.setAlarm(Date.now() + SWEEP_ALARM_MS);
    return new Response(null, { status: 101, webSocket: client });
  }

  /** Hibernation handler: one inbound frame. A socket this object does not know
   *  belonged to a room lost in a restart. Its client believes it is still in
   *  that room and will not handshake again, so close it with the kick the client
   *  already explains ("The room was closed."); the player can rejoin. */
  async webSocketMessage(ws: WebSocket, message: string | ArrayBuffer): Promise<void> {
    const conn = this.conns.get(ws);
    if (!conn) {
      try {
        ws.send(encodeMessage({ t: "kick", code: "room-closed" }));
        ws.close(1012, "room restarted");
      } catch { /* already gone */ }
      return;
    }
    conn.deliver(typeof message === "string" ? message : "");
  }

  async webSocketClose(ws: WebSocket): Promise<void> {
    const conn = this.conns.get(ws);
    if (conn) { conn.fireClose(); this.conns.delete(ws); }
    if (this.state.getWebSockets().length === 0) this.stopTicking();
  }

  async webSocketError(ws: WebSocket): Promise<void> {
    await this.webSocketClose(ws);
  }

  /** Periodic sweep (expiry/idle) via the storage alarm — runs even when the
   *  isolate would otherwise sleep. Re-arms while the room still has state. */
  async alarm(): Promise<void> {
    this.server?.sweep();
    const live = this.state.getWebSockets().length > 0;
    if (live || (this.server && this.server.roomCount > 0)) {
      void this.state.storage.setAlarm(Date.now() + SWEEP_ALARM_MS);
    }
  }
}
