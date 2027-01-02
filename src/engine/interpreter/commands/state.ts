/* RPGAtlas — src/engine/interpreter/commands/state.ts
   Game-state interpreter commands (Phase 1 Stage B), extracted verbatim from
   the monolith's Interp.exec switch: switch, selfsw, var, gold, item, party,
   heal, transparency, erase, and the quest* commands. Behavior unchanged.
   GPL-3.0-or-later (see LICENSE). */

/* eslint-disable @typescript-eslint/no-explicit-any */

import { say } from "../../../shared/words.js";
import { registerCommand, type InterpContext } from "../registry.js";
import { hourOf } from "../../../shared/day-clock.js";

/** Whole numbers only, as in RPG Maker. Nothing can be shared out among 0. */
function reckon(op: string, cur: number, v: number): number {
  switch (op) {
    case "add": return cur + v;
    case "sub": return cur - v;
    case "mul": return cur * v;
    case "div": return v ? Math.floor(cur / v) : cur;
    case "mod": return v ? cur % v : cur;
    default: return v;
  }
}

export function registerStateCommands(): void {
  registerCommand("switch", (c: any, { interp, state, services }: InterpContext) => {
    if (c.scope === "player") {
      // MP7·B per-player switch: stored on this event's ORIGIN player's own
      // namespace (`G.pSwitches[pid]`), so each player carries their own copy.
      // Solo ⇒ pid 0, one namespace; a world/event that never sets scope:"player"
      // never touches pSwitches, so existing projects are byte-identical.
      const pid = (interp.origin && interp.origin.playerId) || 0;
      const store = state.pSwitches || (state.pSwitches = {});
      (store[pid] || (store[pid] = {}))[c.id] = !!c.val;
    } else {
      state.switches[c.id] = !!c.val;
    }
    services.refreshAllPages();
    services.evaluateQuestFailures();
  });

  registerCommand("selfsw", (c: any, { interp, state, services }: InterpContext) => {
    // `eventId` is another event of this map (its door, its guard).
    const other = Number(c.eventId) || 0;
    state.selfSw[other ? interp.mapId + ":" + other + ":" + c.key : interp.selfKey(c.key)] = !!c.val;
    services.refreshAllPages();
  });

  registerCommand("var", (c: any, { state, services }: InterpContext) => {
    const cur = state.vars[c.id] || 0;
    let v = c.val;
    // The value of a Custom Value: a hero's, or the highest in the party.
    if (c.customId && services.customValue) {
      const who = state.party.filter((a: any) => !Number(c.customActor) || a.actorId === Number(c.customActor));
      const all = who.map((a: any) => services.customValue(a, c.customId)).map((x: any) => (x === true ? 1 : Number(x) || 0));
      v = all.length ? Math.max(...all) : 0;
    } else if (Number(c.valVarId) >= 1 && c.op !== "rnd") {
      v = Number(state.vars[c.valVarId]) || 0;
    } else if (c.op === "rnd") {
      // 0 is a real bound — only an ABSENT val2 means "no upper bound" (the
      // old `||` read "…to 0" as unset, so a −5…0 range always produced −5).
      // The pair is also normalized: a range typed high-to-low rolls the same
      // as low-to-high instead of asking rnd() for a negative count.
      const other = c.val2 == null ? c.val : c.val2;
      const lo = Math.min(c.val, other);
      const hi = Math.max(c.val, other);
      v = lo + services.rnd(hi - lo + 1);
    }
    state.vars[c.id] = reckon(c.op, cur, v);
    services.refreshAllPages();
    services.evaluateQuestFailures();
  });

  registerCommand("time", (c: any, { state, services }: InterpContext) => {
    state.timeOfDay = hourOf(c.hour);
    services.refreshAllPages();
  });

  registerCommand("questStart", (c: any, { services }: InterpContext) => {
    services.Quests.start(c.questId);
  });

  registerCommand("questAdvanceObj", (c: any, { services }: InterpContext) => {
    services.Quests.advanceObjective(c.questId, c.objIndex, c.amount);
    services.evaluateQuestFailures();
  });

  registerCommand("questSetObj", (c: any, { services }: InterpContext) => {
    services.Quests.setObjective(c.questId, c.objIndex, c.value);
    services.evaluateQuestFailures();
  });

  registerCommand("questComplete", async (c: any, { interp, state, services }: InterpContext) => {
    const res = services.Quests.complete(c.questId, {
      mapId: state.mapId,
      eventId: interp.evRT ? interp.evRT.ev.id : 0,
    });
    if (res && res.rewardText) {
      await services.showMessage("", say("You received {rewardText}!", { rewardText: res.rewardText }));
    }
  });

  registerCommand("questFail", (c: any, { services }: InterpContext) => {
    services.Quests.fail(c.questId);
  });

  registerCommand("gold", (c: any, { state, services }: InterpContext) => {
    // valVarId ≥ 1 reads the amount from that game variable at run time
    // (unset/non-numeric variables read 0); absent/0 = the constant `val`.
    const amount =
      Number(c.valVarId) >= 1 ? Number(state.vars[c.valVarId]) || 0 : c.val;
    const delta = c.op === "sub" ? -amount : amount;
    const cid = Number(c.currencyId) || 0;
    // Currency ids ≥ 2 change a wallet balance; anything else is the exact
    // pre-wallet classic-gold path (see game-state.ts currency helpers).
    if (cid > 1) {
      state.wallet = state.wallet || {};
      state.wallet[cid] = services.clamp((state.wallet[cid] || 0) + delta, 0, 9999999);
      return;
    }
    state.gold = services.clamp(state.gold + delta, 0, 9999999);
  });

  registerCommand("item", (c: any, { interp, state, services }: InterpContext) => {
    // valVarId ≥ 1 reads the amount from that game variable at run time
    // (unset/non-numeric variables read 0); absent/0 = the constant `val`.
    const amount =
      Number(c.valVarId) >= 1 ? Number(state.vars[c.valVarId]) || 0 : c.val;
    const kind = c.kind || "item";
    if (c.op !== "sub" && amount > 0 && services.giveInv) {
      // Remembered for this event: "You found \weapon[1]!" then names the piece it was.
      const got: number[] = services.giveInv(kind, c.id, amount, c.parts);
      // Friends in a room don't have the piece, so for them it keeps its plain name.
      if (!services.mpOnline()) (interp.given = interp.given || {})[kind + c.id] = got.some((id) => id !== c.id) ? got : null;
    } else if (c.op === "sub" && amount > 0 && services.takeInv) services.takeInv(kind, c.id, amount);
    else services.addInv(kind, c.id, c.op === "sub" ? -amount : amount);
  });

  registerCommand("party", (c: any, { state, services }: InterpContext) => {
    if (c.op === "add") {
      if (
        !state.party.find((a: any) => a.actorId === c.actorId) &&
        state.party.length < 4
      ) {
        const a = services.makeActor(c.actorId);
        if (a && state.heroNames && state.heroNames[c.actorId]) a.name = state.heroNames[c.actorId];
        if (a) state.party.push(a);
      }
    } else {
      state.party = state.party.filter((a: any) => a.actorId !== c.actorId);
      if (!state.party.length)
        state.party.push(
          services.makeActor(
            services.getProj().system.party[0] || services.getProj().actors[0].id,
          ),
        );
    }
  });

  registerCommand("heal", (c: any, { state, services }: InterpContext) => {
    for (const a of state.party) {
      if (Number(c.actorId) && a.actorId !== Number(c.actorId)) continue;
      if (c.full) {
        a.hp = services.param(a, "mhp");
        a.mp = services.param(a, "mmp");
        a.states = [];
      } else {
        a.hp = services.clamp(a.hp + (c.hp || 0), 1, services.param(a, "mhp"));
        a.mp = services.clamp(a.mp + (c.mp || 0), 0, services.param(a, "mmp"));
      }
    }
  });

  registerCommand("transparency", (c: any, { state }: InterpContext) => {
    if (state.player) state.player.transparent = !!c.val;
  });

  registerCommand("erase", (c: any, { interp, services }: InterpContext) => {
    const rt = Number(c.eventId) ? services.eventRuntimeById && services.eventRuntimeById(c.eventId) : interp.evRT;
    if (rt) rt.erased = true;
  });
}
