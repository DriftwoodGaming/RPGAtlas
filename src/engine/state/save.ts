/* RPGAtlas — src/engine/state/save.ts
   Save/load, extracted verbatim from the js/engine.js monolith (Phase 1
   Stage B): per-game namespaced localStorage slots (with pre-rebrand
   fallback reads), the save/load slot menu, and applySave — which restores
   the game state, sanitizes equipment against the current database, clamps
   camera zoom, re-inits the player, and reloads the map. This is the
   behavior the Stage D SaveRepository interface will formalize.
   GPL-3.0-or-later (see LICENSE). */

/* eslint-disable @typescript-eslint/no-explicit-any */

import { say as phrase } from "../../shared/words.js";
import { clamp, esc, sysSe } from "../util.js";
import { showList } from "../ui-stack.js";
import { ctx } from "./engine-context.js";
import { G, addInv, sanitizeEquipment, param } from "./game-state.js";
import { defaultWorld } from "./default-world.js";
import { clearTickTimers } from "../../shared/sim/timers.js";
import { loadMap, initPlayer, syncFollowers } from "../scenes/map-runtime.js";
import { serializePresentation, restorePresentation } from "../scenes/presentation-runtime.js";
import { seedZonePresence } from "../scenes/zone-runtime.js";
import { playTime, playTimeText, setPlayTime } from "./play-time.js";
import { forgetUnused, restoreMade } from "./made-gear.js";
import { faceHtml, placeFaces } from "../scenes/menu-frame.js";
import { applyWindowTone } from "./window-tone.js";
import { browserSaveRepository as saves } from "../../platform/browser/save-repository.js";

export function slotInfo(slot: any): any {
  return saves.readSlot(slot);
}

// Autosave (post-1.1, MZ optAutosave): a dedicated slot the engine writes by
// itself after map transfers and won random battles. Slot 0 so the three
// manual slots keep their exact keys; it only appears in the Load list (a
// player can't overwrite it by hand), and only when the setting is on.
export const AUTOSAVE_SLOT = 0;

/** The slots the Load menu offers — the Autosave slot only when the project
 *  turns it on. The title screen's Continue gate reads the SAME list, so the
 *  two can't drift: a player whose only save is the autosave used to find
 *  Continue greyed out with no way back into their game. Must stay a function:
 *  ctx.proj is assigned at boot and swapped by the playtest bridge, so a
 *  captured array would freeze the wrong project's setting. */
export function loadSlots(): number[] {
  // The Autosave command fills the slot in games without automatic saving, too.
  return ctx.proj.system.autosave || slotInfo(AUTOSAVE_SLOT) ? [AUTOSAVE_SLOT, 1, 2, 3] : [1, 2, 3];
}

/** Write the autosave slot, silently. No-op unless system.autosave is on,
 *  saving isn't event-locked (M2·C Save Access), and a map is loaded. A full
 *  storage is swallowed — an autosave must never interrupt play. `byEvent`: the
 *  Autosave command, which saves because the author says so, here and now. */
export function autosaveNow(byEvent = false): void {
  if (!ctx.map || (!byEvent && (!ctx.proj.system.autosave || G.saveDisabled || ctx.map.noSaving))) return;
  saves.writeSlot(AUTOSAVE_SLOT, buildSavePayload());
}

