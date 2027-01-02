/* RPGAtlas — src/engine/interpreter/commands/system.ts
   Map-system interpreter commands (Project Compass M2·C): the access toggles
   RM offers (Change Menu/Save/Encounter/Formation Access — 134/135/136/137),
   Change Player Followers (216), Change Window Color (138), and Get Location
   Info (285). The access flags + window-tone override live on the live game
   state so they round-trip through saves; the map-reading (region/event/tile)
   is delegated to the map runtime through the service surface so this module
   stays DOM-free. GPL-3.0-or-later (see LICENSE). */

/* eslint-disable @typescript-eslint/no-explicit-any */

import { registerCommand, type InterpContext } from "../registry.js";
import { defaultWorld } from "../../state/default-world.js";

const num = (v: any): number => (typeof v === "number" ? v : Number(v) || 0);

/** What Get Game Data reads. Somebody who isn't there counts as 0. */
function gameData(c: any, { interp, state, services }: InterpContext): any {
  const event = () => (num(c.eventId) ? services.eventRuntimeById(c.eventId) : interp.evRT) || { x: 0, y: 0, dir: 0 };
  const player = state.player || { x: 0, y: 0, dir: 0 };
  switch (c.what) {
    case "gold": return num(c.currencyId) > 1 ? (state.wallet || {})[c.currencyId] : state.gold;
    case "item": return services.ownedCount(c.kind || "item", num(c.id));
    case "hero": {
      const a = state.party.find((m: any) => m.actorId === num(c.actorId));
      if (!a) return 0;
      const own: any = { level: a.level, exp: a.exp, hp: a.hp, mp: a.mp, tp: a.tp };
      return c.stat in own ? own[c.stat] : services.param(a, c.stat);
    }
    case "partySize": return state.party.length;
    case "steps": return state.steps;
    case "playTime": return services.playTime ? services.playTime() : 0;
    case "timer": return Math.ceil(num(defaultWorld.timer.frames) / 60);
    case "hour": return state.timeOfDay;
    case "mapId": return state.mapId;
    case "playerX": return player.x;
    case "playerY": return player.y;
    case "playerDir": return player.dir;
    case "eventX": return event().x;
    case "eventY": return event().y;
    default: return 0;
  }
}

export function registerSystemCommands(): void {
  // ---- 134/135/136/137 Change Menu/Save/Encounter/Formation Access ----
  registerCommand("access", (c: any, { state }: InterpContext) => {
    const disabled = c.enabled === false;
    if (c.kind === "menu") state.menuDisabled = disabled;
    else if (c.kind === "save") state.saveDisabled = disabled;
    else if (c.kind === "encounter") state.encounterDisabled = disabled;
    else if (c.kind === "formation") state.formationDisabled = disabled;
  });

  // ---- 216 Change Player Followers (show / hide) ----
  registerCommand("followers", (c: any, { state }: InterpContext) => {
    // Visibility is a render-time check (render-glue); the trail keeps gathering.
    state.followersHidden = c.show === false;
  });

  // ---- 138 Change Window Color ----
  registerCommand("windowTone", (c: any, { state, services }: InterpContext) => {
    const tone = Array.isArray(c.tone) ? [num(c.tone[0]), num(c.tone[1]), num(c.tone[2])] : null;
    state.windowTone = tone;
    if (services.applyWindowTone) services.applyWindowTone(tone);
  });

  // ---- Get Game Data: one number of the game, into a variable ----
  registerCommand("getData", (c: any, at: InterpContext) => {
    if (!num(c.varId)) return;
    at.state.vars[c.varId] = Math.floor(num(gameData(c, at)));
    at.services.refreshAllPages();
    at.services.evaluateQuestFailures();
  });

  // ---- 351 Open Menu, Open Load Screen, Autosave ----
  registerCommand("openMenu", async (_c: any, { services }: InterpContext) => {
    if (services.openMenu && services.ctx.scene === "map") await services.openMenu(true);
  });
  registerCommand("openLoad", async (_c: any, { services }: InterpContext) => {
    if (services.ctx.scene === "map") await services.saveLoadMenu("load");
  });
  registerCommand("autosave", (_c: any, { services }: InterpContext) => {
    if (services.ctx.scene === "map") services.autosaveNow(true);
  });

  // ---- 285 Get Location Info ----
  registerCommand("getLocationInfo", (c: any, { state, services }: InterpContext) => {
    if (c.varId == null) return;
    const value = services.locationInfo
      ? services.locationInfo(num(c.x), num(c.y), c.infoType)
      : 0;
    state.vars[c.varId] = value;
    if (services.refreshAllPages) services.refreshAllPages();
  });
}
