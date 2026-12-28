/* RPGAtlas — src/engine/billboards.ts
   How a character on the map is shown in the HD-2D view (shared/billboard.ts):
   by the choice on its event page, or else by the game's own.
   Copyright (C) 2026 RPGAtlas contributors — GPL-3.0-or-later (see LICENSE). */
/* eslint-disable @typescript-eslint/no-explicit-any */

import { characterBillboard, playerBillboard } from "../shared/billboard.js";
import { ctx } from "./state/engine-context.js";
import type { Billboard } from "../shared/schema.js";

/** `who` is the player, a friend behind them, another player online, an event
 *  or a vehicle. A bare spot, which has no page, counts as the player's. */
export function billboardOf(who: any): Billboard {
  const system = ctx.proj && ctx.proj.system;
  if (who.billboard) return who.billboard; // worked out before (the numbers over a hit)
  return who.page || who.ev || who.vehicleId ? characterBillboard(system, who.page) : playerBillboard(system);
}