export async function saveLoadMenu(mode: any): Promise<boolean> {
  // Save mode keeps the three manual slots — a player can't hand-overwrite
  // the autosave (see the AUTOSAVE_SLOT note above).
  const slots = mode === "load" ? loadSlots() : [1, 2, 3];
  const list = showList(
    slots.map((s) => {
      const info = slotInfo(s);
      const party = (info && info.data && info.data.party) || [];
      const played = info && info.data && info.data.playTime;
      return {
        html:
          '<span class="mn-main"><b>' + (s === AUTOSAVE_SLOT ? phrase("Autosave") : phrase("Slot {n}", { n: s })) + "</b><span>" +
          (info
            ? esc(info.mapName) + " · " + phrase("Lv {level}", { level: info.level }) + (played ? " · " + phrase("Played {playTimeText}", { playTimeText: playTimeText(played) }) : "") +
              "<br>" + new Date(info.ts).toLocaleString([], { dateStyle: "medium", timeStyle: "short" })
            : phrase("Empty")) +
          '</span></span><span class="save-faces">' + party.map(faceHtml).join("") + "</span>",
        disabled: mode === "load" && !info,
      };
    }),
    {
      title: mode === "save" ? phrase("Save Game") : phrase("Load Game"),
      className: "savewin",
    },
  );
  placeFaces(ctx.uiLayer.querySelector(".savewin"));
  const i = await list;
  if (i < 0) return false;
  const slot = slots[i];
  if (mode === "save") {
    const payload = buildSavePayload();
    if (!saves.writeSlot(slot, payload)) {
      await ctx.showMessage("", phrase("Could not save — storage is full or unavailable."));
      return false;
    }
    sysSe("save");
    await ctx.showMessage("", phrase("Game saved to slot {slot}.", { slot }));
    return false;
  } else {
    const info = slotInfo(slot);
    if (!info) return false;
    try {
      await applySave(info.data);
    } catch {
      await ctx.showMessage("", phrase("That save could not be loaded — it may be corrupted or reference content that no longer exists."));
      return false;
    }
    sysSe("save");
    return true;
  }
}
/** The full save payload (manual slots and the autosave write the same
 *  shape — extracted verbatim from the manual-save branch, post-1.1). */
function buildSavePayload(): any {
  forgetUnused();
  return {
    ts: Date.now(),
    mapName: ctx.map ? ctx.map.name : "",
    level: G.party[0] ? G.party[0].level : 1,
    data: {
      switches: G.switches,
      vars: G.vars,
      selfSw: G.selfSw,
      // Per-player switches (Beacon MP7·B). Old saves lack it → {} on load.
      pSwitches: G.pSwitches || {},
      // Spent "say once" dialogue topics. Old saves lack it → {} on load.
      topicsUsed: G.topicsUsed || {},
      quests: G.quests,
      party: G.party,
      ...(G.heroNames ? { heroNames: G.heroNames } : {}), // heroes renamed by the player or an event
      inv: G.inv,
      // Pieces with a prefix or suffix, and what the shops have of them.
      ...(G.made ? { made: G.made } : {}),
      ...(G.shopStock ? { shopStock: G.shopStock } : {}),
      gold: G.gold,
      wallet: G.wallet,
      // Action Combat: chosen quick slots, and the moves the player knows by now.
      quickSlots: G.quickSlots || null,
      fightKnown: G.fightKnown || null,
      steps: G.steps,
      playTime: playTime(),
      cameraZoom: ctx.cameraZoom,
      timeOfDay: G.timeOfDay,
      vehicles: G.vehicles,
      vehicle: G.vehicle,
      // Change Vehicle Image overrides (Project Compass M4·A, RM 323).
      vehicleImages: G.vehicleImages || null,
      // Streamed-audio channel state (Project Compass M4·B): the command-
      // owned BGS layer (245), the remembered BGM (243/244), and the
      // victory/defeat jingle overrides (133/139).
      bgs: G.bgs || null,
      savedBgm: G.savedBgm || null,
      jingles: G.jingles || null,
      ...(G.battleMusic ? { battleMusic: G.battleMusic } : {}),
      // Presentation layer (Project Compass M2·A): pictures, screen tint, timer.
      presentation: serializePresentation(),
      // System toggles (Project Compass M2·C): menu/save/encounter/formation
      // access, follower visibility, and the live window-colour override.
      sysFlags: {
        menuDisabled: !!G.menuDisabled,
        saveDisabled: !!G.saveDisabled,
        encounterDisabled: !!G.encounterDisabled,
        formationDisabled: !!G.formationDisabled,
        followersHidden: !!G.followersHidden,
        ...(G.hudHidden ? { hudHidden: true } : {}),
        windowTone: G.windowTone || null,
      },
      mapId: G.mapId,
      player: {
        x: G.player.x,
        y: G.player.y,
        dir: G.player.dir,
        transparent: !!G.player.transparent,
      },
    },
  };
}

