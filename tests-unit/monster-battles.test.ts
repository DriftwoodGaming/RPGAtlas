/* RPGAtlas — tests-unit/monster-battles.test.ts
   Every built-in troop, fought to the end by the starting heroes on the headless
   battle engine (which shares its enemy turns with the game's own battle scene), at
   the level shared/fair-level.ts calls fair. It proves that no skill, trait or action
   of the built-in monsters breaks a battle or makes one go on forever, and that the
   guide the editor shows is about right. SHOW=1 prints a table, SHOW=levels the level at which each is
   really won 8 times out of 10.
   GPL-3.0-or-later (see LICENSE). */
/* eslint-disable @typescript-eslint/no-explicit-any */

import { afterAll, describe, expect, it } from "vitest";
import { fairLevel } from "../src/shared/fair-level";
import { fight } from "./fight-harness";
import { stockProject } from "./stock-project";

describe("the built-in troops in battle", () => {
  const stock = stockProject(), table: string[] = [];
  const byId = (id: number) => stock.enemies.find((e: any) => e.id === id);
  let wins = 0, fights = 0;
  const TRIES = Number(process.env.TRIES) || 3;
  afterAll(() => { if (process.env.SHOW) console.log(table.join("\n")); });
  for (const troop of stock.troops) {
    it(troop.name, async () => {
      const members = troop.enemies.map(byId), level = fairLevel(stock, members);
      expect(members.every(Boolean)).toBe(true);
      const all = [];
      for (let i = 0; i < TRIES; i++) all.push(await fight(stockProject(), troop.id, level, 1000 + i * 77));
      if (process.env.SHOW === "levels") {
        // The lowest level at which the simple player above wins 8 of 10.
        let real = 1;
        for (; real < 40; real++) {
          let won = 0;
          for (let i = 0; i < 10 && won + 10 - i >= 8; i++) if ((await fight(stockProject(), troop.id, real, 500 + i * 31)).result !== "lose") won++;
          if (won >= 8) break;
        }
        table.push(troop.name.padEnd(28) + "guide " + String(level).padStart(2) + "  fights " + String(real).padStart(2) + (Math.abs(real - level) > 2 ? "  <<" : ""));
        return;
      }
      table.push([troop.name.padEnd(28), "level " + String(level).padStart(2), all.map((r) => r.result.padEnd(7) + String(r.rounds).padStart(3) + " " + String(r.left).padStart(5)).join(" | ")].join("  "));
      for (const r of all) expect(["win", "lose", "escape"], troop.name).toContain(r.result);
      wins += all.filter((r) => r.result === "win").length;
      fights += all.length;
      expect(all.some((r) => r.result === "win"), troop.name + " at level " + level).toBe(true);
    });
  }
  it("are won most of the time at the level the editor calls fair", () => {
    if (process.env.SHOW !== "levels") expect(wins / fights).toBeGreaterThan(0.85);
  });
});
