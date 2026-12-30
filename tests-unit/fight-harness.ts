/* RPGAtlas — tests-unit/fight-harness.ts
   Fights a whole battle on the headless battle engine, with a simple player giving
   the orders. GPL-3.0-or-later (see LICENSE). */
/* eslint-disable @typescript-eslint/no-explicit-any */

import { Zone, type ZoneOutbox } from "../server/src/core/zone";
import { createZoneEventRuntime, engineDefaultWorld } from "../server/src/node/engine-zone";
import { DEFAULT_WORLD_LIMITS } from "../server/src/core/config";
import { decodeServerMessage } from "../src/shared/net/protocol";

const MOST_ROUNDS = 60;
const soon = () => new Promise((r) => setImmediate(r));

/** `p` with one small map, and the fight on it. */
function arena(p: any, troopId: number): any {
  const w = 12, h = 12;
  p.maps = [{ id: 1, width: w, height: h, layers: { ground: new Array(w * h).fill(1) }, events: [{
    id: 1, name: "fight", x: 5, y: 5, pages: [{
      trigger: "action", moveType: "fixed", priority: "same", through: false, dir: 0, cond: {}, commands: [{ t: "battle", troopId, lose: true }],
    }],
  }] }];
  p.system = { ...p.system, startMapId: 1, startX: 5, startY: 4 };
  p.commonEvents = []; p.assets = { tiles: {} }; p.autotiles = [];
  return p;
}
function reset(): void {
  const w = engineDefaultWorld as any;
  Object.assign(w.g, { switches: {}, vars: {}, selfSw: {}, pSwitches: {}, timeOfDay: 12, mapId: 0, player: null, quests: {} });
  w.blocking.clear(); w.tickTimers = []; w.roster.players.clear(); w.parallels.clear(); w.commonParallels.clear();
  w.tick = 0; w.evRTs = []; w.map = null; w.directives.pending.clear(); w.directives.nextId = 1; w.directives.dropped = 0;
  w.party.parties.clear(); w.party.byPid.clear(); w.party.invites.clear(); w.party.dirty = false; w.party.nextId = 1;
  w.coopBattle.active = null; w.coopBattle.outbox = []; w.coopBattle.nextId = 1;
}

/** Sensible, not clever: heal whoever is badly hurt, use the strongest spell there is
 *  MP for (that the enemy has no resistance to) every other turn, otherwise hit the first enemy standing. */
export function orders(p: any, d: any): any {
  const on = d.enemies.find((e: any) => e.alive) || d.enemies[0], many = d.enemies.filter((e: any) => e.alive).length > 1;
  const hurt = d.yours.filter((a: any) => a.hp < a.mhp * 0.5).sort((a: any, b: any) => a.hp / a.mhp - b.hp / b.mhp);
  const foe = p.enemies.find((e: any) => on.name === e.name || on.name.startsWith(e.name + " ")); // "Imp A"
  const resists = (s: any) => ((foe && foe.traits) || []).some((t: any) => t.type === "element" && (t.key === "absorb:" + s.element || (t.key === s.element && Number(t.value) < 100)));
  return { kind: "battleCmd", cmds: d.yours.map((a: any) => {
    const can = a.skills.filter((s: any) => s.usable).map((s: any) => p.skills.find((x: any) => x.id === s.id));
    const heal = can.find((s: any) => s.type === "heal" && s.power >= 26 && !s.revive);
    if (heal && hurt.length) return { type: "skill", id: heal.id, ally: hurt[0].idx };
    const spell = can.filter((s: any) => s.type === "magic" && (many || s.scope === "enemy") && !resists(s)).sort((x: any, y: any) => y.power - x.power)[0];
    if (spell && (a.mp > a.mmp * 0.3 || d.round % 2)) return { type: "skill", id: spell.id, enemy: on.i };
    return { type: "attack", enemy: on.i };
  }) };
}

export interface FightResult { result: string; rounds: number; left: number; log: string[] }
export async function fight(from: any, troopId: number, level: number, seed: number, ask: (p: any, d: any) => any = orders): Promise<FightResult> {
  reset();
  const project = arena(from, troopId), sent: any[] = [], log: string[] = [];
  const take = (frame: string) => { const m = decodeServerMessage(frame); if (m.ok) sent.push(m.msg); };
  const outbox: ZoneOutbox = { send: (_p, f) => take(f), sendMany: (_p, f) => take(f), transferOut() {}, sharedSet() {}, recordPatch() {} };
  const zone = new Zone(1, project, outbox, { limits: DEFAULT_WORLD_LIMITS, seed, world: engineDefaultWorld, runtimeFactory: createZoneEventRuntime });
  // Better gear with the levels, as in a real game.
  const tier = (low: number, mid: number, high: number) => (level < 5 ? low : level < 10 ? mid : high);
  const party = project.actors.slice(0, 4).map((a: any, i: number) => ({
    actorId: a.id, level, hp: 99999, mp: 99999, row: i === 1 || i === 2 ? "back" : "front",
    weaponId: i === 1 || i === 2 ? tier(3, 4, 4) : tier(1, 2, 108), armorId: i === 1 || i === 2 ? tier(3, 4, 4) : tier(1, 2, 7),
  }));
  let rounds = 0;
  try {
    zone.admit(1, "Tester", "", 5, 6, 3, false); // below the event, facing it
    zone.frame(1, { t: "input", seq: 1, intent: { k: "act" } } as any);
    for (let i = 0; i < 4000; i++) {
      zone.tick();
      await soon();
      for (const m of sent.splice(0)) {
        if (m.t === "delta" && m.changes) for (const e of m.changes.battle || []) if (e.ev === "log") log.push(e.text);
        const end = m.t === "delta" && m.changes && (m.changes.battle || []).find((e: any) => e.ev === "end");
        if (end) return { result: end.result, rounds, left: end.battlers.reduce((s: number, b: any) => s + b.hp, 0), log };
        if (m.t !== "directive") continue;
        const d = m.directive;
        if (d.kind === "battleJoin") zone.frame(1, { t: "reply", id: m.id, value: { kind: "battleJoin", party } } as any);
        if (d.kind !== "battleCmd") continue;
        if (++rounds > MOST_ROUNDS) return { result: "endless", rounds, left: 0, log };
        zone.frame(1, { t: "reply", id: m.id, value: ask(project, d) } as any);
      }
    }
    return { result: "stuck", rounds, left: 0, log };
  } finally { zone.stop(); }
}