async function applySave(d: any): Promise<void> {
  // Loading replaces the whole world, so every interpreter still running
  // against the OLD one has to stop (engine-context.ts runEpoch). Without this
  // the parallel guards cleared just below were the only thing holding those
  // runs' duplicates back — and the next tick started a second copy of every
  // parallel, permanently, once per load.
  ctx.runEpoch = (ctx.runEpoch || 0) + 1;
  ctx.pendingGameOver = null;
  ctx.commonParallels.clear();
  // Waits parked on the abandoned world's clock keep counting otherwise (the
  // tick pump runs before the scene gate) and resolve into the loaded game.
  clearTickTimers(defaultWorld);
  G.switches = d.switches || {};
  G.vars = d.vars || {};
  G.selfSw = d.selfSw || {};
  G.pSwitches = d.pSwitches || {}; // Beacon MP7·B (absent in old saves)
  G.topicsUsed = d.topicsUsed || {}; // say-once topics (absent in old saves)
  G.quests = d.quests || {};
  G.party = d.party || [];
  G.heroNames = d.heroNames || null;
  G.inv = d.inv || { item: {}, weapon: {}, armor: {} };
  restoreMade(d.made); // before the gear below is looked at
  G.shopStock = d.shopStock || null;
  G.party.forEach((a: any) => {
    // Gear that fits nowhere since the game was updated goes back in the bag.
    for (const loose of sanitizeEquipment(a)) addInv(loose.kind, loose.id, 1);
    a.hp = Math.min(a.hp, param(a, "mhp"));
    a.mp = Math.min(a.mp, param(a, "mmp"));
  });
  G.gold = d.gold || 0;
  G.wallet = d.wallet || {}; // old saves lack the wallet — all extras at zero
  G.quickSlots = d.quickSlots || null;
  G.fightKnown = d.fightKnown || null;
  G.steps = d.steps || 0;
  setPlayTime(d.playTime); // old saves lack it and start from zero
  // vehicles (Phase 5): old saves lack the fields — start parked at System
  G.vehicles = d.vehicles || {};
  G.vehicle = d.vehicle || null;
  G.vehicleImages = d.vehicleImages || null; // M4·A (absent in old saves)
  // M4·B audio channels (absent in old saves — all null = pre-M4·B behavior).
  G.bgs = d.bgs || null;
  G.savedBgm = d.savedBgm || null;
  G.jingles = d.jingles || null;
  G.battleMusic = d.battleMusic || null;
  ctx.cameraZoom = clamp(Number(d.cameraZoom) || 1, 0.25, 4);
  // Presentation layer (Project Compass M2·A): old saves lack the field →
  // restorePresentation(undefined) resets to a clean screen.
  restorePresentation(d.presentation);
  // System toggles (Project Compass M2·C): old saves lack sysFlags → all enabled,
  // no window override. Re-apply the saved window colour immediately.
  const sf = d.sysFlags || {};
  G.menuDisabled = !!sf.menuDisabled;
  G.saveDisabled = !!sf.saveDisabled;
  G.encounterDisabled = !!sf.encounterDisabled;
  G.formationDisabled = !!sf.formationDisabled;
  G.followersHidden = !!sf.followersHidden;
  G.hudHidden = !!sf.hudHidden;
  G.windowTone = sf.windowTone || null;
  applyWindowTone(G.windowTone);
  const p = d.player || {};
  initPlayer(p.x || 0, p.y || 0, p.dir);
  G.player.transparent = !!p.transparent;
  await loadMap(d.mapId);
  syncFollowers(true);
  seedZonePresence(ctx.map, G.player.x, G.player.y);
  // After loadMap: the saved clock wins over the map's on-entry pin (the
  // player was already on this map at that time). Old saves lack the field.
  if (d.timeOfDay != null) G.timeOfDay = clamp(Number(d.timeOfDay) || 0, 0, 24);
  ctx.scene = "map";
}
