/* RPGAtlas — tests-unit/rm-art-cuts.test.ts
   The RPG Maker sheet math (mz/art-cuts.ts), checked against RM's own rules: for
   every terrain kind and every neighbourhood, the pieces Atlas draws are the ones
   RPG Maker draws. */
import { describe, expect, it } from "vitest";
import { cornerSources, E, N, S, W } from "../src/shared/autotile";
import { characterKey, isSingleCharacter, plainTileCell, terrainCut } from "../src/editor/importers/mz/art-cuts";

/** The sheet quarter-tile that lands on each corner of a cell with this neighbour mask. */
function drawn(kind: number, mask: number, frame = 0): string[] {
  const { copies } = terrainCut(kind);
  return cornerSources(mask).map(({ cx, cy }) => {
    const hits = copies.filter((q) => q.dx === cx + frame * 4 && q.dy === cy);
    expect(hits).toHaveLength(1);
    return hits[0].sx + "," + hits[0].sy;
  });
}
const cleanMask = (raw: number): number => {
  // The renderer only sets a diagonal when both of its edges connect.
  let m = raw;
  for (const [bit, a, b] of [[16, N, E], [32, S, E], [64, S, W], [128, N, W]]) if (!((m & a) && (m & b))) m &= ~bit;
  return m;
};
const MASKS = [...new Set(Array.from({ length: 256 }, (_v, i) => cleanMask(i)))];

describe("terrainCut", () => {
  it("copies floors straight across", () => {
    // A2 kind 16 is the first block of its sheet, kind 25 the second block of the second row.
    for (const [kind, x, y] of [[16, 0, 0], [25, 4, 6], [47, 28, 18], [80, 0, 0], [96, 0, 10], [112, 0, 20]]) {
      for (const mask of MASKS) {
        expect(drawn(kind, mask)).toEqual(cornerSources(mask).map((m) => `${x + m.cx},${y + m.cy}`));
      }
    }
  });

  it("draws walls and roofs by RM's wall rule", () => {
    // Corner of the block: A3 kinds 48, 57 and A4 wall faces 88, 104, 120 (in quarter-tiles).
    for (const [kind, x, y] of [[48, 0, 0], [57, 4, 4], [88, 0, 6], [104, 0, 16], [120, 0, 26]]) {
      for (const mask of MASKS) {
        const n = !!(mask & N), e = !!(mask & E), s = !!(mask & S), w = !!(mask & W);
        const at = (cx: number, cy: number): string => `${x + cx},${y + cy}`;
        expect(drawn(kind, mask)).toEqual([
          at(w ? 2 : 0, n ? 2 : 0), at(e ? 1 : 3, n ? 2 : 0), at(w ? 2 : 0, s ? 1 : 3), at(e ? 1 : 3, s ? 1 : 3),
        ]);
      }
    }
  });

  it("moves water back and forth and lets waterfalls fall", () => {
    expect(terrainCut(0).frames).toBe(4);
    expect([0, 1, 2, 3].map((f) => drawn(0, 255, f)[0])).toEqual(["2,4", "6,4", "10,4", "6,4"]);
    expect(drawn(1, 255)[0]).toBe("2,10");
    expect([terrainCut(2).frames, drawn(2, 255)[0], drawn(3, 255)[0]]).toEqual([1, "14,4", "14,10"]);
    expect([4, 6, 8, 14].map((k) => drawn(k, 255)[0])).toEqual(["18,4", "18,10", "2,16", "18,22"]);
    expect(terrainCut(5).frames).toBe(3);
    expect([0, 1, 2].map((f) => drawn(5, 255, f))).toEqual([0, 2, 4].map((y) => [`30,${y}`, `29,${y}`, `30,${y + 1}`, `29,${y + 1}`]));
    expect(drawn(5, 255 & ~(W | 64 | 128))).toEqual(["28,0", "29,0", "28,1", "29,1"]); // open on the left
  });

  it("fills every frame of every kind and stays inside the sheet", () => {
    const rows: Record<string, number> = { A1: 24, A2: 24, A3: 16, A4: 30 };
    for (let kind = 0; kind < 128; kind++) {
      const { frames, copies } = terrainCut(kind), sheet = kind < 16 ? "A1" : kind < 48 ? "A2" : kind < 80 ? "A3" : "A4";
      expect(new Set(copies.map((q) => q.dx + "," + q.dy)).size).toBeGreaterThanOrEqual(frames * 20);
      for (const q of copies) {
        expect(q.sx).toBeLessThan(32);
        expect(q.sy).toBeLessThan(rows[sheet]);
      }
    }
  });
});

describe("plain tiles and characters", () => {
  it("finds a tile in its sheet", () => {
    expect(plainTileCell("A5", 127)).toEqual({ col: 7, row: 15 });
    expect(plainTileCell("B", 9)).toEqual({ col: 1, row: 1 });
    expect(plainTileCell("C", 128)).toEqual({ col: 8, row: 0 });
    expect(plainTileCell("E", 255)).toEqual({ col: 15, row: 15 });
  });
  it("knows single-character sheets and their keys", () => {
    expect(["$Dragon", "!$Gate", "!Chest", "Actor1", "Cash$"].map(isSingleCharacter)).toEqual([true, true, false, false, false]);
    expect([characterKey("Actor1"), characterKey("Actor1", 3), characterKey("!$Gate"), characterKey("")]).toEqual(["actor1", "actor1-3", "gate", ""]);
  });
});
